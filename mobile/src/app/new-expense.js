import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Camera, FileText, Image as ImageIcon, X } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Button, DateField } from '@/components/ui';
import { Chip } from '@/components/expenses';
import { C, card, readable } from '@/lib/theme';
import { todayStr, money, CATS } from '@shared/custody';
import { sideName, mySide, bothSidesJoined } from '@shared/arrangements';

// Add an expense. Same rules as the web AddExpense modal: split overrides,
// and approval when the other home has joined, it's over the threshold,
// and they'd owe something.
export default function NewExpense() {
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => a.id === params.arr && mySide(a, me?.id));

  const [date, setDate] = useState(todayStr());
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(CATS[0]);
  const [paidBy, setPaidBy] = useState((arr && mySide(arr, me.id)) || 'h');
  const [kids, setKids] = useState([]);
  const [desc, setDesc] = useState('');
  const [file, setFile] = useState(null);   // { uri, name, mimeType }
  const [busy, setBusy] = useState(false);
  const [splitChoice, setSplitChoice] = useState('default');
  const [customPct, setCustomPct] = useState(arr ? String(arr.split_pct) : '50');

  if (!arr) return <Text style={[s.muted, { padding: 16 }]}>You can only add expenses to arrangements you’re a parent in.</Text>;

  const amt = parseFloat(amount);
  // Resolve the choice to an h-side share; null = arrangement default.
  const splitOverride =
    splitChoice === 'default' ? null
    : splitChoice === 'even' ? 50
    : splitChoice === 'payback' ? (paidBy === 'h' ? 0 : 100)     // payer fully reimbursed
    : splitChoice === 'no-reimburse' ? (paidBy === 'h' ? 100 : 0) // payer covers it all
    : Math.min(100, Math.max(0, +customPct || 0));
  const hPct = splitOverride ?? arr.split_pct;
  const otherOwes = !(amt > 0) ? null
    : paidBy === 'h' ? amt * (100 - hPct) / 100 : amt * hPct / 100;
  // Approval protects whoever ends up owing; an expense the payer fully
  // covers burdens nobody, so it never needs sign-off.
  const needsApproval = bothSidesJoined(arr) && amt > Number(arr.approval_threshold) && otherOwes > 0;
  const toggleKid = id => setKids(k => (k.includes(id) ? k.filter(x => x !== id) : [...k, id]));

  async function pickPhoto(camera) {
    const perm = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(camera ? 'Camera access is off' : 'Photo access is off', 'Turn it on for Family Phases in Settings to attach a receipt.');
      return;
    }
    const opts = { mediaTypes: ['images'], quality: 0.7 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    const mimeType = a.mimeType || 'image/jpeg';
    setFile({ uri: a.uri, mimeType, name: a.fileName || `receipt-${Date.now()}.${mimeType.split('/')[1] || 'jpg'}` });
  }
  async function pickDocument() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream' });
  }

  async function submit() {
    if (!date || !(amt > 0)) { Alert.alert('Missing details', 'Enter a date and a positive amount.'); return; }
    setBusy(true);
    let receipt_path = null;
    if (file) {
      // Same bucket and path scheme as the web upload
      const path = `${arr.id}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`;
      try {
        const bytes = await fetch(file.uri).then(r => r.arrayBuffer());
        const { error } = await supabase.storage.from('receipts').upload(path, bytes, { contentType: file.mimeType });
        if (error) throw error;
      } catch (e) {
        setBusy(false);
        Alert.alert('Receipt upload failed', e.message || String(e));
        return;
      }
      receipt_path = path;
    }
    const { error } = await supabase.from('expenses').insert({
      arrangement_id: arr.id, date, amount: amt, category,
      description: desc.trim() || null, child_ids: kids, paid_by: paidBy,
      receipt_path, status: needsApproval ? 'pending' : 'approved', created_by: me.id,
      split_pct: splitOverride,
    });
    setBusy(false);
    if (error) { Alert.alert("Couldn't save expense", error.message); return; }
    refresh();
    router.back();
  }

  const payer = sideName(arr, paidBy);
  return (
    <ScrollView contentContainerStyle={[s.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <View style={[card, s.gap]}>
        <View style={s.fieldRow}>
          <Text style={s.label}>Date</Text>
          <DateField value={date} onChange={setDate} />
        </View>
        <View style={s.fieldRow}>
          <Text style={s.label}>Amount</Text>
          <View style={s.unit}>
            <Text style={s.unitText}>$</Text>
            <TextInput style={s.amountInput} value={amount} onChangeText={setAmount} placeholder="0.00"
              placeholderTextColor="#9aa3b2" keyboardType="decimal-pad" accessibilityLabel="Amount" />
          </View>
        </View>
      </View>

      <View style={[card, s.gap]}>
        <Text style={s.label}>Category</Text>
        <View style={s.row}>{CATS.map(c => <Chip key={c} on={category === c} onPress={() => setCategory(c)} label={c} />)}</View>
        <Text style={[s.label, s.mt]}>Paid by</Text>
        <View style={s.row}>
          {['h', 'c'].map(sd => <Chip key={sd} on={paidBy === sd} onPress={() => setPaidBy(sd)} label={sideName(arr, sd)} />)}
        </View>
        {arr.children.length > 0 && <>
          <Text style={[s.label, s.mt]}>Child(ren)</Text>
          <View style={s.row}>
            {arr.children.map(k => <Chip key={k.id} on={kids.includes(k.id)} onPress={() => toggleKid(k.id)} label={k.name} />)}
          </View>
        </>}
      </View>

      <View style={[card, s.gap]}>
        <Text style={s.label}>Description</Text>
        <TextInput style={s.input} value={desc} onChangeText={setDesc} placeholder="e.g. Soccer registration, copay…"
          placeholderTextColor="#9aa3b2" />
        <Text style={[s.label, s.mt]}>Receipt (optional)</Text>
        {file ? (
          <View style={s.fileRow}>
            <FileText size={18} color={C.slateBlue} />
            <Text style={s.fileName} numberOfLines={1}>{file.name}</Text>
            <Pressable onPress={() => setFile(null)} hitSlop={10} accessibilityLabel="Remove receipt">
              <X size={18} color={C.muted} />
            </Pressable>
          </View>
        ) : (
          <View style={s.row}>
            <PickBtn Icon={Camera} label="Camera" onPress={() => pickPhoto(true)} />
            <PickBtn Icon={ImageIcon} label="Photos" onPress={() => pickPhoto(false)} />
            <PickBtn Icon={FileText} label="Files" onPress={pickDocument} />
          </View>
        )}
      </View>

      <View style={[card, s.gap]}>
        <Text style={s.label}>Split</Text>
        <View style={s.row}>
          <Chip on={splitChoice === 'default'} onPress={() => setSplitChoice('default')} label={`Default (${arr.split_pct}/${100 - arr.split_pct})`} />
          <Chip on={splitChoice === 'even'} onPress={() => setSplitChoice('even')} label="50/50" />
          <Chip on={splitChoice === 'payback'} onPress={() => setSplitChoice('payback')} label={`Fully paid back to ${payer}`} />
          <Chip on={splitChoice === 'no-reimburse'} onPress={() => setSplitChoice('no-reimburse')} label={`${payer} covers it all`} />
          <Chip on={splitChoice === 'custom'} onPress={() => setSplitChoice('custom')} label="Custom…" />
        </View>
        {splitChoice === 'custom' && (
          <View style={[s.fieldRow, s.mt]}>
            <Text style={s.label}>{sideName(arr, 'h')}&apos;s share</Text>
            <View style={s.unit}>
              <TextInput style={s.amountInput} value={customPct} onChangeText={setCustomPct} keyboardType="number-pad"
                accessibilityLabel={`${sideName(arr, 'h')}'s share in percent`} />
              <Text style={s.unitText}>%</Text>
            </View>
          </View>
        )}
        <Text style={[s.muted, s.mt]}>
          {sideName(arr, 'h')} covers <Text style={s.b}>{hPct}%</Text>, {sideName(arr, 'c')} covers {100 - hPct}%.
          {otherOwes > 0 && <> {sideName(arr, paidBy === 'h' ? 'c' : 'h')} owes <Text style={s.b}>{money(otherOwes)}</Text> of this.</>}
          {otherOwes === 0 && <> <Text style={s.b}>This won&apos;t change the balance</Text>: {payer} covers it fully and nobody owes anything. To record money paid to the other home, use Record payment instead.</>}
          {needsApproval && <> This is over {money(Number(arr.approval_threshold))}, so it needs the other parent&apos;s approval before it counts toward the balance.</>}
        </Text>
      </View>

      <Button title={busy ? 'Saving…' : needsApproval ? 'Submit for approval' : 'Save'} disabled={busy} onPress={submit} />
    </ScrollView>
  );
}

function PickBtn({ Icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.pick, pressed && { opacity: 0.7 }]}>
      <Icon size={16} color={C.midNavy} />
      <Text style={s.pickText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  gap: { gap: 10 },
  mt: { marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted },
  muted: { fontSize: 13.5, color: C.muted, lineHeight: 19 },
  b: { fontWeight: '800', color: C.ink },
  unit: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 12 },
  unitText: { fontSize: 16, color: C.muted, fontWeight: '600' },
  amountInput: { minWidth: 90, paddingVertical: 9, fontSize: 17, color: C.ink, textAlign: 'right' },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 15.5, color: C.ink, backgroundColor: '#fff' },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, backgroundColor: C.meSofter },
  fileName: { flex: 1, fontSize: 14.5, color: C.ink },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: '#fff' },
  pickText: { fontSize: 14.5, fontWeight: '600', color: C.midNavy },
});
