import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, MessageCircle } from 'lucide-react-native';
import { fmt } from '@shared/custody';
import { kidName } from '@shared/arrangements';
import { C, T } from '@/lib/theme';
import { SwipeRow, holdToDelete } from '@/components/SwipeRow';

// Who a to-do is assigned to, from the arrangement's members
export function assigneeName(t) {
  const m = (t.arr?.members || []).find(x => x.user_id === t.assigned_to);
  return m?.profiles?.name || m?.profiles?.email || null;
}

// "Overdue · Mon, Dec 7" / "Today", plus kid, assignee, and (optionally) arrangement
export function todoMeta(t, { tod, meId, arrLabel }) {
  const parts = [];
  const overdue = !t.done && t.due && t.due < tod;
  if (t.due) parts.push(`${overdue ? 'Overdue · ' : ''}${t.due === tod ? 'Today' : fmt(t.due)}`);
  if (t.child_id) parts.push(kidName(t.arr, t.child_id));
  const who = assigneeName(t);
  if (who) parts.push(`${who}${t.assigned_to === meId ? ' (you)' : ''}`);
  if (arrLabel) parts.push(arrLabel);
  return { text: parts.join(' · '), overdue };
}

// One to-do row: checkbox, title + meta (tap opens the thread), comment count.
// Swipe or hold the title to delete; the checkbox stays its own control.
export function TodoRow({ t, meta, overdue, receipt, onToggle, onOpen, onDelete }) {
  const n = t.comments?.length || 0;
  return (
    // The card keeps its shadow outside; the swipe happens inside its corners
    <View style={s.card}>
    <SwipeRow onDelete={onDelete} hold={false} style={s.row} containerStyle={s.clip}>
      <Pressable onPress={onToggle} disabled={!onToggle} hitSlop={8} accessibilityRole="checkbox"
        accessibilityState={{ checked: !!t.done, disabled: !onToggle }} accessibilityLabel={t.title}
        style={[s.box, t.done && s.boxOn, !onToggle && { opacity: 0.6 }]}>
        {t.done && <Check size={15} color={C.white} strokeWidth={3} />}
      </Pressable>
      <Pressable onPress={onOpen} style={{ flex: 1, gap: 2 }} accessibilityHint="Opens the to-do and its comments"
        {...(onDelete ? holdToDelete(onDelete) : {})}>
        <Text style={[s.title, t.done && s.done]}>{t.title}</Text>
        {!!meta && <Text style={[s.meta, overdue && s.overdue]}>{meta}</Text>}
        {!!receipt && <Text style={s.meta}>{receipt}</Text>}
      </Pressable>
      <Pressable onPress={onOpen} hitSlop={8} style={s.count} accessibilityLabel={`Comments, ${n}`}>
        <MessageCircle size={18} color={n ? C.slateBlue : C.muted} />
        {n > 0 && <Text style={s.countText}>{n}</Text>}
      </Pressable>
    </SwipeRow>
    </View>
  );
}

// Single-choice chips with a "None" option (value '' = none)
export function ChoiceChips({ options, value, onChange, noneLabel = 'None' }) {
  const opts = [{ id: '', label: noneLabel }, ...options];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {opts.map(o => (
        <Pressable key={o.id || 'none'} onPress={() => onChange(o.id)} accessibilityRole="button"
          accessibilityState={{ selected: value === o.id }} style={[s.chip, value === o.id && s.chipOn]}>
          <Text style={[s.chipText, value === o.id && s.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.white, borderRadius: 12,
    shadowColor: C.navy, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  clip: { borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.periwinkle, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.green, borderColor: C.green },
  title: { ...T.title, color: C.ink },
  done: { color: C.muted, textDecorationLine: 'line-through' },
  meta: { ...T.meta, color: C.muted },
  overdue: { color: C.red, fontWeight: '600' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  countText: { ...T.label, color: C.slateBlue },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  chipText: { ...T.control, color: C.ink },
  chipTextOn: { color: C.white },
});
