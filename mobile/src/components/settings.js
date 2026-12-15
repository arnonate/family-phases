import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack } from 'expo-router';
import { Check, ChevronRight, Info } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { APP_URL } from '@/lib/api';
import { C, ui, KID_COLORS, T, themed } from '@/lib/theme';

// Form building blocks for Settings and Setup, mirroring the web's
// .card / .field / UnitInput / <select> patterns.

export const IDENTITIES = [
  ['mom', 'Mom'], ['dad', 'Dad'], ['stepmom', 'Stepmom'], ['stepdad', 'Stepdad'],
  ['grandparent', 'Grandparent'], ['other', 'Other'],
];

export const KIDCOLORS = KID_COLORS.map(([c]) => c);

export function Section({ title, right, children }) {
  return (
    <View style={ui.card}>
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

/* ---------- grouped lists, as in iOS Settings ---------- */

// A titled group of rows on one card, split by hairlines, with an optional
// footnote under it. Rows hidden by a condition come through as false.
export function Group({ title, right, footer, children }) {
  const rows = [children].flat(2).filter(Boolean);
  return (
    <View style={{ gap: 6 }}>
      {(!!title || !!right) && (
        <View style={f.groupHead}>
          <Text style={f.groupTitle}>{title}</Text>
          {right}
        </View>
      )}
      {rows.length > 0 && (
        <View style={f.group}>
          {rows.map((row, i) => <View key={i}>{i > 0 && <View style={f.rule} />}{row}</View>)}
        </View>
      )}
      {!!footer && <Text style={f.footer}>{footer}</Text>}
    </View>
  );
}

// A row that opens another screen: title, detail on the right, chevron
export function LinkRow({ title, detail, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title}
      style={({ pressed }) => [f.listRow, pressed && f.pressed]}>
      <Text style={f.rowTitle}>{title}</Text>
      <Text style={f.rowDetail} numberOfLines={1}>{detail}</Text>
      <ChevronRight size={18} color={C.muted} />
    </Pressable>
  );
}

// A single choice as rows, the chosen one checked. Returns rows for a Group.
export function optionRows(options, value, onChange) {
  return options.map(([v, l]) => (
    <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="radio" accessibilityLabel={l}
      accessibilityState={{ selected: value === v }} style={({ pressed }) => [f.listRow, pressed && f.pressed]}>
      <Text style={[f.rowTitle, { flex: 1 }]}>{l}</Text>
      {value === v && <Check size={18} color={C.accentInk} strokeWidth={2.5} />}
    </Pressable>
  ));
}

// A label on the left, its control on the right
export function FieldRow({ label, children }) {
  return (
    <View style={f.listRow}>
      <Text style={f.rowTitle}>{label}</Text>
      <View style={f.rowControl}>{children}</View>
    </View>
  );
}

// Right-aligned input for a FieldRow, with an optional unit ("%", "USD")
export function RowInput({ unit, number, decimal, style, ...props }) {
  return (
    <View style={f.rowInputWrap}>
      <TextInput placeholderTextColor={C.placeholder} textAlign="right" style={[f.rowInput, style]}
        keyboardType={number ? (decimal ? 'decimal-pad' : 'number-pad') : undefined} {...props} />
      {!!unit && <Text style={f.rowUnit}>{unit}</Text>}
    </View>
  );
}

// A text input that is a whole row
export function TextRow(props) {
  return <TextInput placeholderTextColor={C.placeholder} style={f.textRow} {...props} />;
}

// Save in the header, shown only once there's something to save
export function HeaderSave({ busy, dirty, disabled, onPress }) {
  const show = dirty || busy;
  return (
    <Stack.Screen options={{
      headerRight: show ? () => (
        <Pressable onPress={onPress} disabled={busy || disabled} hitSlop={10} accessibilityRole="button"
          accessibilityLabel="Save" accessibilityState={{ disabled: busy || disabled }}>
          <Text style={[f.headerSave, (busy || disabled) && { opacity: 0.4 }]}>{busy ? 'Saving…' : 'Save'}</Text>
        </Pressable>
      ) : undefined,
    }} />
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

export const f = themed(() => ({
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  h2: { ...T.h2, color: C.ink, flexShrink: 1 },
  label: { ...T.label, color: C.muted },
  hint: { ...T.meta, color: C.muted },
  muted: { ...T.body, color: C.muted },
  body: { ...T.body, color: C.ink },
  bold: { fontWeight: '700', color: C.ink },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 11 },
  unitWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.card },
  unitInput: { ...T.input, color: C.ink, flex: 1, paddingHorizontal: 12, paddingVertical: 11 },
  unit: { ...T.label, color: C.muted, paddingHorizontal: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.card },
  choiceOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  choiceText: { ...T.control, color: C.ink },
  choiceTextOn: { color: C.white },
  row: { flexDirection: 'row', gap: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingTop: 12 },

  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  groupTitle: { ...T.eyebrow, color: C.muted, flexShrink: 1 },
  group: { backgroundColor: C.card, borderRadius: 14, overflow: 'hidden' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: 16 },
  footer: { ...T.meta, color: C.muted, paddingHorizontal: 4 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 10, paddingLeft: 16, paddingRight: 14 },
  pressed: { backgroundColor: C.meSofter },
  rowTitle: { ...T.body, color: C.ink },
  rowDetail: { ...T.body, color: C.muted, flex: 1, textAlign: 'right' },
  rowControl: { flex: 1, alignItems: 'flex-end' },
  rowInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowInput: { ...T.input, color: C.ink, minWidth: 64, paddingVertical: 4 },
  rowUnit: { ...T.body, color: C.muted },
  textRow: { ...T.input, color: C.ink, minHeight: 48, paddingHorizontal: 16, paddingVertical: 12 },
  headerSave: { ...T.button, color: C.accentInk, paddingHorizontal: 6 },
}));
