import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { emailMessage } from '@/lib/api';
import { Thread, confirm, when } from '@/components/ui';
import { C, card, readable } from '@/lib/theme';
import { mySide, arrName } from '@shared/arrangements';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => (a.posts || []).some(p => p.id === id));
  const p = arr?.posts.find(x => x.id === id);
  if (!me) return null;
  if (!p) return <Text style={[s.muted, { padding: 16 }]}>This conversation was deleted.</Text>;

  const readOnly = !mySide(arr, me.id);
  async function removePost() {
    const replies = p.comments?.length ? ' and its replies' : '';
    if (!(await confirm('Delete this conversation?', `"${p.title}"${replies} will be gone for everyone.`))) return;
    const { error } = await supabase.from('posts').delete().eq('id', p.id);
    if (error) { Alert.alert("Couldn't delete", error.message); return; }
    router.back();
    refresh();
  }

  return (
    <>
      <Stack.Screen options={{
        title: arrangements.length > 1 ? arrName(arr) : 'Conversation',
        headerRight: p.author === me.id ? () => (
          <Pressable onPress={removePost} hitSlop={10} accessibilityLabel="Delete conversation">
            <Trash2 size={19} color={C.red} />
          </Pressable>
        ) : undefined,
      }} />
      <ScrollView contentContainerStyle={[s.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <View style={[card, { gap: 6 }]}>
          <Text style={s.title}>{p.title}</Text>
          <Text style={s.meta}>{p.profiles?.name || p.profiles?.email} · {when(p.created_at)}</Text>
          {p.body ? <Text style={s.body}>{p.body}</Text> : null}
        </View>
        <Thread comments={p.comments} meId={me.id} refresh={refresh} readOnly={readOnly}
          emptyText="No replies yet." placeholder="Reply…"
          onPost={async body => {
            const { error } = await supabase.from('post_comments').insert({
              post_id: p.id, arrangement_id: arr.id, author: me.id, body,
            });
            if (!error) emailMessage(arr.id, p.title, body, 'reply');
            return error;
          }}
          onDelete={async c => (await supabase.from('post_comments').delete().eq('id', c.id)).error} />
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 19, fontWeight: '800', color: C.navy },
  meta: { fontSize: 13, color: C.muted },
  body: { fontSize: 15.5, color: C.ink, lineHeight: 22, marginTop: 4 },
  muted: { fontSize: 14, color: C.muted },
});
