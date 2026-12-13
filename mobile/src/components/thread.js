import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { emailMessage } from '@/lib/api';
import { Thread, confirm, when } from '@/components/ui';
import { C, card, readable, T } from '@/lib/theme';
import { mySide, arrName, readReceipt } from '@shared/arrangements';
import { receiptLine, useMarkRead } from '@/lib/reads';
import { EndSpacer } from '@/components/EndSpacer';

// Asks, deletes the conversation, then calls done (e.g. to leave the screen)
export async function removePost(p, refresh, done) {
  const replies = p.comments?.length ? ' and its replies' : '';
  if (!(await confirm('Delete this conversation?', `"${p.title}"${replies} will be gone for everyone.`))) return;
  const { error } = await supabase.from('posts').delete().eq('id', p.id);
  if (error) { Alert.alert("Couldn't delete", error.message); return; }
  done?.();
  refresh();
}

// A conversation and its replies. The thread screen shows it full width; on
// wide screens the Messages tab shows it beside the list, where there's no
// header, so `inline` puts the delete button and arrangement name in the card.
export function PostThread({ p, arr, me, refresh, many, inline }) {
  const readOnly = !mySide(arr, me.id);
  useMarkRead('post', p, arr, me.id);
  return (
    <ScrollView contentContainerStyle={[s.content, readable]}
      contentInsetAdjustmentBehavior={inline ? 'automatic' : undefined}
      automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      {/* Beside the list, padded like its rows so the two titles line up */}
      <View style={[card, { gap: 6 }, inline && { paddingTop: 14 }]}>
        <View style={s.titleRow}>
          <Text style={s.title}>{p.title}</Text>
          {inline && p.author === me.id && (
            <Pressable onPress={() => removePost(p, refresh)} hitSlop={10} accessibilityLabel="Delete conversation">
              <Trash2 size={18} color={C.muted} />
            </Pressable>
          )}
        </View>
        <Text style={s.meta}>
          {p.profiles?.name || p.profiles?.email} · {when(p.created_at)}
          {inline && many ? ` · ${arrName(arr)}` : ''}
        </Text>
        {p.body ? <Text style={s.body}>{p.body}</Text> : null}
      </View>
      <Thread comments={p.comments} meId={me.id} refresh={refresh} readOnly={readOnly}
        emptyText="No replies yet." placeholder="Reply…" status={receiptLine(readReceipt(arr, p, me.id))}
        onPost={async body => {
          const { error } = await supabase.from('post_comments').insert({
            post_id: p.id, arrangement_id: arr.id, author: me.id, body,
          });
          if (!error) emailMessage(arr.id, p.title, body, 'reply');
          return error;
        }}
        onDelete={async c => (await supabase.from('post_comments').delete().eq('id', c.id)).error} />
      <EndSpacer />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { ...T.h2, color: C.ink, flex: 1 },
  meta: { ...T.meta, color: C.muted },
  body: { ...T.body, color: C.ink, marginTop: 4 },
});
