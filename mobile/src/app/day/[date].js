import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import Moon, { phaseLabel } from '@/components/Moon';
import { ArrChips, Button, Pill, Thread } from '@/components/ui';
import { C, ui, readable, T, themed, useTheme } from '@/lib/theme';
import { fmt, fmtTime, custodyFor, activityOn } from '@shared/custody';
import { holidayOn } from '@shared/holidays';
import { sideName, mySide, kidName, arrName } from '@shared/arrangements';
import { EndSpacer } from '@/components/EndSpacer';

// One day: who has which kids, that day's activities, and its comment thread.
export default function Day() {
  useTheme();
  const { date, arr } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const [postArr, setPostArr] = useState(null);
  if (!me || !arrangements.length) return null;

  const readOnly = arrangements.every(a => !mySide(a, me.id));
  const active = arrangements.find(a => a.id === arr);
  const shown = active ? [active] : arrangements;
  const multi = shown.length > 1;
  const target = postArr || shown[0].id;

  const allKids = shown.flatMap(a => a.children);
  const home = shown.flatMap(a => a.children.filter(k => custodyFor(a.schedule, a.deviations, date, k.id) === 'h'));
  const acts = shown.flatMap(a => (a.activities || []).filter(act => activityOn(act, date)).map(act => ({ ...act, arr: a })));
  const comments = shown
    .flatMap(a => (a.day_comments || []).filter(c => c.date === date).map(c => ({ ...c, tag: multi ? arrName(a) : null })))
    .sort((p, q) => (p.created_at < q.created_at ? -1 : 1));

  return (
    <>
      <Stack.Screen options={{ title: fmt(date, { weekday: 'long', month: 'long', day: 'numeric' }) }} />
      <ScrollView contentContainerStyle={[s.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        {allKids.length > 0 && (
          <View style={[ui.card, s.row, { gap: 14 }]}>
            <Moon size={44} frac={home.length / allKids.length} />
            <View style={{ flex: 1 }}>
              <Text style={s.phase}>{phaseLabel(home.length, allKids.length)}</Text>
              <Text style={s.muted}>{home.length ? `Home: ${home.map(k => k.name).join(', ')}` : 'All kids at their other homes.'}</Text>
            </View>
          </View>
        )}

        <View style={[ui.card, { gap: 12 }]}>
          {shown.map(a => {
            const groups = { h: [], c: [] };
            a.children.forEach(k => { const w = custodyFor(a.schedule, a.deviations, date, k.id); if (w) groups[w].push(k); });
            return (
              <View key={a.id} style={{ gap: 8 }}>
                {multi && <Text style={s.h2}>{arrName(a)}</Text>}
                {!!holidayOn(a.schedule, date) && <Text style={s.muted}>{holidayOn(a.schedule, date).name}</Text>}
                {!a.children.length && <Text style={s.muted}>No children added yet.</Text>}
                {['h', 'c'].filter(side => groups[side].length).map(side => (
                  <View key={side} style={s.row}>
                    <Pill side={side}>{sideName(a, side)}</Pill>
                    {groups[side].map(k => (
                      <View key={k.id} style={s.kid}>
                        <View style={[s.dot, { backgroundColor: k.color || C.periwinkle }]} />
                        <Text style={s.body}>{k.name}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          })}
        </View>

        {acts.length > 0 && (
          <View style={[ui.card, { gap: 10 }]}>
            <Text style={s.h2}>Activities</Text>
            {acts.map(act => {
              const w = custodyFor(act.arr.schedule, act.arr.deviations, date, act.child_ids?.[0] || act.arr.children[0]?.id);
              return (
                <View key={act.id} style={{ gap: 3 }}>
                  <View style={[s.row, { justifyContent: 'space-between' }]}>
                    <Text style={s.b}>{act.name}</Text>
                    {w && <Pill side={w}>{sideName(act.arr, w)}</Pill>}
                  </View>
                  <Text style={s.small}>
                    {[fmtTime(act.time), act.location, act.child_ids?.map(id => kidName(act.arr, id)).join(', ')].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={[ui.card, { gap: 12 }]}>
          <Text style={s.h2}>Conversation</Text>
          {multi && (
            <ArrChips arrangements={shown} value={target} onChange={setPostArr} />
          )}
          <Thread comments={comments} meId={me.id} refresh={refresh}
            emptyText="No comments for this day yet."
            placeholder={multi ? `Comment for ${arrName(shown.find(a => a.id === target))}…` : 'Write a comment…'}
            onPost={async body => (await supabase.from('day_comments').insert({
              arrangement_id: target, date, author: me.id, body,
            })).error}
            onDelete={async c => (await supabase.from('day_comments').delete().eq('id', c.id)).error} />
        </View>

        {!readOnly && (
          <Button title="Propose a change for this day"
            onPress={() => router.push({ pathname: '/propose', params: { date, arr: active?.id || '' } })} />
        )}
        <EndSpacer />
      </ScrollView>
    </>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  h2: { ...T.eyebrow, color: C.muted },
  phase: { ...T.h2, color: C.ink, marginBottom: 2 },
  body: { ...T.body, color: C.ink },
  b: { ...T.title, color: C.ink },
  muted: { ...T.body, color: C.muted },
  small: { ...T.meta, color: C.muted },
  kid: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
}));
