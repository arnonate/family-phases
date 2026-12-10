import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeftRight, Bell } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import Moon, { phaseLabel } from '@/components/Moon';
import { Pill } from '@/components/ui';
import { C, card } from '@/lib/theme';
import {
  todayStr, addDays, pd, fmt, fmtTime, daySummary, custodyFor, isTransfer, nextTransfer, activityOn,
} from '@shared/custody';
import { sideName, kidSideName, childIdentity, kidName, arrName } from '@shared/arrangements';

export default function Today() {
  const { loading, error, me, arrangements, notifications, refresh } = useStore();
  const unread = notifications.filter(n => !n.read).length;
  const tod = todayStr();
  const refreshing = loading && !!me;

  let body;
  if (loading && !me) body = <Text style={s.muted}>Loading…</Text>;
  else if (error) body = <Text style={s.error}>Couldn&apos;t load your family: {error}</Text>;
  else if (!arrangements.length) {
    body = (
      <View style={card}>
        <Text style={s.h2}>No arrangements yet</Text>
        <Text style={s.muted}>Set up your family at family-phases.vercel.app for now. It will show up here once it exists.</Text>
      </View>
    );
  } else {
    const child = childIdentity(arrangements, me.id);
    body = child ? <ChildToday child={child} tod={tod} /> : <ParentToday arrangements={arrangements} tod={tod} />;
  }

  const first = (childIdentity(arrangements, me?.id)?.kid.name || me?.name || '').split(' ')[0];
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={s.headRow}>
          <Text style={s.h1}>Hello{first ? `, ${first}` : ''} 👋</Text>
          <Pressable onPress={() => router.push('/notifications')} hitSlop={10} style={s.bell}
            accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
            <Bell size={22} color={C.midNavy} />
            {unread > 0 && <View style={s.badge}><Text style={s.badgeText}>{unread > 9 ? '9+' : unread}</Text></View>}
          </Pressable>
        </View>
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

function ParentToday({ arrangements, tod }) {
  const totalKids = arrangements.reduce((n, a) => n + a.children.length, 0);
  const home = arrangements.flatMap(a =>
    a.children.filter(k => custodyFor(a.schedule, a.deviations, tod, k.id) === 'h'));
  return (
    <>
      {totalKids > 0 && (
        <View style={[card, s.row, { gap: 16 }]}>
          <Moon size={52} frac={home.length / totalKids} />
          <View style={{ flex: 1 }}>
            <Text style={s.phase}>Tonight: {phaseLabel(home.length, totalKids)}</Text>
            <Text style={s.muted}>
              {home.length ? `Home: ${home.map(k => k.name).join(', ')}` : 'All kids at their other homes tonight.'}
            </Text>
          </View>
        </View>
      )}

      {arrangements.map(a => {
        const nt = nextTransfer(a.schedule, a.deviations, a.children, tod);
        return (
          <View key={a.id} style={card}>
            <Text style={s.h2}>Next switch{arrangements.length > 1 ? ` · ${arrName(a)}` : ''}</Text>
            <Text style={s.stat}>{nt ? fmt(nt) : '—'}</Text>
            <Text style={s.muted}>{nt ? (a.transfer_time || '') : 'No switch in the next 60 days'}</Text>
          </View>
        );
      })}

      <View style={card}>
        <Text style={s.h2}>Week at a glance</Text>
        {[...Array(7)].map((_, i) => {
          const d = addDays(tod, i);
          return (
            <View key={d} style={[s.weekRow, i > 0 && s.weekRule]}>
              <View style={s.weekDate}>
                <Text style={s.weekDay}>{i === 0 ? 'Today' : pd(d).toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                <Text style={s.small}>{pd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                {arrangements.map(a => {
                  const w = daySummary(a.schedule, a.deviations, a.children, d);
                  const acts = (a.activities || []).filter(act => activityOn(act, d));
                  return (
                    <View key={a.id} style={{ gap: 3 }}>
                      <View style={[s.row, { gap: 6 }]}>
                        {arrangements.length > 1 && <Text style={s.small}>{arrName(a)}</Text>}
                        <Pill side={w}>{w ? (w === 'mix' ? 'Split' : sideName(a, w)) : '—'}</Pill>
                        {isTransfer(a.schedule, a.deviations, a.children, d) &&
                          <ArrowLeftRight size={12} strokeWidth={2.5} color={C.slateBlue} />}
                      </View>
                      {acts.map(act => (
                        <Text key={act.id} style={s.act}>
                          {act.time ? <Text style={s.b}>{fmtTime(act.time)} </Text> : null}
                          {act.name}
                          {act.child_ids?.length > 0 && (
                            <Text style={s.mutedInline}> — {act.child_ids.map(id => kidName(a, id)).join(', ')}</Text>
                          )}
                        </Text>
                      ))}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

function ChildToday({ child, tod }) {
  const { arr, kid } = child;
  const w = custodyFor(arr.schedule, arr.deviations, tod, kid.id);
  const nt = nextTransfer(arr.schedule, arr.deviations, [kid], addDays(tod, -1));
  return (
    <>
      <View style={card}>
        <Text style={s.h2}>Tonight you&apos;re with</Text>
        <Text style={s.stat}>{w ? kidSideName(arr, w) : '—'}</Text>
      </View>
      <View style={card}>
        <Text style={s.h2}>Next switch</Text>
        <Text style={s.stat}>{nt ? (nt === tod ? 'Today' : fmt(nt)) : '—'}</Text>
        <Text style={s.muted}>{nt ? (arr.transfer_time || '') : 'No switch in the next 60 days'}</Text>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bell: { padding: 6 },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.red,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center' },
  h1: { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.4, marginTop: 4 },
  h2: { fontSize: 13, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  phase: { fontSize: 17, fontWeight: '700', color: C.ink, marginBottom: 2 },
  stat: { fontSize: 22, fontWeight: '800', color: C.navy },
  muted: { fontSize: 14, color: C.muted },
  mutedInline: { color: C.muted },
  small: { fontSize: 12.5, color: C.muted },
  error: { fontSize: 14, color: C.red },
  b: { fontWeight: '700' },
  weekRow: { flexDirection: 'row', paddingVertical: 9, gap: 12 },
  weekRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  weekDate: { width: 56 },
  weekDay: { fontSize: 14, fontWeight: '700', color: C.ink },
  act: { fontSize: 13.5, color: C.ink },
});
