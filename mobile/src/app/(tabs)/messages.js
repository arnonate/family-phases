import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronRight, MessageCircle } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { ArrChips, Button, Pager, clampPage, when } from '@/components/ui';
import { C } from '@/lib/theme';
import { mySide, arrName } from '@shared/arrangements';

// Latest reply, else the post itself
const latest = p => (p.comments?.length ? p.comments[p.comments.length - 1] : p);
const lastActivity = p => latest(p).created_at;
const nameOf = x => x.profiles?.name || x.profiles?.email || 'Someone';
const PAGE = 15;

export default function Messages() {
  const { arrangements, me, loading, refresh } = useStore();
  const [sel, setSel] = useState('all');
  const [page, setPage] = useState(0);
  const list = useRef(null);
  if (!me) return null;

  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);
  const posts = (active ? [active] : arrangements)
    .flatMap(a => (a.posts || []).map(p => ({ ...p, arr: a })))
    .sort((p, q) => (lastActivity(p) < lastActivity(q) ? 1 : -1));
  const canPost = arrangements.some(a => mySide(a, me.id));
  const pg = clampPage(page, posts.length, PAGE);
  const turn = n => { setPage(n); list.current?.scrollToOffset({ offset: 0, animated: false }); };

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Text style={s.h1}>Messages</Text>
          {canPost && <Button small title="+ New"
            onPress={() => router.push({ pathname: '/new-post', params: { arr: active?.id || '' } })} />}
        </View>
        <ArrChips arrangements={arrangements} value={sel} onChange={v => { setSel(v); turn(0); }} withAll />
      </View>
      {/* Clears the floating tab bar, like every tab's main scroll view. The
          native tabs are meant to do this but only look for the first
          scroll view, and don't reliably catch even that. */}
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
          return (
            <Pressable onPress={() => router.push(`/thread/${p.id}`)}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.title} numberOfLines={2}>{p.title}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {n ? `${nameOf(latest(p))} replied` : nameOf(p)} · {when(lastActivity(p))}
                  {arrangements.length > 1 && !active ? ` · ${arrName(p.arr)}` : ''}
                </Text>
              </View>
              {n > 0 && (
                <View style={s.count}>
                  <MessageCircle size={14} color={C.slateBlue} />
                  <Text style={s.countText}>{n}</Text>
                </View>
              )}
              <ChevronRight size={18} color={C.muted} />
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  head: { paddingHorizontal: 16, paddingTop: 4, gap: 12, paddingBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  h1: { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.4 },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, padding: 14,
    shadowColor: C.navy, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  title: { fontSize: 15.5, fontWeight: '700', color: C.ink },
  meta: { fontSize: 13, color: C.muted },
  muted: { fontSize: 14, color: C.muted },
  count: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  countText: { fontSize: 13, fontWeight: '700', color: C.slateBlue },
});
