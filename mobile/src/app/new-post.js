import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { emailMessage } from '@/lib/api';
import { ArrChips, Button } from '@/components/ui';
import { C, card, readable } from '@/lib/theme';
import { mySide } from '@shared/arrangements';

export default function NewPost() {
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const mine = arrangements.filter(a => mySide(a, me?.id));
  const [arrId, setArrId] = useState((mine.find(a => a.id === params.arr) || mine[0])?.id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim()) { Alert.alert('Give the conversation a title.'); return; }
    setBusy(true);
    const { data, error } = await supabase.from('posts').insert({
      arrangement_id: arrId, title: title.trim(), body: body.trim() || null, author: me.id,
    }).select('id').single();
    setBusy(false);
    if (error) { Alert.alert("Couldn't post", error.message); return; }
    emailMessage(arrId, title.trim(), body.trim() || null, 'post');
    await refresh();
    router.replace(`/thread/${data.id}`);
  }

  return (
    <ScrollView contentContainerStyle={[s.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <ArrChips arrangements={mine} value={arrId} onChange={setArrId} />
      <View style={[card, { gap: 8 }]}>
        <Text style={s.label}>Title</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="e.g. Fall break plans"
          placeholderTextColor="#9aa3b2" autoFocus />
        <Text style={[s.label, { marginTop: 6 }]}>Message (optional)</Text>
        <TextInput style={[s.input, { minHeight: 110 }]} value={body} onChangeText={setBody}
          placeholder="Start the conversation…" placeholderTextColor="#9aa3b2" multiline textAlignVertical="top" />
      </View>
      <Button title={busy ? 'Posting…' : 'Post'} disabled={busy || !title.trim()} onPress={submit} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 15.5, color: C.ink, backgroundColor: '#fff' },
});
