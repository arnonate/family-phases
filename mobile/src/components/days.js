import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeftRight, ChevronRight, MessageCircle } from 'lucide-react-native';
import { Pill } from '@/components/ui';
import { C } from '@/lib/theme';
import { pd, fmtTime, daySummary, isTransfer, activityOn } from '@shared/custody';
import { sideName, kidName, arrName } from '@shared/arrangements';

// One day as a list row: who has the kids in each arrangement, switch and
// comment markers, and that day's activities. Today's week at a glance and
// the calendar's list view both use it (web .wl-row).
export function DayRow({ date, arrangements, label, today, rule, onPress }) {
  const many = arrangements.length > 1;
  const body = (
    <View style={[s.row, rule && s.rule, today && s.today]}>
      <View style={s.date}>
        <Text style={[s.day, today && { color: C.midNavy }]}>
          {label || pd(date).toLocaleDateString(undefined, { weekday: 'short' })}
        </Text>
        <Text style={s.small}>{pd(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        {arrangements.map(a => {
          const w = daySummary(a.schedule, a.deviations, a.children, date);
          const acts = (a.activities || []).filter(act => activityOn(act, date));
          const comments = (a.day_comments || []).filter(c => c.date === date).length;
          return (
            <View key={a.id} style={{ gap: 3 }}>
              <View style={s.line}>
                {many && <Text style={s.small}>{arrName(a)}</Text>}
                <Pill side={w}>{w ? (w === 'mix' ? 'Split' : sideName(a, w)) : '—'}</Pill>
                {isTransfer(a.schedule, a.deviations, a.children, date) &&
                  <ArrowLeftRight size={12} strokeWidth={2.5} color={C.slateBlue} />}
                {comments > 0 && (
                  <View style={s.line} accessibilityLabel={`${comments} comment${comments === 1 ? '' : 's'}`}>
                    <MessageCircle size={11} strokeWidth={2.5} color={C.slateBlue} />
                    <Text style={s.count}>{comments}</Text>
                  </View>
                )}
              </View>
              {acts.map(act => (
                <Text key={act.id} style={s.act}>
                  {act.time ? <Text style={s.b}>{fmtTime(act.time)} </Text> : null}
                  {act.name}
                  {act.child_ids?.length > 0 && (
                    <Text style={s.muted}> — {act.child_ids.map(id => kidName(a, id)).join(', ')}</Text>
                  )}
                  {act.location ? <Text style={s.muted}> · {act.location}</Text> : null}
                </Text>
              ))}
            </View>
          );
        })}
      </View>
      {onPress && <ChevronRight size={16} color={C.muted} style={{ alignSelf: 'center' }} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}
      accessibilityRole="button">
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', paddingVertical: 9, gap: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  today: { backgroundColor: C.meSofter, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 8 },
  date: { width: 56 },
  day: { fontSize: 14, fontWeight: '700', color: C.ink },
  small: { fontSize: 12.5, color: C.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  count: { fontSize: 12, fontWeight: '700', color: C.slateBlue, marginLeft: -3 },
  act: { fontSize: 13.5, color: C.ink },
  b: { fontWeight: '700' },
  muted: { color: C.muted },
});
