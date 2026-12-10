import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import Moon, { phaseLabel } from '@/components/Moon';
import { ArrChips, Button, Pill, Thread } from '@/components/ui';
import { C, card } from '@/lib/theme';
import { fmt, fmtTime, custodyFor, activityOn } from '@shared/custody';
import { sideName, kidSideName, mySide, kidName, childIdentity, arrName } from '@shared/arrangements';

// One day: who has which kids, that day's activities, and its comment thread.
export default function Day() {
  const { date, arr } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const [postArr, setPostArr] = useState(null);
  if (!me || !arrangements.length) return null;

  const child = !!childIdentity(arrangements, me.id);
  const readOnly = child || arrangements.every(a => !mySide(a, me.id));
  const nameFor = child ? kidSideName : sideName;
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
      <ScrollView contentContainerStyle={s.content} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        {allKids.length > 0 && (
          <View style={[card, s.row, { gap: 14 }]}>
            <Moon size={44} frac={home.length / allKids.length} />
            <View style={{ flex: 1 }}>
              <Text style={s.phase}>{phaseLabel(home.length, allKids.length)}</Text>
              <Text style={s.muted}>{home.length ? `Home: ${home.map(k => k.name).join(', ')}` : 'All kids at their other homes.'}</Text>
            </View>
          </View>
        )}

        <View style={[card, { gap: 12 }]}>
          {shown.map(a => {
            const groups = { h: [], c: [] };
            a.children.forEach(k => { const w = custodyFor(a.schedule, a.deviations, date, k.id); if (w) groups[w].push(k); });
            return (
              <View key={a.id} style={{ gap: 8 }}>
                {multi && <Text style={s.h2}>{arrName(a)}</Text>}
                {!a.children.length && <Text style={s.muted}>No children added yet.</Text>}
                {['h', 'c'].filter(side => groups[side].length).map(side => (
                  <View key={side} style={s.row}>
                    <Pill side={side}>{nameFor(a, side)}</Pill>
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
          <View style={[card, { gap: 10 }]}>
            <Text style={s.h2}>Activities</Text>
            {acts.map(act => {
              const w = custodyFor(act.arr.schedule, act.arr.deviations, date, act.child_ids?.[0] || act.arr.children[0]?.id);
              return (
                <View key={act.id} style={{ gap: 3 }}>
                  <View style={[s.row, { justifyContent: 'space-between' }]}>
                    <Text style={s.b}>{act.name}</Text>
                    {w && <Pill side={w}>{nameFor(act.arr, w)}</Pill>}
                  </View>
                  <Text style={s.small}>
                    {[fmtTime(act.time), act.location, act.child_ids?.map(id => kidName(act.arr, id)).join(', ')].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={[card, { gap: 12 }]}>
          <Text style={s.h2}>Conversation</Text>
          {multi && !child && (
            <ArrChips arrangements={shown} value={target} onChange={setPostArr} allLabel={null} />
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
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  h2: { fontSize: 13, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  phase: { fontSize: 17, fontWeight: '700', color: C.ink, marginBottom: 2 },
  body: { fontSize: 15, color: C.ink },
  b: { fontSize: 15, fontWeight: '700', color: C.ink },
  muted: { fontSize: 14, color: C.muted },
  small: { fontSize: 13, color: C.muted },
  kid: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
