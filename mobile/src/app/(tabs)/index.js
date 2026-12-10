import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeftRight, Bell, Check, ChevronRight } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import Moon, { phaseLabel } from '@/components/Moon';
import { Pill } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { C, card } from '@/lib/theme';
import {
  todayStr, addDays, pd, fmt, fmtTime, money, balance, daySummary, custodyFor, isTransfer, nextTransfer, activityOn,
} from '@shared/custody';
import { sideName, kidSideName, childIdentity, kidName, arrName, mySide } from '@shared/arrangements';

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
    body = child ? <ChildToday child={child} tod={tod} /> : <ParentToday arrangements={arrangements} me={me} tod={tod} refresh={refresh} />;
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

// A tappable card row with a trailing chevron
function LinkRow({ onPress, children, first }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.linkRow, !first && s.weekRule, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>{children}</View>
      <ChevronRight size={16} color={C.muted} />
    </Pressable>
  );
}

function CardHead({ title, href, label }) {
  return (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <Text style={s.h2}>{title}</Text>
      <Pressable onPress={() => router.navigate(href)} hitSlop={8}><Text style={s.sub}>{label}</Text></Pressable>
    </View>
  );
}

function ParentToday({ arrangements, me, tod, refresh }) {
  // Items needing my decision: created by the other home (same rule as the web)
  const needsMe = [];
  for (const a of arrangements) {
    const side = mySide(a, me.id);
    if (!side) continue;
    a.expenses.filter(e => e.status === 'pending' && mySide(a, e.created_by) !== side)
      .forEach(e => needsMe.push({ type: 'expense', a, item: e }));
    a.deviations.filter(d => d.status === 'proposed' && mySide(a, d.proposed_by) !== side)
      .forEach(d => needsMe.push({ type: 'deviation', a, item: d }));
  }
  const openTodos = arrangements.flatMap(a => a.todos.filter(t => !t.done).map(t => ({ ...t, arr: a }))).slice(0, 8);
  const lastActivity = p => (p.comments?.length ? p.comments[p.comments.length - 1].created_at : p.created_at);
  const recentPosts = arrangements.flatMap(a => (a.posts || []).map(p => ({ ...p, arr: a })))
    .sort((x, y) => (lastActivity(x) < lastActivity(y) ? 1 : -1)).slice(0, 3);
  const many = arrangements.length > 1;

  async function finish(t) {
    const { error } = await supabase.from('todos').update({ done: true }).eq('id', t.id);
    if (!error) refresh();
  }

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

      {me.name === me.email?.split('@')[0] && (
        <Pressable onPress={() => router.push('/settings')} style={s.banner}>
          <Text style={s.bannerText}>
            Welcome! You appear to your family as <Text style={s.b}>{me.name}</Text>. Tap to set your display name.
          </Text>
        </Pressable>
      )}

      {needsMe.length > 0 && (
        <View style={s.banner}>
          <Text style={[s.bannerText, s.b, { marginBottom: 2 }]}>Waiting on you</Text>
          {needsMe.map((n, i) => (
            <Pressable key={i} onPress={() => router.navigate(n.type === 'expense' ? '/expenses' : '/calendar')}
              style={({ pressed }) => [s.row, { gap: 6, paddingVertical: 4 }, pressed && { opacity: 0.6 }]}>
              <Text style={[s.bannerText, { flex: 1 }]}>
                {n.type === 'expense'
                  ? `A ${money(Number(n.item.amount))} expense`
                  : `A schedule change (${fmt(n.item.start_date)})`}
                {many ? ` in ${arrName(n.a)}` : ''}
              </Text>
              <ChevronRight size={16} color={C.midNavy} />
            </Pressable>
          ))}
        </View>
      )}

      {arrangements.map(a => {
        const nt = nextTransfer(a.schedule, a.deviations, a.children, addDays(tod, -1));
        const bal = balance(a, a.expenses, a.settlements);
        const settled = Math.abs(bal) < 0.005;
        return (
          <View key={a.id} style={card}>
            <Text style={s.h2}>Next switch{many ? ` · ${arrName(a)}` : ''}</Text>
            <Text style={s.stat}>{nt ? (nt === tod ? 'Today' : fmt(nt)) : '—'}</Text>
            <Text style={s.muted}>{nt ? (a.transfer_time || '') : 'No switch in the next 60 days'}</Text>
            <Pressable onPress={() => router.push('/expenses')} style={({ pressed }) => [s.balance, pressed && { opacity: 0.6 }]}>
              <Text style={s.muted}>Balance</Text>
              <Text style={[s.b, { color: settled ? C.ink : bal > 0 ? C.red : C.green }]}>
                {settled ? 'All settled up'
                  : `${money(Math.abs(bal))} · ${bal > 0 ? `${sideName(a, 'h')} owes ${sideName(a, 'c')}` : `${sideName(a, 'c')} owes ${sideName(a, 'h')}`}`}
              </Text>
            </Pressable>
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

      <View style={card}>
        <CardHead title="Messages" href="/messages" label="See all" />
        {!recentPosts.length && <Text style={s.muted}>No conversations yet.</Text>}
        {recentPosts.map((p, i) => (
          <LinkRow key={p.id} first={i === 0} onPress={() => router.push(`/thread/${p.id}`)}>
            <Text style={s.title}>{p.title}</Text>
            <Text style={s.small}>
              {p.profiles?.name || p.profiles?.email}
              {many ? ` · ${arrName(p.arr)}` : ''}
              {p.comments?.length ? ` · ${p.comments.length} repl${p.comments.length === 1 ? 'y' : 'ies'}` : ''}
            </Text>
          </LinkRow>
        ))}
      </View>

      <View style={card}>
        <CardHead title="Open to-dos" href="/todos" label="See all" />
        {!openTodos.length && <Text style={s.muted}>All clear, no open to-dos.</Text>}
        {openTodos.map((t, i) => {
          const overdue = t.due && t.due < tod;
          return (
            <View key={t.id} style={[s.row, s.todo, i > 0 && s.weekRule]}>
              <Pressable onPress={() => finish(t)} hitSlop={8} style={s.check}
                accessibilityRole="checkbox" accessibilityState={{ checked: false }} accessibilityLabel={`Mark ${t.title} done`}>
                <Check size={14} color="transparent" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{t.title}</Text>
                {(t.due || many) && (
                  <Text style={[s.small, overdue && { color: C.red }]}>
                    {t.due ? `${overdue ? 'Overdue · ' : ''}${t.due === tod ? 'Today' : fmt(t.due)}` : ''}
                    {many ? `${t.due ? ' · ' : ''}${arrName(t.arr)}` : ''}
                  </Text>
                )}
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
  // Only the child's own open items here; the To-Dos tab has everything
  const myTodos = (arr.todos || []).filter(t => !t.done && t.child_id === kid.id);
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
      <View style={card}>
        <CardHead title="Your next 7 days" href="/calendar" label="Calendar" />
        {[...Array(7)].map((_, i) => {
          const d = addDays(tod, i);
          const dw = custodyFor(arr.schedule, arr.deviations, d, kid.id);
          const acts = (arr.activities || []).filter(act => activityOn(act, d)
            && (!act.child_ids?.length || act.child_ids.includes(kid.id)));
          return (
            <View key={d} style={[s.weekRow, i > 0 && s.weekRule]}>
              <View style={s.weekDate}>
                <Text style={s.weekDay}>{i === 0 ? 'Today' : pd(d).toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                <Text style={s.small}>{pd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Pill side={dw}>{dw ? kidSideName(arr, dw) : '—'}</Pill>
                {acts.map(act => (
                  <Text key={act.id} style={s.act}>
                    {act.time ? <Text style={s.b}>{fmtTime(act.time)} </Text> : null}{act.name}
                  </Text>
                ))}
              </View>
            </View>
          );
        })}
      </View>
      {myTodos.length > 0 && (
        <View style={card}>
          <CardHead title="Your to-dos" href="/todos" label="See all" />
          {myTodos.map((t, i) => (
            <View key={t.id} style={[s.todo, i > 0 && s.weekRule]}>
              <Text style={s.title}>{t.title}</Text>
              {t.due && <Text style={s.small}>{t.due === tod ? 'Today' : fmt(t.due)}</Text>}
            </View>
          ))}
        </View>
      )}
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
  sub: { fontSize: 13, color: C.slateBlue, fontWeight: '600', marginBottom: 6 },
  title: { fontSize: 15, fontWeight: '600', color: C.ink },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  todo: { gap: 12, paddingVertical: 9 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.periwinkle, alignItems: 'center', justifyContent: 'center' },
  banner: { backgroundColor: '#ede9fe', borderRadius: 12, padding: 12, gap: 2 },
  bannerText: { fontSize: 14, color: '#3b2a7a', lineHeight: 19 },
  balance: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10, paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
});
