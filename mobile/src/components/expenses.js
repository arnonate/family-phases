import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Check, Lock, Paperclip, Trash2 } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { fmt, money, expenseSplit, todayStr } from '@shared/custody';
import { sideName, kidName } from '@shared/arrangements';

// Mobile counterparts of the web expenses page's pieces (app/(app)/expenses/page.js).

// Pill-friendly category label (the row already says what it is)
export const catLabel = c => (c === 'Support & Maintenance' ? 'Support' : c);

export const payLabel = (arr, p) => (p.direction === 'h2c'
  ? `${sideName(arr, 'h')} → ${sideName(arr, 'c')}`
  : `${sideName(arr, 'c')} → ${sideName(arr, 'h')}`);

// Toggle chip used for every single- and multi-select on these screens
export function Chip({ on, onPress, label, small }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={[s.chip, small && s.chipSmall, on && s.chipOn]}>
      <Text style={[s.chipText, small && s.chipTextSmall, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

function Tag({ bg, fg, children }) {
  return (
    <View style={[s.tag, { backgroundColor: bg }]}>
      <Text style={[s.tagText, { color: fg }]}>{children}</Text>
    </View>
  );
}

const STATUS = {
  approved: { bg: '#dcfce7', fg: '#166534' },
  pending: { bg: '#fef3c7', fg: '#92400e' },
  disputed: { bg: '#fee2e2', fg: '#991b1b' },
};

// A paid expense shows "paid" in place of "approved"
export function StatusTag({ e }) {
  if (e.settlement_id) {
    return (
      <View style={[s.tag, { backgroundColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
        <Check size={11} strokeWidth={3} color={C.muted} />
        <Text style={[s.tagText, { color: C.muted }]}>paid</Text>
      </View>
    );
  }
  const t = STATUS[e.status] || STATUS.approved;
  return <Tag bg={t.bg} fg={t.fg}>{e.status}</Tag>;
}

export async function viewReceipt(e) {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(e.receipt_path, 300);
  if (error) Alert.alert("Couldn't open receipt", error.message);
  else WebBrowser.openBrowserAsync(data.signedUrl);
}

export function ExpenseRow({ e, arr, me, side, onDelete }) {
  const shareWho = side === 'h' ? 'my' : `${sideName(arr, 'h')}'s`;
  const support = e.category === 'Support & Maintenance';
  return (
    <View style={[s.item, e.settlement_id && s.paid]}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={s.top}>
          <Text style={s.amount}>{money(Number(e.amount))}</Text>
          <Tag bg={C.meSofter} fg={C.slateBlue}>{catLabel(e.category)}</Tag>
          <StatusTag e={e} />
          <Text style={s.date}>{fmt(e.date, { month: 'short', day: 'numeric' })}</Text>
        </View>
        {(!!e.description || !!e.decision_note || !!e.receipt_path) && (
          <View style={s.descRow}>
            <Text style={s.desc}>
              {e.description}
              {!!e.decision_note && <Text style={s.muted}>{e.description ? ' · ' : ''}{e.status}: {e.decision_note}</Text>}
            </Text>
            {!!e.receipt_path && (
              <Pressable onPress={() => viewReceipt(e)} hitSlop={10} accessibilityLabel="View receipt">
                <Paperclip size={15} color={C.slateBlue} />
              </Pressable>
            )}
          </View>
        )}
        <Text style={s.meta}>
          {support ? 'owed to' : 'paid by'} {sideName(arr, e.paid_by)}
          {(e.child_ids || []).length > 0 && ` · ${e.child_ids.map(id => kidName(arr, id)).join(', ')}`}
          {' · '}{shareWho} share {money(Number(e.amount) * expenseSplit(arr, e))}
          {e.split_pct != null && ` (${e.split_pct}%)`}
        </Text>
      </View>
      <DeleteExpense e={e} arr={arr} me={me} onDelete={onDelete} />
    </View>
  );
}

// Paid expenses keep a visible lock explaining why they can't be deleted
function DeleteExpense({ e, arr, me, onDelete }) {
  if (e.created_by !== me.id || e.status === 'pending') return null;
  if (e.settlement_id) {
    const p = arr.settlements.find(x => x.id === e.settlement_id);
    const when = p ? ` on ${fmt(p.date, { month: 'short', day: 'numeric' })}` : '';
    return (
      <Pressable hitSlop={10} style={s.iconBtn} accessibilityLabel="Locked: covered by a payment"
        onPress={() => Alert.alert('Paid', `Covered by the payment${when}. Delete that payment to unlock this expense.`)}>
        <Lock size={16} color={C.muted} />
      </Pressable>
    );
  }
  return (
    <Pressable hitSlop={10} style={s.iconBtn} onPress={() => onDelete(e)} accessibilityLabel="Delete expense">
      <Trash2 size={16} color={C.red} />
    </Pressable>
  );
}

export function PaymentRow({ p, arr, me, covered, onDelete }) {
  const meta = [p.note, covered ? `covers ${covered} expense${covered === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
  return (
    <View style={s.item}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={s.top}>
          <Text style={s.amount}>{money(Number(p.amount))}</Text>
          <Tag bg={C.meSofter} fg={C.slateBlue}>{payLabel(arr, p)}</Tag>
          <Text style={s.date}>{fmt(p.date, { month: 'short', day: 'numeric' })}</Text>
        </View>
        {!!meta && <Text style={s.meta}>{meta}</Text>}
      </View>
      {p.created_by === me.id && (
        <Pressable hitSlop={10} style={s.iconBtn} onPress={() => onDelete(p)} accessibilityLabel="Delete payment">
          <Trash2 size={16} color={C.red} />
        </Pressable>
      )}
    </View>
  );
}

// Same columns and running balance as the web "Export ledger (CSV)".
export function ledgerCsv(arr) {
  const events = [
    ...arr.expenses.filter(e => e.status === 'approved').map(e => ({
      date: e.date, kind: 'Expense', category: e.category,
      description: e.description || '', children: (e.child_ids || []).map(id => kidName(arr, id)).join('; '),
      amount: Number(e.amount), paid_by: (e.category === 'Support & Maintenance' ? 'owed to ' : '') + sideName(arr, e.paid_by),
      share: Number(e.amount) * expenseSplit(arr, e),
      delta: e.paid_by === 'c'
        ? Number(e.amount) * expenseSplit(arr, e)
        : -Number(e.amount) * (1 - expenseSplit(arr, e)),
    })),
    ...arr.settlements.map(p => ({
      date: p.date, kind: 'Payment', category: '', description: p.note || '', children: '',
      amount: Number(p.amount), paid_by: payLabel(arr, p),
      delta: p.direction === 'h2c' ? -Number(p.amount) : Number(p.amount),
    })),
  ].sort((a, b) => (a.date < b.date ? -1 : 1));

  let run = 0;
  const q = v => '"' + String(v).replaceAll('"', '""') + '"';
  return [
    ['Date', 'Type', 'Category', 'Description', 'Children', 'Amount', 'Paid by',
      `${sideName(arr, 'h')} share`,
      `Running balance (+ = ${sideName(arr, 'h')} owes ${sideName(arr, 'c')})`].map(q).join(','),
    ...events.map(ev => {
      run += ev.delta;
      return [ev.date, ev.kind, ev.category, ev.description, ev.children,
        ev.amount.toFixed(2), ev.paid_by,
        ev.kind === 'Expense' ? ev.share.toFixed(2) : '',
        run.toFixed(2)].map(q).join(',');
    }),
  ].join('\n');
}

export const ledgerTitle = name => `family-phases-ledger-${name.replaceAll(' ', '-')}-${todayStr()}.csv`;

const s = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  chipSmall: { paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: C.midNavy, borderColor: C.midNavy },
  chipText: { fontSize: 14.5, fontWeight: '600', color: C.ink },
  chipTextSmall: { fontSize: 13.5 },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 12, fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  paid: { opacity: 0.65 },
  top: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  amount: { fontSize: 16, fontWeight: '800', color: C.ink },
  date: { fontSize: 13, color: C.muted, marginLeft: 'auto' },
  descRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  desc: { flexShrink: 1, fontSize: 14.5, color: C.ink },
  muted: { color: C.muted },
  meta: { fontSize: 13, color: C.muted, lineHeight: 18 },
  iconBtn: { padding: 6 },
});
