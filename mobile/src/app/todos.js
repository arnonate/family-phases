import { useRef, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, Pager, clampPage, confirm } from '@/components/ui';
import { TodoRow, todoMeta } from '@/components/todos';
import { C, readable, T, themed, useTheme } from '@/lib/theme';
import { todayStr } from '@shared/custody';
import { mySide, arrName, readReceipt, receiptText } from '@shared/arrangements';
import { EndSpacer } from '@/components/EndSpacer';

// Done to-dos are kept, so the list only grows
const PAGE = 15;

export default function Todos() {
  useTheme();
  const { arrangements, me, loading, refresh } = useStore();
  const [sel, setSel] = useState('all');
  const [page, setPage] = useState(0);
  const list = useRef(null);
  if (!me) return null;

  const tod = todayStr();
  const canAdd = arrangements.some(a => mySide(a, me.id));
  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);

  const todos = (active ? [active] : arrangements)
    .flatMap(a => (a.todos || []).map(t => ({ ...t, arr: a })))
    .sort((a, b) => (a.done - b.done) || ((a.due || '9999') < (b.due || '9999') ? -1 : 1));
  const pg = clampPage(page, todos.length, PAGE);
  const turn = n => { setPage(n); list.current?.scrollToOffset({ offset: 0, animated: false }); };

  async function toggle(t) {
    const { error } = await supabase.from('todos').update({ done: !t.done }).eq('id', t.id);
    if (error) Alert.alert("Couldn't update", error.message);
    refresh();
  }
  async function remove(t) {
    const extra = t.comments?.length ? ' and its comments' : '';
    if (!(await confirm('Delete this to-do?', `"${t.title}"${extra} will be deleted. This can’t be undone.`))) return;
    const { error } = await supabase.from('todos').delete().eq('id', t.id);
    if (error) Alert.alert("Couldn't delete", error.message);
    refresh();
  }

  return (
    <View style={s.screen}>
      <View style={[s.head, readable]}>
        {canAdd && (
          <View style={s.actions}>
            <Button small title="+ Add"
              onPress={() => router.push({ pathname: '/new-todo', params: { arr: active?.id || '' } })} />
          </View>
        )}
        <ArrChips arrangements={arrangements} value={sel} onChange={v => { setSel(v); turn(0); }} withAll />
      </View>
      <FlatList
        ref={list}
        data={todos.slice(pg * PAGE, (pg + 1) * PAGE)}
        keyExtractor={t => t.id}
        contentContainerStyle={[s.list, readable]}
        refreshing={loading}
        onRefresh={refresh}
        ListFooterComponent={<><Pager page={pg} setPage={turn} total={todos.length} size={PAGE} /><EndSpacer /></>}
        ListEmptyComponent={<Text style={s.muted}>
          Nothing here. Add reminders for forms, payments, gear to pack, pickups…
        </Text>}
        renderItem={({ item: t }) => {
          const { text, overdue } = todoMeta(t, { tod, meId: me.id, arrLabel: arrangements.length > 1 ? arrName(t.arr) : null });
          return (
            <TodoRow t={t} meta={text} overdue={overdue}
              receipt={t.done ? null : receiptText(readReceipt(t.arr, t, me.id))}
              onToggle={() => toggle(t)}
              onOpen={() => router.push(`/todo/${t.id}`)}
              onDelete={mySide(t.arr, me.id) ? () => remove(t) : null} />
          );
        }}
      />
    </View>
  );
}

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper },
  head: { paddingHorizontal: 16, paddingTop: 8, gap: 12, paddingBottom: 6 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  muted: { ...T.body, color: C.muted },
}));
