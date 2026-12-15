import { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, DateField } from '@/components/ui';
import { ChoiceChips } from '@/components/todos';
import { Sheet } from '@/components/sheet';
import { C, ui, T, themed, useTheme } from '@/lib/theme';
import { mySide } from '@shared/arrangements';

export default function NewTodo() {
  useTheme();
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const mine = arrangements.filter(a => mySide(a, me?.id));
  const [arrId, setArrId] = useState((mine.find(a => a.id === params.arr) || mine[0])?.id);
  const arr = mine.find(a => a.id === arrId);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [childId, setChildId] = useState('');
  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);
  if (!arr) return null;

  async function submit() {
    if (!title.trim()) { Alert.alert('Give the to-do a name.'); return; }
    setBusy(true);
    const { error } = await supabase.from('todos').insert({
      arrangement_id: arr.id, title: title.trim(), due: due || null,
      child_id: childId || null, assigned_to: assignee || null, created_by: me.id,
    });
    setBusy(false);
    if (error) { Alert.alert("Couldn't save to-do", error.message); return; }
    refresh();
    router.back();
  }

  return (
    <Sheet title="New to-do" submit={{ title: busy ? 'Saving…' : 'Save', busy, disabled: !title.trim(), onPress: submit }}>
      <ArrChips arrangements={mine} value={arrId}
        onChange={id => { setArrId(id); setChildId(''); setAssignee(''); }} />
      <View style={[ui.card, { gap: 8 }]}>
        <Text style={s.label}>What needs doing?</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="e.g. Turn in field-trip form"
          placeholderTextColor={C.placeholder} autoFocus multiline />
        <Text style={[s.label, s.gap]}>Due date (optional)</Text>
        <DateField value={due} onChange={setDue} optional />
        {arr.children.length > 0 && <>
          <Text style={[s.label, s.gap]}>Child (optional)</Text>
          <ChoiceChips value={childId} onChange={setChildId}
            options={arr.children.map(k => ({ id: k.id, label: k.name }))} />
        </>}
        {(arr.members || []).length > 0 && <>
          <Text style={[s.label, s.gap]}>Assign to (optional)</Text>
          <ChoiceChips value={assignee} onChange={setAssignee} noneLabel="No one"
            options={arr.members.map(m => ({
              id: m.user_id,
              label: `${m.profiles?.name || m.profiles?.email}${m.user_id === me.id ? ' (you)' : ''}`,
            }))} />
        </>}
      </View>
    </Sheet>
  );
}

const s = themed(() => ({
  label: { ...T.label, color: C.muted },
  gap: { marginTop: 8 },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, backgroundColor: C.card },
}));
