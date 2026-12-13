import { useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeftRight, ChevronLeft, ChevronRight, LayoutGrid, List, MessageCircle } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import Moon from '@/components/Moon';
import { ArrChips, Button, Pill, confirm } from '@/components/ui';
import { DayRow } from '@/components/days';
import { C, card, page, sideTone, T } from '@/lib/theme';
import { useWide } from '@/lib/layout';
import { ds, todayStr, addDays, fmt, custodyFor, daySummary, isTransfer } from '@shared/custody';
import { sideName, mySide, kidName } from '@shared/arrangements';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Grid or list, remembered like the web's fp_calview
const VIEW_KEY = 'fp_calview';
function savedView() {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
}

export default function CalendarScreen() {
  const store = useStore();
  const { arrangements, me, loading, refresh } = store;
  const [sel, setSel] = useState('all');
  const now = new Date();
  const [ym, setYm] = useState([now.getFullYear(), now.getMonth()]);
  const [showAllDevs, setShowAllDevs] = useState(false);
  const [view, setView] = useState(savedView);
  const wide = useWide();
  function switchView(v) { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch {} }

  if (!me) return null;
  if (!arrangements.length) {
    return <SafeAreaView style={s.screen}><Text style={[s.muted, { padding: 16 }]}>No arrangements yet.</Text></SafeAreaView>;
  }
  const readOnly = arrangements.every(a => !mySide(a, me.id));
  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);
  const shown = active ? [active] : arrangements;
  const tod = todayStr();

  function cellInfo(d) {
    const parts = new Set(shown.map(a => daySummary(a.schedule, a.deviations, a.children, d)));
    const who = parts.size === 1 ? [...parts][0] : (parts.has(null) ? null : 'mix');
    const transfer = shown.some(a => isTransfer(a.schedule, a.deviations, a.children, d));
    const kidsHome = shown.reduce((n, a) =>
      n + a.children.filter(k => custodyFor(a.schedule, a.deviations, d, k.id) === 'h').length, 0);
    const totalKids = shown.reduce((n, a) => n + a.children.length, 0);
    const comments = shown.reduce((n, a) => n + (a.day_comments || []).filter(c => c.date === d).length, 0);
    return { who, transfer, kidsHome, totalKids, comments };
  }

  const [y, m] = ym;
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
  const cells = [...Array(weeks * 7)].map((_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    return { date: ds(d), num: d.getDate(), other: d.getMonth() !== m };
  });
  const shift = n => { const d = new Date(y, m + n, 1); setYm([d.getFullYear(), d.getMonth()]); };

  const pending = shown.flatMap(a => a.deviations.filter(d => d.status === 'proposed').map(d => ({ ...d, arr: a })));
  const decided = shown.flatMap(a => a.deviations.filter(d => d.status !== 'proposed').map(d => ({ ...d, arr: a })))
    .sort((p, q) => (p.start_date < q.start_date ? 1 : -1));
  const recent = decided.filter(d => d.end_date >= addDays(tod, -60));
  const visible = showAllDevs ? decided : recent;

  async function decide(dev, status) {
    let decision_note = null;
    if (status === 'declined') {
      const who = sideName(dev.arr, mySide(dev.arr, dev.proposed_by) || 'h');
      const r = await declineReason(who);
      if (r === false) return;
      decision_note = r;
    }
    const { error } = await supabase.from('deviations')
      .update({ status, decided_by: me.id, decision_note }).eq('id', dev.id);
    if (error) Alert.alert("Couldn't update proposal", error.message);
    refresh();
  }
  async function withdraw(dev) {
    if (!(await confirm('Withdraw this proposal?', 'The other home will no longer see it.', 'Withdraw'))) return;
    const { error } = await supabase.from('deviations').delete().eq('id', dev.id);
    if (error) Alert.alert("Couldn't withdraw", error.message);
    refresh();
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[s.content, page]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        <View style={s.titleRow}>
          <Text style={s.h1}>Calendar</Text>
          <View style={s.row}>
            <View style={s.toggle}>
              <ToggleBtn on={view === 'grid'} label="Month grid" onPress={() => switchView('grid')} Icon={LayoutGrid} />
              <ToggleBtn on={view === 'list'} label="List view" onPress={() => switchView('list')} Icon={List} />
            </View>
            {!readOnly && <Button small title="+ Propose change"
              onPress={() => router.push({ pathname: '/propose', params: { date: tod, arr: active?.id || '' } })} />}
          </View>
        </View>
        <ArrChips arrangements={arrangements} value={sel} onChange={setSel} withAll />

        {pending.length > 0 && (
          <View style={[card, s.banner]}>
            {pending.map(d => {
              const myS = mySide(d.arr, me.id);
              const propS = mySide(d.arr, d.proposed_by);
              const canDecide = myS && myS !== propS; // only the other home decides (RLS agrees)
              const otherHome = sideName(d.arr, propS === 'h' ? 'c' : 'h');
              return (
                <View key={d.id} style={{ gap: 8 }}>
                  <Text style={s.body}>
                    <Text style={s.b}>Proposed: </Text>kids with <Text style={s.b}>{sideName(d.arr, d.who)}</Text>{' '}
                    {fmt(d.start_date)}{d.end_date !== d.start_date ? ` – ${fmt(d.end_date)}` : ''}
                    {d.child_ids?.length ? ` (${d.child_ids.map(id => kidName(d.arr, id)).join(', ')})` : ''}
                    {d.note ? ` · ${d.note}` : ''}
                  </Text>
                  {canDecide && (
                    <View style={s.row}>
                      <Button small tone="green" title="Accept" onPress={() => decide(d, 'accepted')} />
                      <Button small tone="red" title="Decline" onPress={() => decide(d, 'declined')} />
                    </View>
                  )}
                  {d.proposed_by === me.id && (
                    <View style={s.row}>
                      <Text style={s.muted}>Waiting for {otherHome}</Text>
                      <Button small tone="red" title="Withdraw" onPress={() => withdraw(d)} />
                    </View>
                  )}
                  {!canDecide && d.proposed_by !== me.id && <Text style={s.muted}>Awaiting {otherHome}</Text>}
                </View>
              );
            })}
          </View>
        )}

        <View style={card}>
          <View style={s.monthHead}>
            <Text style={s.month}>{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
            <View style={s.row}>
              <Pressable onPress={() => shift(-1)} hitSlop={8} accessibilityLabel="Previous month" style={s.nav}>
                <ChevronLeft size={20} color={C.ink} />
              </Pressable>
              <Pressable onPress={() => setYm([now.getFullYear(), now.getMonth()])} hitSlop={8} style={s.nav}>
                <Text style={s.navText}>Today</Text>
              </Pressable>
              <Pressable onPress={() => shift(1)} hitSlop={8} accessibilityLabel="Next month" style={s.nav}>
                <ChevronRight size={20} color={C.ink} />
              </Pressable>
            </View>
          </View>
          {view === 'grid' ? <>
          <View style={s.grid}>
            {DOW.map((d, i) => <Text key={i} style={s.dow}>{d}</Text>)}
            {cells.map(c => {
              const info = cellInfo(c.date);
              const isToday = c.date === tod;
              return (
                <Pressable key={c.date} style={s.cellWrap}
                  onPress={() => router.push({ pathname: '/day/[date]', params: { date: c.date, arr: sel } })}>
                  <View style={[s.cell, wide && s.cellWide, c.other && { opacity: 0.4 }]}>
                    <View style={[s.dnumWrap, isToday && s.today]}>
                      <Text style={[s.dnum, isToday && { color: C.white }]}>{c.num}</Text>
                    </View>
                    {!active && info.who && info.totalKids > 0
                      ? <Moon size={15} frac={info.kidsHome / info.totalKids} />
                      : <View style={{ height: 15 }} />}
                    {wide && info.who && (
                      <Text style={s.who} numberOfLines={1}>
                        {info.who === 'mix' ? 'Split' : shown.length === 1 ? sideName(shown[0], info.who) : info.who === 'h' ? 'Home' : 'Away'}
                      </Text>
                    )}
                    <View style={s.flags}>
                      {info.transfer && <ArrowLeftRight size={11} strokeWidth={2.5} color={C.slateBlue} />}
                      {info.comments > 0 && <MessageCircle size={10} strokeWidth={2.5} color={C.slateBlue} />}
                    </View>
                    <CustodyBar who={info.who} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={s.legend}>
            <Legend who="h" label={active ? `With ${sideName(active, 'h')}` : 'All kids home'} />
            <Legend who="c" label={active ? `With ${sideName(active, 'c')}` : 'All kids away'} />
            {!active && <Legend who="mix" label="Split" />}
            <View style={s.row}><ArrowLeftRight size={12} strokeWidth={2.5} color={C.slateBlue} /><Text style={s.small}>Switch</Text></View>
            <View style={s.row}><MessageCircle size={11} strokeWidth={2.5} color={C.slateBlue} /><Text style={s.small}>Comments</Text></View>
          </View>
          </> : (
            <View>
              {[...Array(new Date(y, m + 1, 0).getDate())].map((_, i) => {
                const d = ds(new Date(y, m, i + 1));
                return <DayRow key={d} date={d} arrangements={shown} today={d === tod} rule={i > 0} lead={i === 0} places
                  onPress={() => router.push({ pathname: '/day/[date]', params: { date: d, arr: sel } })} />;
              })}
            </View>
          )}
        </View>

        <View style={card}>
          <View style={s.monthHead}>
            <Text style={s.h2}>Schedule changes</Text>
            {decided.length > recent.length && (
              <Pressable onPress={() => setShowAllDevs(v => !v)} hitSlop={8}>
                <Text style={s.link}>{showAllDevs ? 'Recent only' : `Show all (${decided.length})`}</Text>
              </Pressable>
            )}
          </View>
          {!visible.length && (
            <Text style={s.muted}>{decided.length ? 'None recently. Older ones are under "Show all".' : 'No changes. The regular pattern applies.'}</Text>
          )}
          {visible.map((d, i) => (
            <View key={d.id} style={[s.devRow, i > 0 && s.rule]}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={s.dates}>{fmt(d.start_date)}{d.end_date !== d.start_date ? ` – ${fmt(d.end_date)}` : ''}</Text>
                <Pill side={d.status}>{d.status}</Pill>
              </View>
              <View style={s.row}>
                <Pill side={d.who}>{sideName(d.arr, d.who)}</Pill>
                <Text style={s.small}>{d.child_ids?.length ? d.child_ids.map(id => kidName(d.arr, id)).join(', ') : 'All kids'}</Text>
              </View>
              {(d.note || d.decision_note) && (
                <Text style={s.small}>{[d.note, d.decision_note && `${d.status}: ${d.decision_note}`].filter(Boolean).join(' · ')}</Text>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// iOS can ask for an optional reason inline; elsewhere just confirm.
function declineReason(who) {
  const msg = `${who} will be notified. A short reason helps them know what to propose instead.`;
  if (Platform.OS === 'ios') {
    return new Promise(resolve => Alert.prompt('Decline this proposal?', msg, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Decline', style: 'destructive', onPress: t => resolve(t?.trim() || null) },
    ], 'plain-text', '', 'default'));
  }
  return confirm('Decline this proposal?', msg, 'Decline').then(ok => (ok ? null : false));
}

function ToggleBtn({ on, label, onPress, Icon }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected: on }} hitSlop={4} style={[s.toggleBtn, on && s.toggleOn]}>
      <Icon size={16} color={on ? C.midNavy : C.muted} />
    </Pressable>
  );
}

// A slim bar along the bottom of a day cell says who has the kids, so the
// grid stays quiet; a split day is half navy, half clay.
function CustodyBar({ who, style }) {
  if (!who) return <View style={[s.bar, style]} />;
  if (who === 'mix') {
    return (
      <View style={[s.bar, s.barSplit, style]}>
        <View style={{ flex: 1, backgroundColor: sideTone('h').bar }} />
        <View style={{ flex: 1, backgroundColor: sideTone('c').bar }} />
      </View>
    );
  }
  return <View style={[s.bar, { backgroundColor: sideTone(who).bar }, style]} />;
}

function Legend({ who, label }) {
  return (
    <View style={s.row}>
      <CustodyBar who={who} style={s.swatch} />
      <Text style={s.small}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  h1: { ...T.h1, color: C.ink },
  h2: { ...T.eyebrow, color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  banner: { backgroundColor: C.meSofter, borderColor: C.paleMoon, borderWidth: 1, gap: 14 },
  body: { ...T.body, color: C.ink },
  b: { fontWeight: '700', color: C.ink },
  dates: { ...T.title, color: C.ink },
  muted: { ...T.body, color: C.muted },
  small: { ...T.meta, color: C.muted },
  link: { ...T.control, color: C.slateBlue },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  month: { ...T.h2, color: C.ink },
  nav: { paddingHorizontal: 6, paddingVertical: 4 },
  navText: { ...T.control, color: C.slateBlue },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dow: { ...T.tag, color: C.muted, width: '14.2857%', textAlign: 'center', paddingBottom: 6 },
  cellWrap: { width: '14.2857%', padding: 2 },
  cell: { height: 62, borderRadius: 8, alignItems: 'center', paddingTop: 3, gap: 2, overflow: 'hidden' },
  cellWide: { height: 84 },
  who: { ...T.tiny, color: C.slateBlue, paddingHorizontal: 4 },
  // Today: the date in a filled circle, as Apple Calendar marks it
  dnumWrap: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  today: { backgroundColor: C.midNavy },
  dnum: { ...T.label, color: C.ink },
  bar: { position: 'absolute', left: 5, right: 5, bottom: 3, height: 4, borderRadius: 2 },
  barSplit: { flexDirection: 'row', overflow: 'hidden' },
  flags: { flexDirection: 'row', gap: 3, height: 12, alignItems: 'center' },
  toggle: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 8, padding: 2 },
  toggleBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 },
  toggleOn: { backgroundColor: C.white },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  swatch: { position: 'relative', left: 0, right: 0, bottom: 0, width: 14 },
  devRow: { paddingVertical: 10, gap: 5 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
});
