import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SendHorizontal, Trash2, X } from 'lucide-react-native';
import { arrName } from '@shared/arrangements';
import { ds, pd, fmt, fmtTime, todayStr } from '@shared/custody';
import { C } from '@/lib/theme';

export function Button({ title, onPress, disabled, tone = 'primary', small, style }) {
  const t = TONES[tone];
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: t.bg, borderColor: t.border },
        disabled && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}>
      <Text style={[s.btnText, small && s.btnTextSmall, { color: t.fg }]}>{title}</Text>
    </Pressable>
  );
}
const TONES = {
  primary: { bg: C.midNavy, fg: '#fff', border: C.midNavy },
  subtle: { bg: '#fff', fg: C.ink, border: C.line },
  green: { bg: C.green, fg: '#fff', border: C.green },
  red: { bg: '#fff', fg: C.red, border: C.line },
};

// Household side = navy, co-parent = orange, split/unknown = neutral (web .pill.h/.c/.cat)
export function Pill({ side, children }) {
  const tone = side === 'h' ? { bg: C.meSoft, fg: C.midNavy }
    : side === 'c' ? { bg: C.cpSoft, fg: '#9a5a0c' }
    : side === 'accepted' ? { bg: '#dcfce7', fg: '#166534' }
    : side === 'declined' ? { bg: '#fee2e2', fg: '#991b1b' }
    : side === 'proposed' ? { bg: '#ede9fe', fg: '#5b21b6' }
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
export function Thread({ comments = [], meId, onPost, onDelete, refresh, emptyText = 'No comments yet.', readOnly, placeholder = 'Write a comment…' }) {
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
        <View key={c.id} style={s.comment}>
          <View style={s.cHead}>
            <Text style={s.cName}>{c.profiles?.name || c.profiles?.email || 'Someone'}</Text>
            {c.tag && <Text style={s.cTag}>{c.tag}</Text>}
            <Text style={s.cWhen}>{when(c.created_at)}</Text>
            {c.author === meId && (
              <Pressable onPress={() => del(c)} hitSlop={10} accessibilityLabel="Delete comment" style={{ marginLeft: 'auto' }}>
                <Trash2 size={14} color={C.muted} />
              </Pressable>
            )}
          </View>
          <Text style={s.cBody}>{c.body}</Text>
        </View>
      ))}
      {!comments.length && <Text style={s.empty}>{emptyText}</Text>}
      {!readOnly && (
        <View style={s.form}>
          <TextInput style={s.input} value={body} onChangeText={setBody} placeholder={placeholder}
            placeholderTextColor="#9aa3b2" multiline />
          <Pressable onPress={post} disabled={busy || !body.trim()} accessibilityLabel="Send"
            style={[s.send, (busy || !body.trim()) && { opacity: 0.4 }]}>
            <SendHorizontal size={18} color="#fff" />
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
  pagerText: { fontSize: 13, color: C.muted, fontVariant: ['tabular-nums'] },
  addField: { alignSelf: 'flex-start', borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 },
  addFieldText: { fontSize: 15, color: C.slateBlue, fontWeight: '600' },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  btnText: { fontSize: 15.5, fontWeight: '700' },
  btnTextSmall: { fontSize: 13.5 },
  pill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
  pillText: { fontSize: 12.5, fontWeight: '700' },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  chipText: { fontSize: 14, fontWeight: '600', color: C.ink },
  chipTextOn: { color: '#fff' },
  comment: { backgroundColor: C.meSofter, borderRadius: 10, padding: 10, gap: 3 },
  cHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cName: { fontWeight: '700', fontSize: 13.5, color: C.ink },
  cTag: { fontSize: 11.5, color: C.slateBlue, fontWeight: '600' },
  cWhen: { fontSize: 12, color: C.muted },
  cBody: { fontSize: 15, color: C.ink, lineHeight: 21 },
  empty: { fontSize: 13.5, color: C.muted },
  form: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: '#fff',
    paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, fontSize: 15.5, color: C.ink, maxHeight: 140,
  },
  send: { backgroundColor: C.midNavy, borderRadius: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
