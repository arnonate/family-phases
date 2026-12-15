import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Button, Thread, confirm } from '@/components/ui';
import { todoMeta } from '@/components/todos';
import { C, ui, readable, T, themed, useTheme } from '@/lib/theme';
import { todayStr } from '@shared/custody';
import { mySide, arrName, readReceipt } from '@shared/arrangements';
import { receiptLine, useMarkRead } from '@/lib/reads';

// A to-do and its conversation (the web opens this as a modal).
export default function TodoScreen() {
  useTheme();
  const { id } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => (a.todos || []).some(t => t.id === id));
  const raw = arr?.todos.find(t => t.id === id);
  useMarkRead('todo', raw, arr, me?.id);
  if (!me) return null;
  if (!raw) return <Text style={[s.muted, { padding: 16 }]}>This to-do was deleted.</Text>;

  const t = { ...raw, arr };
  const canDelete = !!mySide(arr, me.id);
  const { text, overdue } = todoMeta(t, { tod: todayStr(), meId: me.id, arrLabel: arrangements.length > 1 ? arrName(arr) : null });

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
            <Trash2 size={19} color={C.accentInk} />
          </Pressable>
        ) : undefined,
      }} />
      <ScrollView contentContainerStyle={[s.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <View style={[ui.card, { gap: 6 }]}>
          <Text style={[s.title, t.done && s.done]}>{t.title}</Text>
          {!!text && <Text style={[s.meta, overdue && s.overdue]}>{text}</Text>}
          {t.done && <Text style={s.doneLabel}>Done</Text>}
          <Button small tone={t.done ? 'subtle' : 'green'} title={t.done ? 'Mark not done' : 'Mark done'}
            onPress={toggle} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
        <Thread comments={t.comments} meId={me.id} refresh={refresh}
          status={t.done ? null : receiptLine(readReceipt(arr, t, me.id))}
          onPost={async body => (await supabase.from('todo_comments').insert({
            todo_id: t.id, arrangement_id: t.arrangement_id, author: me.id, body,
          })).error}
          onDelete={async c => (await supabase.from('todo_comments').delete().eq('id', c.id)).error} />
      </ScrollView>
    </>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { ...T.h2, color: C.ink },
  done: { color: C.muted, textDecorationLine: 'line-through' },
  doneLabel: { ...T.label, color: C.green },
  meta: { ...T.meta, color: C.muted },
  overdue: { color: C.red, fontWeight: '600' },
  muted: { ...T.body, color: C.muted },
}));
