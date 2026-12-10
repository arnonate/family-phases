import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmt, fmtTime } from '@shared/custody';
import { C } from '@/lib/theme';

export const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "MW · Sep 1–Nov 15 · 5:30 PM · Riverside", or one date for one-time events.
// Same wording as the web Activities list.
export function describeActivity(act) {
  const parts = [];
  if (act.start_date === act.end_date) parts.push(fmt(act.start_date));
  else parts.push(`${(act.days || []).map(d => DOW[d]).join('')} · ${fmt(act.start_date, { month: 'short', day: 'numeric' })}–${fmt(act.end_date, { month: 'short', day: 'numeric' })}`);
  if (act.time) parts.push(fmtTime(act.time));
  if (act.location) parts.push(act.location);
  return parts.join(' · ');
}

// Pill-shaped on/off button used for kinds, weekdays, kids and categories.
export function Toggle({ on, onPress, label, accessibilityLabel, dot }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      accessibilityLabel={accessibilityLabel} style={[f.toggle, on && f.toggleOn]}>
      {dot && <View style={[f.dot, { backgroundColor: dot }]} />}
      <Text style={[f.toggleText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

// Web KidChecks: pick any of the arrangement's kids, each with their color.
export function KidToggles({ kids, value, onChange }) {
  return (
    <View style={f.row}>
      {kids.map(k => {
        const on = value.includes(k.id);
        return <Toggle key={k.id} on={on} label={k.name} dot={k.color}
          onPress={() => onChange(on ? value.filter(x => x !== k.id) : [...value, k.id])} />;
      })}
    </View>
  );
}

// Shared form styles for the add sheets
export const f = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted },
  hint: { fontSize: 13, color: C.muted, lineHeight: 18 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 15.5, color: C.ink, backgroundColor: '#fff' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  toggleOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  toggleText: { fontSize: 14.5, fontWeight: '600', color: C.ink },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
