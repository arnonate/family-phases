import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button } from '@/components/ui';
import { C, card } from '@/lib/theme';
import { todayStr, addDays, fmt } from '@shared/custody';
import { sideName, mySide, bothSidesJoined } from '@shared/arrangements';

// Propose a schedule change (a deviation). Same rules as the web form: it
// waits for the other home's approval once they've joined.
export default function Propose() {
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const mine = arrangements.filter(a => mySide(a, me?.id));
  const [arrId, setArrId] = useState((mine.find(a => a.id === params.arr) || mine[0])?.id);
  const [start, setStart] = useState(params.date || todayStr());
  const [end, setEnd] = useState(params.date || todayStr());
  const [who, setWho] = useState('h');
  const [kids, setKids] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const arr = mine.find(a => a.id === arrId);
  if (!arr) return <Text style={[s.muted, { padding: 16 }]}>You can only propose changes for arrangements you’re a parent in.</Text>;
  const needsApproval = bothSidesJoined(arr);
  const other = sideName(arr, mySide(arr, me.id) === 'h' ? 'c' : 'h');

  // Keep start ≤ end as either date moves
  const moveStart = n => { const d = addDays(start, n); setStart(d); if (d > end) setEnd(d); };
  const moveEnd = n => { const d = addDays(end, n); if (d >= start) setEnd(d); };
  const toggleKid = id => setKids(k => (k.includes(id) ? k.filter(x => x !== id) : [...k, id]));

  async function submit() {
    setBusy(true);
    const { error } = await supabase.from('deviations').insert({
      arrangement_id: arr.id, start_date: start, end_date: end, who,
      child_ids: kids, note: note.trim() || null,
      status: needsApproval ? 'proposed' : 'accepted', proposed_by: me.id,
    });
    setBusy(false);
    if (error) { Alert.alert("Couldn't save", error.message); return; }
    refresh();
    router.back();
  }

  return (
    <ScrollView contentContainerStyle={s.content} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <Text style={s.muted}>
        {needsApproval
          ? `${other} gets this for approval before it shows on the calendar.`
          : 'The other home hasn’t joined yet, so this takes effect right away.'}
      </Text>
      <ArrChips arrangements={mine} value={arrId} onChange={id => { setArrId(id); setKids([]); }} allLabel={null} />

      <View style={[card, { gap: 14 }]}>
        <DateStepper label="From" value={start} onMove={moveStart} />
        <DateStepper label="Through" value={end} onMove={moveEnd} canBack={end > start} />
      </View>

      <View style={[card, { gap: 10 }]}>
        <Text style={s.label}>Kids are with</Text>
        <View style={s.row}>
          {['h', 'c'].map(side => (
            <Toggle key={side} on={who === side} onPress={() => setWho(side)} label={sideName(arr, side)} />
          ))}
        </View>
        {arr.children.length > 1 && <>
          <Text style={[s.label, { marginTop: 6 }]}>Which kids? (none selected = all)</Text>
          <View style={s.row}>
            {arr.children.map(k => <Toggle key={k.id} on={kids.includes(k.id)} onPress={() => toggleKid(k.id)} label={k.name} />)}
          </View>
        </>}
      </View>

      <View style={[card, { gap: 8 }]}>
        <Text style={s.label}>Note</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} placeholder="e.g. Spring break swap"
          placeholderTextColor="#9aa3b2" multiline />
      </View>

      <Button title={busy ? 'Saving…' : needsApproval ? 'Send proposal' : 'Save'} disabled={busy} onPress={submit} />
    </ScrollView>
  );
}

function DateStepper({ label, value, onMove, canBack = true }) {
  return (
    <View style={s.stepRow}>
      <Text style={s.label}>{label}</Text>
      <View style={s.stepper}>
        <Pressable onPress={() => onMove(-1)} disabled={!canBack} hitSlop={8} accessibilityLabel={`${label} earlier`}
          style={[s.stepBtn, !canBack && { opacity: 0.3 }]}>
          <ChevronLeft size={20} color={C.ink} />
        </Pressable>
        <Text style={s.date}>{fmt(value)}</Text>
        <Pressable onPress={() => onMove(1)} hitSlop={8} accessibilityLabel={`${label} later`} style={s.stepBtn}>
          <ChevronRight size={20} color={C.ink} />
        </Pressable>
      </View>
    </View>
  );
}

function Toggle({ on, onPress, label }) {
  return (
    <Pressable onPress={onPress} style={[s.toggle, on && s.toggleOn]}>
      <Text style={[s.toggleText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted },
  muted: { fontSize: 14, color: C.muted, lineHeight: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: { padding: 6, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  date: { fontSize: 15.5, fontWeight: '700', color: C.ink, minWidth: 120, textAlign: 'center' },
  toggle: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  toggleOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  toggleText: { fontSize: 14.5, fontWeight: '600', color: C.ink },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 15.5, color: C.ink, minHeight: 70, backgroundColor: '#fff' },
});
