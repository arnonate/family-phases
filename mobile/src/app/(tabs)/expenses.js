import { useState } from 'react';
import { Alert, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Banknote } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, confirm } from '@/components/ui';
import { Chip, ExpenseRow, PaymentRow, ledgerCsv, ledgerTitle } from '@/components/expenses';
import { C, card } from '@/lib/theme';
import { todayStr, money, balance, expenseSplit } from '@shared/custody';
import { sideName, mySide, arrName } from '@shared/arrangements';

const PAGE = 10;

// Ask for an optional dispute reason (iOS has a text prompt; Android just confirms).
function askDispute() {
  const title = 'Dispute this expense?';
  const message = 'The other home will be notified. A short reason helps sort it out.';
  return new Promise(resolve => {
    if (Platform.OS === 'ios') {
      Alert.prompt(title, message, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Dispute', style: 'destructive', onPress: reason => resolve({ reason: reason?.trim() || null }) },
      ], 'plain-text', '', 'default');
    } else {
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Dispute', style: 'destructive', onPress: () => resolve({ reason: null }) },
      ]);
    }
  });
}

export default function Expenses() {
  const { loading, me, arrangements, refresh } = useStore();
  const [sel, setSel] = useState(null);
  const [monthFilter, setMonthFilter] = useState('all');
  const [expShown, setExpShown] = useState(PAGE);
  const [payShown, setPayShown] = useState(PAGE);
  // Reset paging from the controls (see the web page for why not an effect)
  const firstPages = () => { setExpShown(PAGE); setPayShown(PAGE); };

  if (!arrangements.length) {
    return (
      <SafeAreaView style={s.screen} edges={['top']}>
        <View style={s.content}>
          <Text style={s.h1}>Expenses</Text>
          <Text style={s.muted}>No arrangements yet.</Text>
        </View>
      </SafeAreaView>
    );
  }
  const arr = arrangements.find(a => a.id === sel) || arrangements[0];
  const side = mySide(arr, me.id);
  const bal = balance(arr, arr.expenses, arr.settlements);
  const nowM = todayStr().slice(0, 7);
  const months = [...new Set(arr.expenses.map(e => e.date.slice(0, 7)))].sort().reverse();
  const allRows = arr.expenses.filter(e => monthFilter === 'all' || e.date.startsWith(monthFilter));
  const rows = allRows.slice(0, expShown);
  const payRows = arr.settlements.slice(0, payShown);
  const mExp = arr.expenses.filter(e => e.date.startsWith(nowM) && e.status === 'approved' && e.category !== 'Support & Maintenance');
  const mTot = mExp.reduce((sum, e) => sum + Number(e.amount), 0);
  const pending = arr.expenses.filter(e => e.status === 'pending');
  const covered = p => arr.expenses.filter(e => e.settlement_id === p.id).length;
  const settled = Math.abs(bal) < 0.005;
  const monthName = m => new Date(m + '-15').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  async function decide(e, status) {
    let decision_note = null;
    if (status === 'disputed') {
      const r = await askDispute();
      if (!r) return;
      decision_note = r.reason;
    }
    const { error } = await supabase.from('expenses')
      .update({ status, decided_by: me.id, decision_note }).eq('id', e.id);
    if (error) Alert.alert("Couldn't update expense", error.message);
    refresh();
  }
  async function remove(e) {
    if (!(await confirm(`Delete this ${money(Number(e.amount))} expense?`, 'This can’t be undone.'))) return;
    const { error } = await supabase.from('expenses').delete().eq('id', e.id);
    if (error) Alert.alert("Couldn't delete", error.message);
    refresh();
  }
  async function removeSettle(p) {
    const n = covered(p);
    const unlock = n ? ` The ${n} expense${n === 1 ? '' : 's'} it covers will be unlocked.` : '';
    if (!(await confirm(`Delete this ${money(Number(p.amount))} payment?`, `The balance will change accordingly.${unlock}`))) return;
    const { error } = await supabase.from('settlements').delete().eq('id', p.id);
    if (error) Alert.alert("Couldn't delete", error.message);
    refresh();
  }
  // Same CSV as the web export, written to a temp file and handed to the share sheet
  async function exportLedger() {
    try {
      const file = new File(Paths.cache, ledgerTitle(arrName(arr)));
      file.create({ overwrite: true });
      await file.write(ledgerCsv(arr));
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Expense ledger' });
    } catch (e) {
      Alert.alert("Couldn't export the ledger", e.message);
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
    <ScrollView contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <Text style={s.h1}>Expenses</Text>
      <ArrChips arrangements={arrangements} value={arr.id}
        onChange={v => { setSel(v); setMonthFilter('all'); firstPages(); }} />

      {pending.length > 0 && (
        <View style={s.banner}>
          {pending.map(e => (
            <View key={e.id} style={{ gap: 8 }}>
              <View style={s.bannerRow}>
                <Banknote size={16} color={C.ink} style={{ marginTop: 2 }} />
                <Text style={s.bannerText}>
                  <Text style={{ fontWeight: '800' }}>{money(Number(e.amount))}</Text>
                  {' '}{e.category.toLowerCase()} — {e.description || 'no description'} (paid
                  by {sideName(arr, e.paid_by)}, over the {money(Number(arr.approval_threshold))} threshold
                  {e.split_pct != null && `, custom split ${e.split_pct}/${100 - e.split_pct}`})
                </Text>
              </View>
              {side && mySide(arr, e.created_by) !== side ? (
                <View style={s.row}>
                  <Button small tone="green" title="Approve" onPress={() => decide(e, 'approved')} />
                  <Button small tone="red" title="Dispute" onPress={() => decide(e, 'disputed')} />
                </View>
              ) : (
                <Text style={s.small}>Awaiting approval</Text>
              )}
            </View>
          ))}
        </View>
      )}

      <View style={card}>
        <Text style={s.h2}>Balance</Text>
        <Text style={[s.stat, !settled && { color: bal > 0 ? C.red : C.green }]}>{money(Math.abs(bal))}</Text>
        <Text style={s.small}>{settled ? 'All settled up'
          : bal > 0 ? `${sideName(arr, 'h')} owes ${sideName(arr, 'c')}`
          : `${sideName(arr, 'c')} owes ${sideName(arr, 'h')}`}</Text>
      </View>
      <View style={s.statRow}>
        <View style={[card, s.half]}>
          <Text style={s.h2}>This month</Text>
          <Text style={s.statSm}>{money(mTot)}</Text>
          <Text style={s.small}>{mExp.length} approved expense{mExp.length === 1 ? '' : 's'}</Text>
        </View>
        <View style={[card, s.half]}>
          <Text style={s.h2}>{side === 'h' ? 'My share' : `${sideName(arr, 'h')}'s share`}</Text>
          <Text style={s.statSm}>{money(mExp.reduce((sum, e) => sum + Number(e.amount) * expenseSplit(arr, e), 0))}</Text>
          <Text style={s.small}>{arr.split_pct}% default split</Text>
        </View>
      </View>

      <View style={card}>
        <View style={s.head}>
          <Text style={s.h2}>Expenses</Text>
          {side && <Button small title="+ Add" onPress={() => router.push({ pathname: '/new-expense', params: { arr: arr.id } })} />}
        </View>
        {months.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.months}>
            <Chip small on={monthFilter === 'all'} label="All months" onPress={() => { setMonthFilter('all'); firstPages(); }} />
            {months.map(m => (
              <Chip small key={m} on={monthFilter === m} label={monthName(m)} onPress={() => { setMonthFilter(m); firstPages(); }} />
            ))}
          </ScrollView>
        )}
        {allRows.length === 0 && <Text style={[s.muted, { marginTop: 8 }]}>No expenses{monthFilter !== 'all' ? ' this month' : ' yet'}.</Text>}
        {rows.map(e => <ExpenseRow key={e.id} e={e} arr={arr} me={me} side={side} onDelete={remove} />)}
        {allRows.length > rows.length && (
          <Button small tone="subtle" style={s.more} title={`Show more (${allRows.length - rows.length})`}
            onPress={() => setExpShown(n => n + PAGE)} />
        )}
        {arr.expenses.length > 0 && (
          <Button small tone="subtle" style={s.more} title="Export ledger (CSV)" onPress={exportLedger} />
        )}
      </View>

      <View style={card}>
        <View style={s.head}>
          <Text style={s.h2}>Payments</Text>
          {side && <Button small title="+ Record" onPress={() => router.push({ pathname: '/settle', params: { arr: arr.id } })} />}
        </View>
        {arr.settlements.length === 0 && <Text style={[s.muted, { marginTop: 8 }]}>No payments recorded yet.</Text>}
        {payRows.map(p => <PaymentRow key={p.id} p={p} arr={arr} me={me} covered={covered(p)} onDelete={removeSettle} />)}
        {arr.settlements.length > payRows.length && (
          <Button small tone="subtle" style={s.more} title={`Show more (${arr.settlements.length - payRows.length})`}
            onPress={() => setPayShown(n => n + PAGE)} />
        )}
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  h1: { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.4, marginTop: 4 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  h2: { fontSize: 13, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  stat: { fontSize: 30, fontWeight: '800', color: C.ink, marginTop: 4 },
  statSm: { fontSize: 22, fontWeight: '800', color: C.ink, marginTop: 4 },
  statRow: { flexDirection: 'row', gap: 14 },
  half: { flex: 1 },
  small: { fontSize: 13, color: C.muted, marginTop: 2 },
  muted: { fontSize: 14, color: C.muted },
  months: { gap: 6, paddingVertical: 4, marginBottom: 4 },
  more: { marginTop: 10 },
  banner: { backgroundColor: '#fef3c7', borderRadius: 14, padding: 14, gap: 14 },
  bannerRow: { flexDirection: 'row', gap: 8 },
  bannerText: { flex: 1, fontSize: 14.5, color: C.ink, lineHeight: 20 },
});
