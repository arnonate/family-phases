import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, MessageCircle } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { ArrChips, Button, Pager, clampPage, when } from '@/components/ui';
import { PostThread } from '@/components/thread';
import { C, T, themed, useTheme } from '@/lib/theme';
import { useWide, takeOpenThread } from '@/lib/layout';
import { mySide, arrName, readReceipt, receiptText } from '@shared/arrangements';

// Latest reply, else the post itself
const latest = p => (p.comments?.length ? p.comments[p.comments.length - 1] : p);
const lastActivity = p => latest(p).created_at;
const nameOf = x => x.profiles?.name || x.profiles?.email || 'Someone';
const PAGE = 15;

// Conversations in the selected arrangement (or all), latest activity first
function postsFor(arrangements, sel) {
  const one = arrangements.find(a => a.id === sel);
  return (one ? [one] : arrangements)
    .flatMap(a => (a.posts || []).map(p => ({ ...p, arr: a })))
    .sort((p, q) => (lastActivity(p) < lastActivity(q) ? 1 : -1));
}

export default function Messages() {
  useTheme();
  const { arrangements, me, loading, refresh } = useStore();
  const wide = useWide();
  const [sel, setSel] = useState('all');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const [headH, setHeadH] = useState(0);
  const list = useRef(null);

  // Opens a conversation handed over by Today or the New sheet, keeping the
  // filter if it includes the conversation and turning to its page
  useFocusEffect(useCallback(() => {
    const id = takeOpenThread();
    if (!id) return;
    const inSel = sel !== 'all' && postsFor(arrangements, sel).some(p => p.id === id);
    const next = inSel ? sel : 'all';
    const i = postsFor(arrangements, next).findIndex(p => p.id === id);
    setOpen(id);
    setSel(next);
    setPage(Math.max(0, Math.floor(i / PAGE)));
  }, [arrangements, sel]));

  if (!me) return null;

  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);
  const posts = postsFor(arrangements, sel);
  const canPost = arrangements.some(a => mySide(a, me.id));
  const pg = clampPage(page, posts.length, PAGE);
  const turn = n => { setPage(n); list.current?.scrollToOffset({ offset: 0, animated: false }); };
  // Side by side, something is always open: the pick, else the latest
  const shown = wide ? posts.find(p => p.id === open) || posts[pg * PAGE] : null;

  const head = (
    <View style={s.head} onLayout={e => setHeadH(e.nativeEvent.layout.height)}>
      <View style={s.titleRow}>
        <Text style={s.h1}>Messages</Text>
        {canPost && <Button small title="+ New"
          onPress={() => router.push({ pathname: '/new-post', params: { arr: active?.id || '' } })} />}
      </View>
      <ArrChips arrangements={arrangements} value={sel} onChange={v => { setSel(v); turn(0); }} withAll />
    </View>
  );

  const rows = (
    // Clears the floating tab bar, like every tab's main scroll view. The
    // native tabs are meant to do this but only look for the first scroll
    // view, and don't reliably catch even that.
    <FlatList
      ref={list}
      contentInsetAdjustmentBehavior="automatic"
      data={posts.slice(pg * PAGE, (pg + 1) * PAGE)}
      keyExtractor={p => p.id}
      contentContainerStyle={s.list}
      refreshing={loading}
      onRefresh={refresh}
      ListFooterComponent={<Pager page={pg} setPage={turn} total={posts.length} size={PAGE} style={{ marginTop: 4 }} />}
      ListEmptyComponent={<Text style={s.muted}>No conversations yet{canPost ? '. Start one with + New.' : '.'}</Text>}
      renderItem={({ item: p }) => {
        const n = p.comments?.length || 0;
        const on = shown?.id === p.id;
        const receipt = receiptText(readReceipt(p.arr, p, me.id));
        return (
          <Pressable onPress={() => (wide ? setOpen(p.id) : router.push(`/thread/${p.id}`))}
            accessibilityState={wide ? { selected: on } : undefined}
            style={({ pressed }) => [s.row, on && s.rowOn, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.title} numberOfLines={2}>{p.title}</Text>
              <Text style={s.meta} numberOfLines={1}>
                {n ? `${nameOf(latest(p))} replied` : nameOf(p)} · {when(lastActivity(p))}
                {arrangements.length > 1 && !active ? ` · ${arrName(p.arr)}` : ''}
              </Text>
              {!!receipt && <Text style={s.meta} numberOfLines={1}>{receipt}</Text>}
            </View>
            {n > 0 && (
              <View style={s.count}>
                <MessageCircle size={14} color={C.slateBlue} />
                <Text style={s.countText}>{n}</Text>
              </View>
            )}
            {!wide && <ChevronRight size={18} color={C.muted} />}
          </Pressable>
        );
      }}
    />
  );

  if (!wide) {
    return <SafeAreaView style={s.screen} edges={['top']}>{head}{rows}</SafeAreaView>;
  }
  return (
    <SafeAreaView style={[s.screen, s.split]} edges={['top']}>
      <View style={s.side}>{head}{rows}</View>
      {/* Starts where the list does, so the conversation lines up with its first row */}
      <View style={[s.pane, { paddingTop: headH }]}>
        {shown
          // keyed so a half-written reply doesn't carry over to another conversation
          ? <PostThread key={shown.id} p={shown} arr={shown.arr} me={me} refresh={refresh}
              many={arrangements.length > 1} inline />
          : <Text style={[s.muted, s.empty]}>Pick a conversation.</Text>}
      </View>
    </SafeAreaView>
  );
}

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper },
  split: { flexDirection: 'row' },
  side: { width: 380, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: C.line },
  pane: { flex: 1 },
  empty: { padding: 24, textAlign: 'center' },
  head: { paddingHorizontal: 16, paddingTop: 4, gap: 12, paddingBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  h1: { ...T.h1, color: C.ink },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 12, padding: 14,
    shadowColor: C.navy, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  rowOn: { borderWidth: 1.5, borderColor: C.midNavy, padding: 12.5 },
  title: { ...T.title, color: C.ink },
  meta: { ...T.meta, color: C.muted },
  muted: { ...T.body, color: C.muted },
  count: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  countText: { ...T.label, color: C.slateBlue },
}));
