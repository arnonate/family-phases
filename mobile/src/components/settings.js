import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Info } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { APP_URL } from '@/lib/api';
import { Button } from '@/components/ui';
import { C, card, KID_COLORS, T } from '@/lib/theme';

// Form building blocks for Settings and Setup, mirroring the web's
// .card / .field / UnitInput / <select> patterns.

export const IDENTITIES = [
  ['mom', 'Mom'], ['dad', 'Dad'], ['stepmom', 'Stepmom'], ['stepdad', 'Stepdad'],
  ['grandparent', 'Grandparent'], ['other', 'Other'],
];

export const KIDCOLORS = KID_COLORS.map(([c]) => c);

export function Section({ title, right, children }) {
  return (
    <View style={card}>
      {(title || right) && (
        <View style={f.sectionHead}>
          <Text style={f.h2}>{title}</Text>
          {right}
        </View>
      )}
      <View style={{ gap: 12 }}>{children}</View>
    </View>
  );
}

export function Field({ label, hint, children }) {
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={f.label}>{label}</Text>}
      {children}
      {!!hint && <Text style={f.hint}>{hint}</Text>}
    </View>
  );
}

export function Input({ style, ...props }) {
  return <TextInput placeholderTextColor={C.placeholder} style={[f.input, style]} {...props} />;
}

// Number input with a unit badge ("%", "USD"), like the web's UnitInput.
export function UnitInput({ unit, value, onChangeText, placeholder, decimal }) {
  return (
    <View style={f.unitWrap}>
      <TextInput style={f.unitInput} value={value === null || value === undefined ? '' : String(value)}
        onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.placeholder}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'} />
      <Text style={f.unit}>{unit}</Text>
    </View>
  );
}

// Single-choice chips, standing in for the web's <select>.
export function Choice({ options, value, onChange }) {
  return (
    <View style={f.choices}>
      {options.map(([v, l]) => (
        <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="radio"
          accessibilityState={{ selected: value === v }}
          style={[f.choice, value === v && f.choiceOn]}>
          <Text style={[f.choiceText, value === v && f.choiceTextOn]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// "Save" / "Saving…" / "Saved ✓", like the web's dirty-tracked buttons.
export function SaveButton({ busy, dirty, disabled, onPress }) {
  return (
    <Button title={busy ? 'Saving…' : dirty ? 'Save' : 'Saved ✓'}
      disabled={busy || !dirty || disabled} onPress={onPress} />
  );
}

// The web's StructureHelp tooltip, as a tap-for-details alert.
export function StructureHelp() {
  return (
    <Pressable hitSlop={10} accessibilityLabel="How homes and arrangements work"
      onPress={() => Alert.alert('Homes & arrangements',
        'Home is your home team: you and, later, a partner you invite. Everyone in a home can see and manage its arrangements. A home can hold several, for example your kids with your co-parent, and your partner’s kids with theirs.\n\n' +
        'Arrangement is one co-parenting relationship: a set of kids connecting two homes, with a custody schedule and an expense split. Your co-parent gets a home of their own when they join. Each side only ever sees its own arrangements.\n\n' +
        'Arrangements are shown by the kids’ names, which reads right to everyone. Prefer something else? Set a personal nickname in Settings. Only you see it.')}>
      <Info size={17} color={C.slateBlue} />
    </Pressable>
  );
}

// Fire the invitation email through the web app; returns whether one went out.
export async function sendInviteEmail(email, role) {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return false;
    const res = await fetch(`${APP_URL}/api/send-invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email, role }),
    });
    const body = await res.json();
    return !!body.ok;
  } catch {
    return false;
  }
}

export const f = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  h2: { ...T.h2, color: C.ink, flexShrink: 1 },
  label: { ...T.label, color: C.muted },
  hint: { ...T.meta, color: C.muted },
  muted: { ...T.body, color: C.muted },
  body: { ...T.body, color: C.ink },
  bold: { fontWeight: '700', color: C.ink },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.white, paddingHorizontal: 12, paddingVertical: 11 },
  unitWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.white },
  unitInput: { ...T.input, color: C.ink, flex: 1, paddingHorizontal: 12, paddingVertical: 11 },
  unit: { ...T.label, color: C.muted, paddingHorizontal: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.white },
  choiceOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  choiceText: { ...T.control, color: C.ink },
  choiceTextOn: { color: C.white },
  row: { flexDirection: 'row', gap: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingTop: 12 },
});
