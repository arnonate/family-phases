import { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { emailMessage } from '@/lib/api';
import { ArrChips } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { C, ui, T, themed, useTheme } from '@/lib/theme';
import { useWide, openThreadNext } from '@/lib/layout';
import { mySide } from '@shared/arrangements';

export default function NewPost() {
  useTheme();
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const mine = arrangements.filter(a => mySide(a, me?.id));
  const [arrId, setArrId] = useState((mine.find(a => a.id === params.arr) || mine[0])?.id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const wide = useWide();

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
    // Wide screens show threads beside the Messages list, so go back there
    if (wide) { openThreadNext(data.id); router.back(); } else router.replace(`/thread/${data.id}`);
  }

  return (
    <Sheet title="New conversation" submit={{ title: busy ? 'Posting…' : 'Post', busy, disabled: !title.trim(), onPress: submit }}>
      <ArrChips arrangements={mine} value={arrId} onChange={setArrId} />
      <View style={[ui.card, { gap: 8 }]}>
        <Text style={s.label}>Title</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="e.g. Fall break plans"
          placeholderTextColor={C.placeholder} autoFocus />
        <Text style={[s.label, { marginTop: 6 }]}>Message (optional)</Text>
        <TextInput style={[s.input, { minHeight: 110 }]} value={body} onChangeText={setBody}
          placeholder="Start the conversation…" placeholderTextColor={C.placeholder} multiline textAlignVertical="top" />
      </View>
    </Sheet>
  );
}

const s = themed(() => ({
  label: { ...T.label, color: C.muted },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, backgroundColor: C.card },
}));
