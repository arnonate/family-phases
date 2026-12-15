import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bell, Check, ChevronRight } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import Moon, { phaseLabel } from '@/components/Moon';
import { DayRow } from '@/components/days';
import { GettingStarted, JoinWelcome } from '@/components/onboarding';
import { owesLine } from '@/components/expenses';
import { supabase } from '@/lib/supabase';
import { C, ui, page, T, themed, useTheme } from '@/lib/theme';
import { useWide, openThreadNext } from '@/lib/layout';
import {
  todayStr, addDays, fmt, money, balance, custodyFor, nextTransfer,
} from '@shared/custody';
import { arrName, mySide } from '@shared/arrangements';

export default function Today() {
  useTheme();
  const { loading, error, me, arrangements, notifications, refresh, invites, dismissed, dismiss } = useStore();
  const unread = notifications.filter(n => !n.read).length;
  const tod = todayStr();
  const refreshing = loading && !!me;

  let body;
  if (loading && !me) body = null; // the tabs layout shows Loading meanwhile
  else if (error) body = <Text style={s.error}>Couldn&apos;t load your family: {error}</Text>;
  else if (!arrangements.length) {
    body = (
      <View style={ui.card}>
        <Text style={s.h2}>No arrangements yet</Text>
        <Text style={s.muted}>Add one in Settings, under More. It will show up here once it exists.</Text>
      </View>
    );
  } else {
    const onboarding = { arrangements, me, invites, dismissed, dismiss, refresh };
    body = <ParentToday arrangements={arrangements} me={me} tod={tod} refresh={refresh} onboarding={onboarding} />;
  }

  const first = (me?.name || '').split(' ')[0];
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[s.content, page]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={s.headRow}>
          <Text style={s.h1}>Hello{first ? `, ${first}` : ''} 👋</Text>
          <Pressable onPress={() => router.push('/notifications')} hitSlop={10} style={s.bell}
            accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
            <Bell size={22} color={C.accentInk} />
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

function ParentToday({ arrangements, me, tod, refresh, onboarding }) {
  const wide = useWide();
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
  // The same cards, in one column on a phone or two on a wide iPad:
  // the schedule on the left, what needs reading or doing on the right.
  // (Cards hidden by a condition come out as false, which renders nothing.)
  const tonight = totalKids > 0 && (
    <View style={[ui.card, s.row, { gap: 16 }]}>
      <Moon size={52} frac={home.length / totalKids} />
      <View style={{ flex: 1 }}>
        <Text style={s.phase}>Tonight: {phaseLabel(home.length, totalKids)}</Text>
        <Text style={s.muted}>
          {home.length ? `Home: ${home.map(k => k.name).join(', ')}` : 'All kids at their other homes tonight.'}
        </Text>
      </View>
    </View>
  );
  // A new arrangement's next steps, or a newly joined parent's welcome
  const start = <><JoinWelcome {...onboarding} /><GettingStarted {...onboarding} /></>;
  const welcome = me.name === me.email?.split('@')[0] && (
    <Pressable onPress={() => router.push('/settings/profile')} style={s.banner}>
      <Text style={s.bannerText}>
        Welcome! You appear to your family as <Text style={s.b}>{me.name}</Text>. Tap to set your display name.
      </Text>
    </Pressable>
  );
  const waiting = needsMe.length > 0 && (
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
          <ChevronRight size={16} color={C.accentInk} />
        </Pressable>
      ))}
    </View>
  );
  const switches = arrangements.map(a => {
    const nt = nextTransfer(a.schedule, a.deviations, a.children, addDays(tod, -1));
    const bal = balance(a, a.expenses, a.settlements);
    const settled = Math.abs(bal) < 0.005;
    return (
      <View key={a.id} style={ui.card}>
        <Text style={s.h2}>Next switch{many ? ` · ${arrName(a)}` : ''}</Text>
        <Text style={s.stat}>{nt ? (nt === tod ? 'Today' : fmt(nt)) : '—'}</Text>
        <Text style={s.muted}>{nt ? (a.transfer_time || '') : 'No switch in the next 60 days'}</Text>
        <Pressable onPress={() => router.navigate('/expenses')} style={({ pressed }) => [s.balance, pressed && { opacity: 0.6 }]}>
          <Text style={s.muted}>Balance</Text>
          <Text style={s.amount}>
            {settled ? owesLine(a, bal) : `${money(Math.abs(bal))} · ${owesLine(a, bal, mySide(a, me.id))}`}
          </Text>
        </Pressable>
      </View>
    );
  });
  const week = <View style={ui.card}>
    <Text style={s.h2}>Week at a glance</Text>
    {[...Array(7)].map((_, i) => {
      const d = addDays(tod, i);
      return <DayRow key={d} date={d} arrangements={arrangements} label={i === 0 ? 'Today' : null} rule={i > 0} />;
    })}
  </View>;
  // Wide screens show conversations beside the Messages list, so open it there
  const openPost = id => {
    if (wide) { openThreadNext(id); router.navigate('/messages'); } else router.push(`/thread/${id}`);
  };
  const messages = <View style={ui.card}>
    <CardHead title="Messages" href="/messages" label="See all" />
    {!recentPosts.length && <Text style={s.muted}>No conversations yet.</Text>}
    {recentPosts.map((p, i) => (
      <LinkRow key={p.id} first={i === 0} onPress={() => openPost(p.id)}>
        <Text style={s.title}>{p.title}</Text>
        <Text style={s.small}>
          {p.profiles?.name || p.profiles?.email}
          {many ? ` · ${arrName(p.arr)}` : ''}
          {p.comments?.length ? ` · ${p.comments.length} repl${p.comments.length === 1 ? 'y' : 'ies'}` : ''}
        </Text>
      </LinkRow>
    ))}
  </View>;
  const todos = <View style={ui.card}>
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
  </View>;

  if (wide) {
    return (
      <View style={s.cols}>
        <View style={s.colMain}>{start}{tonight}{switches}{week}</View>
        <View style={s.colSide}>{welcome}{waiting}{messages}{todos}</View>
      </View>
    );
  }
  return <>{start}{tonight}{welcome}{waiting}{switches}{week}{messages}{todos}</>;
}

const s = themed(() => ({
  cols: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  colMain: { flex: 3, gap: 14 },
  colSide: { flex: 2, gap: 14 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bell: { padding: 6 },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.red,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { ...T.tiny, color: C.white },
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center' },
  h1: { ...T.h1, color: C.ink, marginTop: 4 },
  h2: { ...T.eyebrow, color: C.muted, marginBottom: 6 },
  phase: { ...T.h2, color: C.ink, marginBottom: 2 },
  stat: { ...T.statSm, color: C.ink },
  muted: { ...T.body, color: C.muted },
  // Same size and line height as the label beside it, so the two line up
  amount: { ...T.body, fontWeight: '700', color: C.ink, flexShrink: 1, textAlign: 'right' },
  small: { ...T.meta, color: C.muted },
  error: { ...T.body, color: C.red },
  b: { fontWeight: '700' },
  weekRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  sub: { ...T.control, color: C.slateBlue, marginBottom: 6 },
  title: { ...T.title, color: C.ink },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  todo: { gap: 12, paddingVertical: 9 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.periwinkle, alignItems: 'center', justifyContent: 'center' },
  banner: { backgroundColor: C.meSofter, borderColor: C.paleMoon, borderWidth: 1, borderRadius: 12, padding: 12, gap: 2 },
  bannerText: { ...T.body, color: C.ink },
  balance: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10, paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
}));
