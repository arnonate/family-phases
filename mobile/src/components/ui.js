import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SendHorizontal, X } from 'lucide-react-native';
import { arrName } from '@shared/arrangements';
import { ds, pd, fmt, fmtTime, todayStr } from '@shared/custody';
import { C, T } from '@/lib/theme';
import { SwipeRow } from '@/components/SwipeRow';

export function Button({ title, onPress, disabled, tone = 'primary', small, style }) {
  const t = TONES[tone];
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: t.bg, borderColor: t.border },
        disabled && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}>
      <Text style={[s.btnText, small && s.btnTextSmall, { color: t.fg }]}>{title}</Text>
    </Pressable>
  );
}
const TONES = {
  primary: { bg: C.midNavy, fg: C.white, border: C.midNavy },
  subtle: { bg: C.white, fg: C.ink, border: C.line },
  green: { bg: C.green, fg: C.white, border: C.green },
  red: { bg: C.white, fg: C.red, border: C.line },
};

// Household side = navy, co-parent = clay, split/unknown = neutral (web .pill.h/.c/.cat)
export function Pill({ side, children }) {
  const tone = side === 'h' ? { bg: C.meSoft, fg: C.midNavy }
    : side === 'c' ? { bg: C.cpSoft, fg: C.cpInk }
    : side === 'accepted' ? { bg: C.greenSoft, fg: C.green }
    : side === 'declined' ? { bg: C.redSoft, fg: C.redInk }
    : side === 'proposed' ? { bg: C.meSofter, fg: C.slateBlue }
    : { bg: C.line, fg: C.muted };
  return (
    <View style={[s.pill, { backgroundColor: tone.bg }]}>
      <Text style={[s.pillText, { color: tone.fg }]}>{children}</Text>
    </View>
  );
}

// Arrangement filter, like the web's ArrTabs. Hidden with only one
// arrangement; withAll adds an "All" option for views that can show every
// arrangement at once.
export function ArrChips({ arrangements, value, onChange, withAll = false }) {
  if (arrangements.length < 2) return null;
  const opts = [...(withAll ? [{ id: 'all', label: 'All' }] : []),
    ...arrangements.map(a => ({ id: a.id, label: arrName(a) }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {opts.map(o => (
        <Pressable key={o.id} onPress={() => onChange(o.id)}
          accessibilityRole="button" accessibilityState={{ selected: value === o.id }}
          style={[s.chip, value === o.id && s.chipOn]}>
          <Text style={[s.chipText, value === o.id && s.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ‹ Prev · "1–10 of 42" · Next ›, like the web's Pager. Hidden when
// everything fits on one page.
export function Pager({ page, setPage, total, size, style }) {
  if (total <= size) return null;
  const last = Math.ceil(total / size) - 1;
  return (
    <View style={[s.pager, style]}>
      <Button small tone="subtle" title="‹ Prev" disabled={page === 0} onPress={() => setPage(page - 1)} />
      <Text style={s.pagerText}>{page * size + 1}–{Math.min(total, (page + 1) * size)} of {total}</Text>
      <Button small tone="subtle" title="Next ›" disabled={page >= last} onPress={() => setPage(page + 1)} />
    </View>
  );
}

// Clamp so a deletion can't strand the view past the last page.
export function clampPage(page, total, size) {
  return Math.min(page, Math.max(0, Math.ceil(total / size) - 1));
}

export function confirm(title, message, confirmLabel = 'Delete') {
  return new Promise(resolve => Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
  ]));
}

export const when = ts => new Date(ts).toLocaleString(undefined,
  { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Flat comment thread, like the web's CommentThread. `onPost(body)` and
// `onDelete(comment)` return a Supabase error or null.
export function Thread({ comments = [], meId, onPost, onDelete, refresh, emptyText = 'No comments yet.', readOnly, placeholder = 'Write a comment…', status }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  async function post() {
    if (!body.trim() || busy) return;
    setBusy(true);
    const error = await onPost(body.trim());
    setBusy(false);
    if (error) { Alert.alert("Couldn't post", error.message); return; }
    setBody('');
    refresh();
  }
  async function del(c) {
    if (!(await confirm('Delete this comment?', 'This can’t be undone.'))) return;
    const error = await onDelete(c);
    if (error) { Alert.alert("Couldn't delete", error.message); return; }
    refresh();
  }

  return (
    <View style={{ gap: 10 }}>
      {comments.map(c => (
        <SwipeRow key={c.id} onDelete={c.author === meId ? () => del(c) : null} style={s.comment}>
          <View style={s.cHead}>
            <Text style={s.cName}>{c.profiles?.name || c.profiles?.email || 'Someone'}</Text>
            {c.tag && <Text style={s.cTag}>{c.tag}</Text>}
            <Text style={s.cWhen}>{when(c.created_at)}</Text>
          </View>
          <Text style={s.cBody}>{c.body}</Text>
        </SwipeRow>
      ))}
      {/* Whether my latest message has been read, under it */}
      {!!status && <Text style={s.status}>{status}</Text>}
      {!comments.length && <Text style={s.empty}>{emptyText}</Text>}
      {!readOnly && (
        <View style={s.form}>
          <TextInput style={s.input} value={body} onChangeText={setBody} placeholder={placeholder}
            placeholderTextColor={C.placeholder} multiline />
          <Pressable onPress={post} disabled={busy || !body.trim()} accessibilityLabel="Send"
            style={[s.send, (busy || !body.trim()) && { opacity: 0.4 }]}>
            <SendHorizontal size={18} color={C.white} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

// Native date / time pickers over the app's string formats: dates are
// "YYYY-MM-DD", times are 24h "HH:MM" (same as the web inputs). With
// `optional`, an empty value shows an "Add" button and a set one can be cleared.
export function DateField({ value, onChange, optional, addLabel = 'Add date', minimumDate }) {
  return <PickerField mode="date" value={value} onChange={onChange} optional={optional} addLabel={addLabel}
    toDate={v => pd(v)} fromDate={ds} label={v => fmt(v, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
    initial={todayStr()} minimumDate={minimumDate ? pd(minimumDate) : undefined} />;
}
export function TimeField({ value, onChange, optional, addLabel = 'Add time' }) {
  const toDate = v => { const [h, m] = v.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d; };
  const fromDate = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return <PickerField mode="time" value={value} onChange={onChange} optional={optional} addLabel={addLabel}
    toDate={toDate} fromDate={fromDate} label={fmtTime} initial="17:00" />;
}
function PickerField({ mode, value, onChange, optional, addLabel, toDate, fromDate, label, initial, minimumDate }) {
  if (!value) {
    return (
      <Pressable onPress={() => onChange(initial)} style={s.addField} accessibilityRole="button">
        <Text style={s.addFieldText}>{addLabel}</Text>
      </Pressable>
    );
  }
  const set = (_e, d) => { if (d) onChange(fromDate(d)); };
  const picker = Platform.OS === 'ios'
    ? <DateTimePicker value={toDate(value)} mode={mode} display="compact" onValueChange={set}
        minimumDate={minimumDate} accentColor={C.midNavy} />
    : (
      <Pressable style={s.addField} accessibilityRole="button"
        onPress={() => DateTimePickerAndroid.open({ value: toDate(value), mode, onValueChange: set, minimumDate })}>
        <Text style={[s.addFieldText, { color: C.ink }]}>{label(value)}</Text>
      </Pressable>
    );
  return (
    <View style={s.pickerRow}>
      {picker}
      {optional && (
        <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityLabel={mode === 'date' ? 'Clear date' : 'Clear time'}>
          <X size={18} color={C.muted} />
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10 },
  pagerText: { ...T.meta, color: C.muted, fontVariant: ['tabular-nums'] },
  addField: { alignSelf: 'flex-start', borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 },
  addFieldText: { ...T.control, color: C.slateBlue },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  btnText: { ...T.button },
  btnTextSmall: { ...T.control },
  pill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
  pillText: { ...T.tag },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  chipText: { ...T.control, color: C.ink },
  chipTextOn: { color: C.white },
  comment: { backgroundColor: C.meSofter, borderRadius: 10, padding: 10, gap: 3 },
  cHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cName: { ...T.label, color: C.ink },
  cTag: { ...T.tiny, color: C.slateBlue },
  cWhen: { ...T.meta, color: C.muted },
  cBody: { ...T.body, color: C.ink },
  empty: { ...T.meta, color: C.muted },
  status: { ...T.meta, color: C.muted, textAlign: 'right', marginTop: -4 },
  form: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { ...T.input, color: C.ink, flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.white, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, maxHeight: 140 },
  send: { backgroundColor: C.midNavy, borderRadius: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
