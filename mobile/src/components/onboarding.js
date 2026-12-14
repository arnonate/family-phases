import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { Choice, IDENTITIES } from '@/components/settings';
import { C, T } from '@/lib/theme';
import { addDays, baseCustody, fmt, listNames, pd, todayStr } from '@shared/custody';
import { arrName, bothSidesJoined, identityOf, mySide, sideName } from '@shared/arrangements';

// First-run help: the schedule preview in Setup, and the cards Today shows
// until a new arrangement is filled in or a newly invited parent has met it.

// When the stretch containing `date` switches next, within a cycle or two
export function nextSwitch(schedule, date) {
  const now = baseCustody(schedule, date);
  for (let i = 1; i <= 28; i++) {
    const d = addDays(date, i);
    if (baseCustody(schedule, d) !== now) return d;
  }
  return null;
}

// Two weeks from today, each day filled with the home that has the kids, so
// a parent can check the pattern against what really happens at their house.
export function SchedulePreview({ schedule, hName, cName }) {
  const tod = todayStr();
  const days = [...Array(14)].map((_, i) => addDays(tod, i));
  const tone = w => (w === 'h' ? { backgroundColor: C.meSoft } : { backgroundColor: C.cpSoft });
  const name = w => (w === 'h' ? hName : cName);
  return (
    <View style={s.preview}>
      {[0, 7].map(start => (
        <View key={start} style={s.week}>
          {days.slice(start, start + 7).map(d => {
            const w = baseCustody(schedule, d);
            const date = pd(d);
            return (
              <View key={d} style={[s.day, tone(w), d === tod && s.today]}
                accessible accessibilityLabel={`${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}, with ${name(w)}`}>
                <Text style={s.dow}>{date.toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
                <Text style={s.num}>{date.getDate()}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={s.legend}>
        {['h', 'c'].map(w => (
          <View key={w} style={s.legendItem}>
            <View style={[s.swatch, tone(w)]} />
            <Text style={s.legendText}>{name(w)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// What's left to make a new arrangement useful, for the home that set it up.
// Each step disappears once done; the card goes when they all have, or when
// dismissed.
export function GettingStarted({ arrangements, me, invites, dismissed, dismiss }) {
  if (dismissed.includes('getting-started')) return null;
  const many = arrangements.length > 1;
  const steps = arrangements.filter(a => mySide(a, me.id) === 'h').flatMap(a => {
    const open = section => router.push({ pathname: '/settings/[section]', params: { section, arr: a.id } });
    const invited = invites.some(i => i.arrangement_id === a.id && i.role === 'coparent');
    const where = many ? ` · ${arrName(a)}` : '';
    return [
      !a.children.length && { key: `kids${a.id}`, label: `Add the kids${where}`, onPress: () => open('kids') },
      !a.schedule?.anchor_date && { key: `sch${a.id}`, label: `Set when the schedule starts${where}`, onPress: () => open('schedule') },
      !bothSidesJoined(a) && !invited && {
        key: `inv${a.id}`, label: `Invite ${a.c_label || 'the co-parent'}${where}`, onPress: () => open('people'),
      },
    ].filter(Boolean);
  });
  if (!steps.length) return null;
  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={s.title}>Getting started</Text>
        <Pressable onPress={() => dismiss('getting-started')} hitSlop={10}
          accessibilityRole="button" accessibilityLabel="Hide getting started">
          <X size={18} color={C.muted} />
        </Pressable>
      </View>
      {steps.map(st => (
        <Pressable key={st.key} onPress={st.onPress} accessibilityRole="button"
          style={({ pressed }) => [s.step, pressed && { opacity: 0.6 }]}>
          <Text style={s.stepText}>{st.label}</Text>
          <ChevronRight size={16} color={C.midNavy} />
        </Pressable>
      ))}
    </View>
  );
}

// For a co-parent who joined an arrangement the other home set up: how it
// works, and the one thing only they can say, what the kids call them.
// Answering (or "Not now") puts it away.
export function JoinWelcome({ arrangements, me, dismissed, dismiss, refresh }) {
  const [busy, setBusy] = useState(false);
  const a = arrangements.find(x => mySide(x, me.id) === 'c' && !identityOf(x, me.id) && !dismissed.includes(`welcome:${x.id}`));
  if (!a) return null;
  const kids = a.children.map(k => k.name);

  async function save(identity) {
    setBusy(true);
    const { error } = await supabase.from('member_identities')
      .insert({ arrangement_id: a.id, user_id: me.id, identity });
    setBusy(false);
    if (error) { Alert.alert("Couldn't save", error.message); return; }
    refresh();
  }

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={s.title}>Welcome to Family Phases</Text>
      </View>
      <Text style={s.body}>
        {`${sideName(a, 'h')} set this up. The calendar shows who has ${kids.length ? listNames(kids) : 'the kids'} each night. `
          + 'To change a day, propose it from the Calendar; it takes effect once the other home accepts.'}
      </Text>
      <Text style={s.body}>Expenses, messages and to-dos are shared by both homes.</Text>
      <Text style={s.ask}>How do the kids know you?</Text>
      <Choice options={IDENTITIES.filter(([k]) => k !== 'other')} value={null} onChange={busy ? () => {} : save} />
      <Pressable onPress={() => dismiss(`welcome:${a.id}`)} hitSlop={8} accessibilityRole="button" style={s.later}>
        <Text style={s.laterText}>Not now</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  preview: { gap: 6 },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent' },
  today: { borderColor: C.midNavy },
  dow: { ...T.tiny, color: C.muted },
  num: { ...T.body, fontWeight: '700', color: C.ink },
  legend: { flexDirection: 'row', gap: 14, marginTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { ...T.meta, color: C.muted },
  card: { backgroundColor: C.meSofter, borderColor: C.paleMoon, borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { ...T.h2, color: C.ink, flexShrink: 1 },
  body: { ...T.body, color: C.ink },
  ask: { ...T.label, color: C.muted, marginTop: 4 },
  step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.paleMoon },
  stepText: { ...T.body, fontWeight: '600', color: C.midNavy, flexShrink: 1 },
  later: { alignSelf: 'flex-start', paddingVertical: 4 },
  laterText: { ...T.control, color: C.slateBlue },
});
