import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Button, confirm } from '@/components/ui';
import { Group, HeaderSave, LinkRow, optionRows } from '@/components/settings';
import { fmt, todayStr } from '@shared/custody';
import { HOLIDAYS, holderIn, holidayName, nextOccurrence } from '@shared/holidays';
import { sideName } from '@shared/arrangements';

const openHoliday = (arr, params) =>
  router.push({ pathname: '/settings/[section]', params: { section: 'holiday', arr: arr.id, ...params } });

async function saveRules(arr, holidays, store) {
  const { error } = await supabase.from('schedules').upsert({ arrangement_id: arr.id, holidays });
  if (error) { Alert.alert("Couldn't save holidays", error.message); return false; }
  await store.refresh();
  return true;
}

const withYear = d => fmt(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const range = ([a, b]) => (a === b ? withYear(a) : `${fmt(a)} – ${withYear(b)}`);

// "Nate in 2026", "Always Christin", "Split, Nate first in 2026"
function holderLine(arr, h, today) {
  const next = nextOccurrence(h, today);
  if (!next) return '';
  const who = sideName(arr, holderIn(h, next[2]));
  if (h.rule === 'always') return `Always ${who}`;
  if (h.rule === 'split') return `Split, ${who} first in ${next[2]}`;
  return `${who} in ${next[2]}`;
}

// Settings → Holidays: the holidays in place, and the rest to add
export function Holidays({ arr }) {
  const today = todayStr();
  const rules = (arr.schedule?.holidays || []).filter(h => HOLIDAYS[h.key]);
  const added = new Set(rules.map(h => h.key));
  const more = Object.entries(HOLIDAYS).filter(([k]) => !added.has(k));
  const footer = 'On these days the holiday decides who has the kids, not the regular pattern. A schedule change you both accept still overrides a holiday.';
  return (
    <>
      {rules.length > 0 && (
        <Group title="Holidays" footer={footer}>
          {rules.map(h => <LinkRow key={h.id} title={holidayName(h)} detail={holderLine(arr, h, today)} onPress={() => openHoliday(arr, { holiday: h.id })} />)}
        </Group>
      )}
      {more.length > 0 && (
        <Group title="Add a holiday" footer={rules.length ? undefined : footer}>
          {more.map(([k, def]) => <LinkRow key={k} title={def.name} detail={def.detail} onPress={() => openHoliday(arr, { key: k })} />)}
        </Group>
      )}
    </>
  );
}

// One holiday: how it rotates, and who has it next
export function HolidayEditor({ arr, store, id, keyName }) {
  const today = todayStr();
  const rules = arr.schedule?.holidays || [];
  const saved = rules.find(h => h.id === id);
  const key = saved?.key || keyName;
  const [newId] = useState(() => `${key}-${Date.now().toString(36)}`);
  const next = HOLIDAYS[key] ? nextOccurrence({ key }, today) : null;
  const year = next?.[2] ?? Number(today.slice(0, 4));
  const [rule, setRule] = useState(saved?.rule || 'alternate');
  const [who, setWho] = useState(saved ? holderIn(saved, year) : 'h');
  const [busy, setBusy] = useState(false);

  if (!next) return null;
  const multiDay = next[0] !== next[1];
  const dirty = !saved || saved.rule !== rule || holderIn(saved, year) !== who;

  async function save() {
    setBusy(true);
    const rule1 = { id: saved?.id || newId, key, rule: rule === 'split' && !multiDay ? 'alternate' : rule, who, year };
    const ok = await saveRules(arr, saved ? rules.map(h => (h.id === saved.id ? rule1 : h)) : [...rules, rule1], store);
    setBusy(false);
    if (ok) router.back();
  }

  async function remove() {
    if (!(await confirm(`Remove ${holidayName(saved)}?`, 'Those days go back to the regular pattern.', 'Remove'))) return;
    if (await saveRules(arr, rules.filter(h => h.id !== saved.id), store)) router.back();
  }

  const sides = [['h', sideName(arr, 'h')], ['c', sideName(arr, 'c')]];
  const whoTitle = rule === 'always' ? 'Who has it'
    : rule === 'split' ? `Who has the first half in ${year}` : `Who has it in ${year}`;
  return (
    <>
      <HeaderSave busy={busy} dirty={dirty} onPress={save} />
      <Group title="Each year" footer={`Next: ${range(next)}.`}>
        {optionRows([
          ['alternate', 'The homes take turns'],
          ['always', 'Same home every year'],
          ...(multiDay ? [['split', 'Split in half, taking turns']] : []),
        ], rule, setRule)}
      </Group>
      <Group title={whoTitle}>{optionRows(sides, who, setWho)}</Group>
      {saved && <Button title="Remove holiday" tone="subtle" onPress={remove} />}
    </>
  );
}
