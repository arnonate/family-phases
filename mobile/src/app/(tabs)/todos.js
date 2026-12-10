import { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, confirm } from '@/components/ui';
import { TodoRow, todoMeta } from '@/components/todos';
import { C } from '@/lib/theme';
import { todayStr } from '@shared/custody';
import { mySide, childIdentity, arrName } from '@shared/arrangements';

export default function Todos() {
  const { arrangements, me, loading, refresh } = useStore();
  const [sel, setSel] = useState('all');
  if (!me) return null;

  const tod = todayStr();
  const child = childIdentity(arrangements, me.id);
  const canAdd = arrangements.some(a => mySide(a, me.id));
  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);

  // Kids see their own arrangement's list, read-only except for comments (web parity)
  const todos = child
    ? (child.arr.todos || []).map(t => ({ ...t, arr: child.arr }))
    : (active ? [active] : arrangements)
      .flatMap(a => (a.todos || []).map(t => ({ ...t, arr: a })))
      .sort((a, b) => (a.done - b.done) || ((a.due || '9999') < (b.due || '9999') ? -1 : 1));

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
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Text style={s.h1}>To-Dos</Text>
          {!child && canAdd && <Button small title="+ Add"
            onPress={() => router.push({ pathname: '/new-todo', params: { arr: active?.id || '' } })} />}
        </View>
        {!child && <ArrChips arrangements={arrangements} value={sel} onChange={setSel} withAll />}
      </View>
      <FlatList
        data={todos}
        keyExtractor={t => t.id}
        contentContainerStyle={s.list}
        refreshing={loading}
        onRefresh={refresh}
        ListEmptyComponent={<Text style={s.muted}>
          {child ? 'Nothing here yet.' : 'Nothing here. Add reminders for forms, payments, gear to pack, pickups…'}
        </Text>}
        renderItem={({ item: t }) => {
          // Kids see the due date and kid only, like the web's child list
          const { text, overdue } = child
            ? todoMeta({ ...t, assigned_to: null }, { tod })
            : todoMeta(t, { tod, meId: me.id, arrLabel: arrangements.length > 1 ? arrName(t.arr) : null });
          return (
            <TodoRow t={t} meta={text} overdue={overdue}
              onToggle={child ? null : () => toggle(t)}
              onOpen={() => router.push(`/todo/${t.id}`)}
              onDelete={!child && mySide(t.arr, me.id) ? () => remove(t) : null} />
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
  muted: { fontSize: 14, color: C.muted },
});
