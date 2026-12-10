import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Button, Thread, confirm } from '@/components/ui';
import { todoMeta } from '@/components/todos';
import { C, card } from '@/lib/theme';
import { todayStr } from '@shared/custody';
import { mySide, childIdentity, arrName } from '@shared/arrangements';

// A to-do and its conversation (the web opens this as a modal).
export default function TodoScreen() {
  const { id } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => (a.todos || []).some(t => t.id === id));
  const raw = arr?.todos.find(t => t.id === id);
  if (!me) return null;
  if (!raw) return <Text style={[s.muted, { padding: 16 }]}>This to-do was deleted.</Text>;

  const t = { ...raw, arr };
  const child = !!childIdentity(arrangements, me.id);
  const canDelete = !child && !!mySide(arr, me.id);
  const { text, overdue } = child
    ? todoMeta({ ...t, assigned_to: null }, { tod: todayStr() })
    : todoMeta(t, { tod: todayStr(), meId: me.id, arrLabel: arrangements.length > 1 ? arrName(arr) : null });

  async function toggle() {
    const { error } = await supabase.from('todos').update({ done: !t.done }).eq('id', t.id);
    if (error) Alert.alert("Couldn't update", error.message);
    refresh();
  }
  async function remove() {
    const extra = t.comments?.length ? ' and its comments' : '';
    if (!(await confirm('Delete this to-do?', `"${t.title}"${extra} will be deleted. This can’t be undone.`))) return;
    const { error } = await supabase.from('todos').delete().eq('id', t.id);
    if (error) { Alert.alert("Couldn't delete", error.message); return; }
    router.back();
    refresh();
  }

  return (
    <>
      <Stack.Screen options={{
        title: 'To-do',
        headerRight: canDelete ? () => (
          <Pressable onPress={remove} hitSlop={10} accessibilityLabel="Delete to-do">
            <Trash2 size={19} color={C.red} />
          </Pressable>
        ) : undefined,
      }} />
      <ScrollView contentContainerStyle={s.content} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <View style={[card, { gap: 6 }]}>
          <Text style={[s.title, t.done && s.done]}>{t.title}</Text>
          {!!text && <Text style={[s.meta, overdue && s.overdue]}>{text}</Text>}
          {t.done && <Text style={s.doneLabel}>Done</Text>}
          {!child && (
            <Button small tone={t.done ? 'subtle' : 'green'} title={t.done ? 'Mark not done' : 'Mark done'}
              onPress={toggle} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
          )}
        </View>
        <Thread comments={t.comments} meId={me.id} refresh={refresh}
          onPost={async body => (await supabase.from('todo_comments').insert({
            todo_id: t.id, arrangement_id: t.arrangement_id, author: me.id, body,
          })).error}
          onDelete={async c => (await supabase.from('todo_comments').delete().eq('id', c.id)).error} />
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 19, fontWeight: '800', color: C.navy },
  done: { color: C.muted, textDecorationLine: 'line-through' },
  doneLabel: { fontSize: 13, fontWeight: '700', color: C.green },
  meta: { fontSize: 13.5, color: C.muted },
  overdue: { color: C.red, fontWeight: '600' },
  muted: { fontSize: 14, color: C.muted },
});
