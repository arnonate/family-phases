'use client';
import { useState } from 'react';
import { useStore, mySide, childIdentity, kidName, arrName } from '@/lib/store';
import { supa } from '@/lib/supabase/client';
import { Modal, ArrTabs, useArrSelection, KidChecks, Explainer } from '@/components/ui';
import { fmt, fmtTime, todayStr } from '@/lib/custody';
import { toast } from '@/components/Toast';
import { confirmDelete } from '@/components/Confirm';
import { CalendarClock, Trash2 } from 'lucide-react';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function ActivitiesPage() {
  const store = useStore();
  const { arrangements, me } = store;
  const [sel, setSel] = useArrSelection(arrangements, true);

  if (!arrangements.length) return <div className="empty">No arrangements yet.</div>;
  const child = childIdentity(arrangements, me.id);
  const active = child ? child.arr : (sel === 'all' ? null : arrangements.find(a => a.id === sel) || arrangements[0]);
  const shown = active ? [active] : arrangements;
  // arrangements this account can add to; the add form picks among them
  const editable = child ? [] : shown.filter(a => mySide(a, me.id));

  return (
    <>
      {!child && <ArrTabs arrangements={arrangements} value={sel} onChange={setSel} withAll />}
      <Explainer id="activities" icon={<CalendarClock size={28} strokeWidth={1.8} style={{ flex: 'none', marginTop: 2 }} />}>
        Activities are the kids&apos; recurring commitments — soccer practice, piano lessons,
        summer camp — and one-off events like a game or recital. Each one shows up on the
        calendar and in day details on the days it happens, alongside whose day it is, so
        whoever has the kids knows where they need to be. They flow into your iCal feed too.
      </Explainer>
      <Activities active={active} shown={shown} editable={editable} me={me} store={store}
        labelArr={!active && arrangements.length > 1} />
    </>
  );
}

function Activities({ active, shown, editable, me, store, labelArr }) {
  const canEdit = editable.length > 0;
  const [showAdd, setShowAdd] = useState(false);
  const [arrId, setArrId] = useState(null);
  const arr = editable.find(a => a.id === arrId) || editable[0];
  const [kind, setKind] = useState('once');   // 'once' | 'recurring'
  const [name, setName] = useState('');
  const [kids, setKids] = useState([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [days, setDays] = useState([]);
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    const once = kind === 'once';
    if (!name.trim() || !start || (!once && !end)) { toast.error(once ? 'Name and date are required.' : 'Name, start, and end dates are required.'); return; }
    if (!once && end < start) { toast.error('The end date can’t be before the start.'); return; }
    if (!once && !days.length) { toast.error('Pick at least one weekday for a recurring activity.'); return; }
    setBusy(true);
    const { error } = await supa().from('activities').insert({
      arrangement_id: arr.id, name: name.trim(), child_ids: kids,
      start_date: start, end_date: once ? start : end, days: once ? [] : days,
      time: time.trim() || null, location: location.trim() || null, created_by: me.id,
    });
    setBusy(false);
    if (error) { toast.error(`Couldn't save: ${error.message}`); return; }
    toast.success(`${name.trim()} added`);
    setShowAdd(false);
    setArrId(null); setName(''); setKids([]); setStart(''); setEnd(''); setDays([]); setTime(''); setLocation('');
    store.refresh();
  }
  async function remove(act) {
    if (!(await confirmDelete(`Delete ${act.name} and all its calendar entries?`))) return;
    const { error } = await supa().from('activities').delete().eq('id', act.id);
    if (error) toast.error(`Couldn't delete: ${error.message}`);
    store.refresh();
  }
  // upcoming/active first (soonest on top); finished ones sink to the
  // bottom, most recently ended first
  const tod = todayStr();
  const sorted = shown
    .flatMap(a => (a.activities || []).map(act => ({ ...act, arr: a, past: act.end_date < tod })))
    .sort((x, y) => {
      if (x.past !== y.past) return x.past ? 1 : -1;
      if (x.past) return x.end_date < y.end_date ? 1 : -1;
      return (x.start_date + (x.time || '99')) < (y.start_date + (y.time || '99')) ? -1 : 1;
    });

  const desc = act => {
    const parts = [];
    if (act.start_date === act.end_date) parts.push(fmt(act.start_date));
    else parts.push(`${(act.days || []).map(d => DOW[d]).join('')} · ${fmt(act.start_date, { month: 'short', day: 'numeric' })}–${fmt(act.end_date, { month: 'short', day: 'numeric' })}`);
    if (act.time) parts.push(fmtTime(act.time));
    if (act.location) parts.push(act.location);
    return parts.join(' · ');
  };

  return (
    <div className="card">
      <h2>{active ? <>{arrName(active)}&apos;s activities</> : 'Activities'}
        {canEdit && <button className="btn small" onClick={() => setShowAdd(true)}>+ Add</button>}
      </h2>
      {!sorted.length && !showAdd && (
        <div className="empty">Nothing scheduled yet{canEdit ? ' — add a practice season or a one-time event to get it on the calendar' : ''}.</div>
      )}
      {sorted.map(act => (
        <div key={act.id} className={`todo ${act.past ? 'past' : ''}`}>
          <div style={{ flex: 1 }}>
            <div className="t-title">{act.name}</div>
            <div className="t-meta">
              {desc(act)}
              {act.child_ids?.length > 0 && <> · {act.child_ids.map(id => kidName(act.arr, id)).join(', ')}</>}
              {labelArr && <> · {arrName(act.arr)}</>}
            </div>
          </div>
          {editable.includes(act.arr) && <button className="btn danger small" onClick={() => remove(act)}><Trash2 size={15} /></button>}
        </div>
      ))}
      {showAdd && (
        <Modal title="Add to the calendar" onClose={() => setShowAdd(false)}>
          {editable.length > 1 && (
            <div className="field"><label>Arrangement</label>
              <select value={arr.id} onChange={e => { setArrId(e.target.value); setKids([]); }}>
                {editable.map(a => <option key={a.id} value={a.id}>{arrName(a)}</option>)}
              </select></div>
          )}
          <div className="field"><label>What kind?</label>
            <div className="dow-row">
              <button type="button" className={`dow wide ${kind === 'once' ? 'on' : ''}`}
                onClick={() => setKind('once')}>One-time</button>
              <button type="button" className={`dow wide ${kind === 'recurring' ? 'on' : ''}`}
                onClick={() => setKind('recurring')}>Repeats weekly</button>
            </div>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
              {kind === 'once'
                ? 'A game, concert, appointment — anything that happens on one day.'
                : 'Practices, lessons, camps — pick the weekdays and the season they run.'}
            </p>
          </div>
          <div className="field"><label>{kind === 'once' ? 'Event name' : 'Activity name'}</label>
            <input value={name} onChange={e => setName(e.target.value)}
              placeholder={kind === 'once' ? 'e.g. Championship game, dentist appointment' : 'e.g. Soccer practice'} autoFocus /></div>
          <div className="field"><label>Which children?</label>
            <KidChecks children={arr.children} value={kids} onChange={setKids} /></div>
          {kind === 'once' ? (
            <div className="field"><label>Date</label>
              <input type="date" value={start} onChange={e => setStart(e.target.value)} /></div>
          ) : (
            <>
              <div className="row">
                <div className="field"><label>Season starts</label><input type="date" value={start} onChange={e => setStart(e.target.value)} /></div>
                <div className="field"><label>Season ends</label><input type="date" value={end} onChange={e => setEnd(e.target.value)} /></div>
              </div>
              <div className="field"><label>Repeats on</label>
                <div className="dow-row">
                  {DOW.map((d, i) => (
                    <button key={i} type="button" className={`dow ${days.includes(i) ? 'on' : ''}`}
                      onClick={() => setDays(v => v.includes(i) ? v.filter(x => x !== i) : [...v, i])}>{d}</button>
                  ))}
                </div>
              </div>
            </>
          )}
          <div className="field"><label>Time</label>
            <input type="time" value={time} onChange={e => setTime(e.target.value)} style={{ maxWidth: 200 }} /></div>
          <div className="field"><label>Location</label>
            <input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Riverside Park" /></div>
          <div className="actions">
            <button className="btn subtle" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn" disabled={busy} onClick={add}>{busy ? 'Saving…' : kind === 'once' ? 'Add event' : 'Add activity'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
