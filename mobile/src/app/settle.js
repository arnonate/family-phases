import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { DateField } from '@/components/ui';
import { Chip, catLabel } from '@/components/expenses';
import { Sheet } from '@/components/sheet';
import { C, ui, T, themed, useTheme } from '@/lib/theme';
import { todayStr, fmt, money, balance } from '@shared/custody';
import { sideName, mySide } from '@shared/arrangements';

// Record a payment between homes, optionally marking open expenses as paid
// (the record_payment RPC, same as the web Settle modal).
export default function Settle() {
  useTheme();
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => a.id === params.arr && mySide(a, me?.id));
  const bal = arr ? balance(arr, arr.expenses, arr.settlements) : 0;
  const open = arr ? arr.expenses.filter(e => e.status === 'approved' && !e.settlement_id) : [];

  const [date, setDate] = useState(todayStr());
  const [amount, setAmount] = useState(Math.abs(bal) > 0.005 ? Math.abs(bal).toFixed(2) : '');
  const [direction, setDirection] = useState(bal >= 0 ? 'h2c' : 'c2h');
  const [note, setNote] = useState('');
  // Default amount is the full balance, so default to covering everything open
  const [covers, setCovers] = useState(() => open.map(e => e.id));
  const [busy, setBusy] = useState(false);

  if (!arr) return <Text style={[s.muted, { padding: 16 }]}>You can only record payments for arrangements you’re a parent in.</Text>;
  const allOn = open.length > 0 && covers.length === open.length;
  const toggle = id => setCovers(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));

  async function submit() {
    const amt = parseFloat(amount);
    if (!(amt > 0)) { Alert.alert('Missing amount', 'Enter a positive amount.'); return; }
    setBusy(true);
    const { error } = await supabase.rpc('record_payment', {
      aid: arr.id, pdate: date, pamount: amt, pdirection: direction, pnote: note.trim() || null, expense_ids: covers,
    });
    setBusy(false);
    if (error) { Alert.alert("Couldn't record payment", error.message); return; }
    refresh();
    router.back();
  }

  const h = sideName(arr, 'h'), c = sideName(arr, 'c');
  return (
    <Sheet title="Record a payment" submit={{ title: busy ? 'Saving…' : 'Save', busy, onPress: submit }}>
      <Text style={s.muted}>
        Current balance: <Text style={s.b}>{money(Math.abs(bal))}</Text>{' '}
        {Math.abs(bal) < 0.005 ? '(settled)' : bal > 0 ? `— ${h} owes ${c}` : `— ${c} owes ${h}`}
      </Text>

      <View style={[ui.card, s.gap]}>
        <View style={s.fieldRow}>
          <Text style={s.label}>Date</Text>
          <DateField value={date} onChange={setDate} />
        </View>
        <View style={s.fieldRow}>
          <Text style={s.label}>Amount</Text>
          <View style={s.unit}>
            <Text style={s.unitText}>$</Text>
            <TextInput style={s.amountInput} value={amount} onChangeText={setAmount} placeholder="0.00"
              placeholderTextColor={C.placeholder} keyboardType="decimal-pad" accessibilityLabel="Amount" />
          </View>
        </View>
        <Text style={[s.label, s.mt]}>Direction</Text>
        <View style={s.row}>
          <Chip on={direction === 'h2c'} onPress={() => setDirection('h2c')} label={`${h} paid ${c}`} />
          <Chip on={direction === 'c2h'} onPress={() => setDirection('c2h')} label={`${c} paid ${h}`} />
        </View>
        <Text style={[s.label, s.mt]}>Note</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} placeholder="e.g. Venmo, July settle-up"
          placeholderTextColor={C.placeholder} />
      </View>

      {open.length > 0 && (
        <View style={ui.card}>
          <Text style={s.label}>Covers these expenses</Text>
          <CheckRow on={allOn} onPress={() => setCovers(allOn ? [] : open.map(e => e.id))}>
            <Text style={[s.coverDesc, s.b]}>Select all ({open.length})</Text>
          </CheckRow>
          {open.map(e => (
            <CheckRow key={e.id} on={covers.includes(e.id)} onPress={() => toggle(e.id)}>
              <Text style={s.coverDate}>{fmt(e.date, { month: 'short', day: 'numeric' })}</Text>
              <Text style={s.coverDesc} numberOfLines={1}>{e.description || catLabel(e.category)}</Text>
              <Text style={s.amount}>{money(Number(e.amount))}</Text>
            </CheckRow>
          ))}
          <Text style={[s.muted, s.mt]}>Covered expenses are marked paid and can&apos;t be deleted.</Text>
        </View>
      )}
    </Sheet>
  );
}

function CheckRow({ on, onPress, children }) {
  return (
    <Pressable onPress={onPress} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[s.box, on && s.boxOn]}>{on && <Check size={14} strokeWidth={3} color={C.white} />}</View>
      {children}
    </Pressable>
  );
}

const s = themed(() => ({
  gap: { gap: 10 },
  mt: { marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { ...T.label, color: C.muted },
  muted: { ...T.meta, color: C.muted },
  b: { fontWeight: '700', color: C.ink },
  amount: { ...T.title, color: C.ink },
  unit: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.card, paddingHorizontal: 12 },
  unitText: { ...T.h2, color: C.muted },
  amountInput: { ...T.h2, fontWeight: '600', color: C.ink, minWidth: 90, paddingVertical: 9, textAlign: 'right' },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, backgroundColor: C.card },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  boxOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  coverDate: { ...T.meta, color: C.muted, width: 52 },
  coverDesc: { ...T.body, color: C.ink, flex: 1 },
}));
