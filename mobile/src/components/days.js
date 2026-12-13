import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeftRight, ChevronRight, MessageCircle } from 'lucide-react-native';
import { C, sideTone as tone, T } from '@/lib/theme';
import { pd, fmtTime, daySummary, isTransfer, activityOn } from '@shared/custody';
import { sideName, kidName, arrName } from '@shared/arrangements';
import Moon, { phaseLabel, phaseOn } from '@/components/Moon';

// One day as a list row: Today's week at a glance and the calendar's list
// view both use it (web .wl-row). A stripe down the left edge shows who has
// the kids in each arrangement, so the name is written only on the first row
// (lead) and on switch days, when it changes. A small moon beside the date
// is that night's phase. Lines wrap rather than truncate; places shows
// activities' locations too.
export function DayRow({ date, arrangements, label, today, rule, lead, places, onPress }) {
  const many = arrangements.length > 1;
  const days = arrangements.map(a => ({
    a,
    w: daySummary(a.schedule, a.deviations, a.children, date),
    switch: isTransfer(a.schedule, a.deviations, a.children, date),
    acts: (a.activities || []).filter(act => activityOn(act, date)),
    comments: (a.day_comments || []).filter(c => c.date === date).length,
  }));
  const day = pd(date);
  const phase = phaseOn(arrangements, date);
  // The stripe says who has the kids only by color, so a screen reader
  // hears it spelled out for every day.
  const spoken = [
    label || day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
    phase.total > 0 && phaseLabel(phase.home, phase.total).toLowerCase(),
    ...days.flatMap(({ a, w, switch: sw, acts, comments }) => {
      const who = w ? (w === 'mix' ? 'split' : sideName(a, w)) : null;
      return [
        who && `${many ? `${arrName(a)}: ` : ''}${sw ? `switch to ${who}${a.transfer_time ? ` at ${a.transfer_time}` : ''}` : `with ${who}`}`,
        comments > 0 && `${comments} comment${comments === 1 ? '' : 's'}`,
        ...acts.map(act => [act.time && fmtTime(act.time), act.name].filter(Boolean).join(' ')),
      ];
    }),
  ].filter(Boolean).join(', ');
  const body = (
    <View style={[s.row, rule && s.rule, today && s.today]}
      accessible={!onPress} accessibilityLabel={onPress ? undefined : spoken}>
      <View style={s.bars}>
        {days.map(({ a, w }) => w === 'mix'
          ? <View key={a.id} style={s.bar}><View style={[s.half, { backgroundColor: tone('h').bar }]} /><View style={[s.half, { backgroundColor: tone('c').bar }]} /></View>
          : <View key={a.id} style={[s.bar, { backgroundColor: tone(w).bar }]} />)}
      </View>
      {phase.total > 0 && <View style={s.moon}><Moon size={15} frac={phase.home / phase.total} /></View>}
      <Text style={s.date}>
        <Text style={[s.day, (today || label) && { color: C.midNavy }]}>
          {label || day.toLocaleDateString(undefined, { weekday: 'short' })}
        </Text>
        {!label && <Text style={s.num}> {day.getDate()}</Text>}
      </Text>
      <View style={s.body}>
        {days.map(({ a, w, switch: sw, acts, comments }) => {
          const who = w ? (w === 'mix' ? 'Split' : sideName(a, w)) : null;
          const named = who && (lead || sw);
          return (
            <View key={a.id} style={{ gap: 2 }}>
              {(named || comments > 0) && (
                <View style={s.line}>
                  {named && sw && <ArrowLeftRight size={12} strokeWidth={2.5} color={tone(w).text} style={s.icon} />}
                  {named && (
                    // Wraps rather than truncating, and leads with the time
                    // like an activity, so long names never push it out
                    <Text style={[s.who, { color: tone(w).text }]}>
                      {sw && w !== 'mix' && a.transfer_time ? <Text style={s.time}>{a.transfer_time} </Text> : null}
                      {many ? `${arrName(a)}: ` : ''}{sw ? `Switch to ${who}` : `With ${who}`}
                    </Text>
                  )}
                  {comments > 0 && (
                    <View style={[s.line, s.count]} accessibilityLabel={`${comments} comment${comments === 1 ? '' : 's'}`}>
                      <MessageCircle size={11} strokeWidth={2.5} color={C.slateBlue} />
                      <Text style={s.countText}>{comments}</Text>
                    </View>
                  )}
                </View>
              )}
              {acts.map(act => (
                <Text key={act.id} style={s.act}>
                  {act.time ? <Text style={s.b}>{fmtTime(act.time)} </Text> : null}
                  {act.name}
                  {act.child_ids?.length > 0 && (
                    <Text style={s.muted}> · {act.child_ids.map(id => kidName(a, id)).join(', ')}</Text>
                  )}
                  {places && act.location ? <Text style={s.muted}> · {act.location}</Text> : null}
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
      accessibilityRole="button" accessibilityLabel={spoken}>
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', paddingVertical: 10, gap: 10 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  today: { backgroundColor: C.meSofter, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 8 },
  bars: { flexDirection: 'row', gap: 2 },
  bar: { width: 4, borderRadius: 2, overflow: 'hidden' },
  half: { flex: 1 },
  // Centered on the date's first line (body line height 21)
  moon: { paddingTop: 3 },
  date: { width: 56 },
  day: { ...T.body, fontWeight: '700', color: C.ink },
  num: { ...T.body, color: C.muted },
  body: { flex: 1, gap: 3, paddingTop: 1.5 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  // Centered on the first line of text (meta line height 18)
  icon: { marginTop: 3 },
  who: { ...T.meta, fontWeight: '600', flexShrink: 1 },
  time: { color: C.ink, fontWeight: '700' },
  count: { alignItems: 'center', minHeight: 18 },
  countText: { ...T.tag, color: C.slateBlue, marginLeft: -2 },
  act: { ...T.meta, color: C.ink },
  b: { fontWeight: '700' },
  muted: { color: C.muted, fontWeight: '400' },
});
