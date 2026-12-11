import { useEffect, useState } from 'react';
import { Alert, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Trash2 } from 'lucide-react-native';
import { PRESETS, PATTERN_LABELS } from '@shared/custody';
import { EMAIL_FROM_ADDRESS, NOTIF_CATEGORIES } from '@shared/notify';
import { sideName, mySide, childIdentity, kidName, identityOf, identityLabel, arrName } from '@shared/arrangements';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { registerForPush, signOut } from '@/lib/push';
import { APP_URL } from '@/lib/api';
import { ArrChips, Button, DateField, Pill, confirm } from '@/components/ui';
import {
  Choice, Field, IDENTITIES, Input, KIDCOLORS, SaveButton, Section, StructureHelp, UnitInput, f, sendInviteEmail,
} from '@/components/settings';
import { C } from '@/lib/theme';

const fail = (what, error) => Alert.alert(what, error.message);

export default function SettingsScreen() {
  const store = useStore();
  const { arrangements, households, me } = store;
  const [sel, setSel] = useState(null);
  if (!me) return null;

  const myHouse = households.find(h => (h.household_members || []).some(m => m.user_id === me.id));
  const arr = arrangements.find(a => a.id === sel) || arrangements[0];
  const child = childIdentity(arrangements, me.id);
  const side = arr && !child ? mySide(arr, me.id) : null;   // 'h' | 'c' | null (viewer)

  let sections;
  if (!arr) {
    sections = (
      <>
        <MyProfile store={store} />
        {myHouse && <NewArrangement myHouse={myHouse} store={store} />}
      </>
    );
  } else if (child) {
    sections = <MyProfile store={store} />;
  } else if (!side) {
    // Read-only viewer: their profile and how the kids know them.
    sections = (
      <>
        <ArrChips arrangements={arrangements} value={arr.id} onChange={setSel} />
        <MyProfile store={store} />
        <IdentityCard key={'i' + arr.id} arr={arr} me={me} store={store} />
      </>
    );
  } else {
    sections = (
      <>
        <ArrChips arrangements={arrangements} value={arr.id} onChange={setSel} />
        <MyProfile store={store} />
        <IdentityCard key={'i' + arr.id} arr={arr} me={me} store={store} />
        {side === 'h' && <General key={'g' + arr.id} arr={arr} store={store} />}
        {side === 'h' && <Children key={'k' + arr.id} arr={arr} store={store} />}
        {side === 'h' && <Schedule key={'s' + arr.id} arr={arr} store={store} />}
        <People key={'p' + arr.id} arr={arr} side={side} myHouse={myHouse} me={me} store={store} />
        <HomeTools myHouse={myHouse} side={side} store={store} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {sections}
        {!child && <NotificationSettings store={store} />}
        {!child && <PhoneNotifications />}
        <Button title="Sign out" tone="red" onPress={signOut} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Which categories reach this person by push and by email. Account-wide:
// the same settings show on the web and on every phone.
function NotificationSettings({ store }) {
  const prefs = store.notify;
  async function set(ch, key, on) {
    const next = { ...prefs, [ch]: key ? { ...prefs[ch], [key]: on } : on };
    const error = await store.setNotify(next);
    if (error) fail("Couldn't save", error);
  }
  const sw = { trackColor: { true: C.midNavy }, ios_backgroundColor: C.line };

  return (
    <Section title="Notifications">
      <View>
        <View style={s.nRow}>
          <View style={{ flex: 1 }} />
          <Text style={s.nHead}>Push</Text>
          <Text style={s.nHead}>Email</Text>
        </View>
        {NOTIF_CATEGORIES.map(c => {
          // Everything but messages emails through the digest
          const viaDigest = c.key !== 'messages';
          return (
            <View key={c.key} style={[s.nRow, s.nLine]}>
              <View style={{ flex: 1 }}>
                <Text style={s.nLabel}>{c.label}</Text>
                {c.hint && <Text style={f.hint}>{c.hint}</Text>}
              </View>
              <View style={s.nCell}>
                <Switch {...sw} accessibilityLabel={`${c.label} by push`}
                  value={prefs.push[c.key]} onValueChange={v => set('push', c.key, v)} />
              </View>
              <View style={s.nCell}>
                <Switch {...sw} accessibilityLabel={`${c.label} by email`}
                  disabled={viaDigest && !prefs.digest}
                  value={prefs.email[c.key] && (!viaDigest || prefs.digest)}
                  onValueChange={v => set('email', c.key, v)} />
              </View>
            </View>
          );
        })}
      </View>
      <Text style={f.hint}>Messages email right away; everything else comes in the morning digest.</Text>
      <View style={[s.nRow, s.nLine]}>
        <View style={{ flex: 1 }}>
          <Text style={s.nLabel}>Morning digest</Text>
          <Text style={f.hint}>Every morning: today&apos;s schedule plus your emailed updates since yesterday.</Text>
        </View>
        <Switch {...sw} accessibilityLabel="Morning digest" value={prefs.digest} onValueChange={v => set('digest', null, v)} />
      </View>
      <Text style={f.hint}>
        Add <Text selectable style={{ fontWeight: '700', color: C.ink }}>{EMAIL_FROM_ADDRESS}</Text> to your contacts
        so these emails don&apos;t land in spam. Press and hold the address to copy it.
      </Text>
    </Section>
  );
}

// Pushes are per phone, so this lives in Settings rather than on the web.
const PUSH_HINTS = {
  on: 'This phone gets the pushes turned on above.',
  off: 'Turn on notifications to get the pushes chosen above on this phone.',
  denied: 'Notifications are turned off for Family Phases in iPhone Settings.',
  unsupported: 'Pushes need the installed app; Expo Go can\'t receive them.',
  error: "Couldn't turn on notifications. Check your connection and try again.",
};
function PhoneNotifications() {
  const [status, setStatus] = useState(null);
  // Check again on return from the system Settings app
  useEffect(() => {
    const check = () => registerForPush().then(setStatus);
    check();
    const sub = AppState.addEventListener('change', st => st === 'active' && check());
    return () => sub.remove();
  }, []);
  if (!status) return null;

  const hint = status === 'denied' && Platform.OS === 'android'
    ? 'Notifications are turned off for Family Phases in Android settings.' : PUSH_HINTS[status];
  return (
    <Section title="Notifications on this phone" right={status === 'on' ? <Pill side="accepted">On</Pill> : null}>
      <Text style={f.hint}>{hint}</Text>
      {(status === 'off' || status === 'error') && (
        <Button small title="Turn on" onPress={() => registerForPush({ ask: true }).then(setStatus)} />
      )}
      {status === 'denied' && <Button small tone="subtle" title="Open Settings" onPress={() => Linking.openSettings()} />}
    </Section>
  );
}

function MyProfile({ store }) {
  const [name, setName] = useState(store.me?.name || '');
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== (store.me?.name || '');

  async function save() {
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ name: name.trim() }).eq('id', store.me.id);
    if (error) fail("Couldn't save", error);
    await store.refresh();
    setBusy(false);
  }

  return (
    <Section title="My profile">
      <Field label="Your display name"
        hint={`Shown on comments, to-dos, and anywhere your name appears. Signed in as ${store.me?.email}.`}>
        <Input value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" />
      </Field>
      <SaveButton busy={busy} dirty={dirty} disabled={!name.trim()} onPress={save} />
    </Section>
  );
}

// Who am I to these kids, and what do I personally call this arrangement.
// Both are per-person: nobody else's labels move when these change.
function IdentityCard({ arr, me, store }) {
  const mine = identityOf(arr, me.id);
  const savedNick = (arr.arrangement_prefs || [])[0]?.nickname || '';
  const [identity, setIdentity] = useState(mine?.identity || 'other');
  const [label, setLabel] = useState(mine?.label || '');
  const [nickname, setNickname] = useState(savedNick);
  const [busy, setBusy] = useState(false);

  const dirty = identity !== (mine?.identity || 'other')
    || label.trim() !== (mine?.label || '')
    || nickname.trim() !== savedNick;

  async function save() {
    setBusy(true);
    const { error: e1 } = await supabase.from('member_identities').upsert({
      arrangement_id: arr.id, user_id: me.id, identity, label: label.trim() || null,
    });
    if (e1) fail("Couldn't save", e1);
    const { error: e2 } = await supabase.from('arrangement_prefs').upsert({
      arrangement_id: arr.id, user_id: me.id, nickname: nickname.trim() || null,
    });
    if (e2) fail("Couldn't save nickname", e2);
    await store.refresh();
    setBusy(false);
  }

  return (
    <Section title={`Me & ${arrName(arr)}`}>
      <Field label="The kids know me as">
        <Choice options={IDENTITIES} value={identity} onChange={setIdentity} />
      </Field>
      <Field label="Custom label (optional)">
        <Input value={label} onChangeText={setLabel} placeholder="e.g. Grandma Jo" />
      </Field>
      <Field label="My nickname for this arrangement (only you see it)">
        <Input value={nickname} onChangeText={setNickname} placeholder={`Shown as “${arrName(arr)}” by default`} />
      </Field>
      <SaveButton busy={busy} dirty={dirty} onPress={save} />
    </Section>
  );
}

function General({ arr, store }) {
  const cJoined = (arr.members || []).some(m => m.side === 'c');
  const [cLabel, setCLabel] = useState(arr.c_label || '');
  const [kidC, setKidC] = useState(arr.kid_c_label || '');
  const [split, setSplit] = useState(String(arr.split_pct));
  const [threshold, setThreshold] = useState(String(Number(arr.approval_threshold)));
  // Free text like the web ("6:00 PM"), not a 24h time
  const [time, setTime] = useState(arr.transfer_time || '');
  const [supAmount, setSupAmount] = useState(arr.support_amount ? String(Number(arr.support_amount)) : '');
  const [supFrom, setSupFrom] = useState(arr.support_from || '');
  const [supDays, setSupDays] = useState((arr.support_days || []).join(', '));
  const [busy, setBusy] = useState(false);

  const dirty = cLabel !== (arr.c_label || '')
    || kidC !== (arr.kid_c_label || '')
    || +split !== arr.split_pct
    || +threshold !== Number(arr.approval_threshold)
    || time !== (arr.transfer_time || '')
    || Number(supAmount || 0) !== Number(arr.support_amount || 0)
    || supFrom !== (arr.support_from || '')
    || supDays.split(/[\s,]+/).filter(Boolean).join(',') !== (arr.support_days || []).join(',');

  async function save() {
    const days = supDays.split(/[\s,]+/).filter(Boolean).map(Number);
    if (supAmount && (!supFrom || !days.length)) {
      Alert.alert('Support needs who pays and at least one day of the month.'); return;
    }
    if (days.some(d => !Number.isInteger(d) || d < 1 || d > 28)) {
      Alert.alert('Support days must be between 1 and 28 so every month has them.'); return;
    }
    setBusy(true);
    const { error } = await supabase.from('arrangements').update({
      c_label: cLabel.trim() || null,
      kid_c_label: kidC.trim() || null,
      split_pct: Math.min(100, Math.max(0, +split || 0)),
      approval_threshold: Math.max(0, +threshold || 0),
      transfer_time: time || null,
      support_amount: supAmount ? +supAmount : null,
      support_from: supAmount ? supFrom : null,
      support_days: supAmount ? days : [],
    }).eq('id', arr.id);
    if (error) fail("Couldn't save", error);
    else {
      // snap fields to canonical form so the dirty check settles
      setSupDays(supAmount ? days.join(', ') : '');
      setSupAmount(supAmount ? String(+supAmount) : '');
      if (!supAmount) setSupFrom('');
    }
    await store.refresh();
    setBusy(false);
  }

  return (
    <Section title="Arrangement" right={<StructureHelp />}>
      {!cJoined && (
        <>
          <Field label="Co-parent’s name (until they join)">
            <Input value={cLabel} onChangeText={setCLabel} placeholder="Their name" />
          </Field>
          <Field label="Kids see them as (until they join)">
            <Input value={kidC} onChangeText={setKidC} placeholder="e.g. Mom" />
          </Field>
        </>
      )}
      <View style={f.row}>
        <View style={{ flex: 1 }}><Field label="My share">
          <UnitInput unit="%" value={split} onChangeText={setSplit} />
        </Field></View>
        <View style={{ flex: 1 }}><Field label="Approval needed above">
          <UnitInput unit="USD" value={threshold} onChangeText={setThreshold} />
        </Field></View>
      </View>
      <Field label="Usual transfer time">
        <Input value={time} onChangeText={setTime} placeholder="e.g. 6:00 PM" />
      </Field>
      <View style={[f.divider, { gap: 12 }]}>
        <Field label="Support & maintenance (optional)"
          hint="A standing amount owed on set days each month. It lands in the expense ledger automatically, adds to the payer’s balance, and is settled with “Record payment”." />
        <Field label="Amount per due day">
          <UnitInput unit="USD" decimal value={supAmount} onChangeText={setSupAmount} placeholder="0.00" />
        </Field>
        <Field label="Who pays">
          <Choice value={supFrom} onChange={setSupFrom} options={[
            ['', 'Not set'],
            ['h', `${sideName(arr, 'h')} pays ${sideName(arr, 'c')}`],
            ['c', `${sideName(arr, 'c')} pays ${sideName(arr, 'h')}`],
          ]} />
        </Field>
        <Field label="Days of the month (1–28)">
          <Input value={supDays} onChangeText={setSupDays} placeholder="e.g. 1, 15" keyboardType="numbers-and-punctuation" />
        </Field>
      </View>
      <SaveButton busy={busy} dirty={dirty} onPress={save} />
    </Section>
  );
}

function Children({ arr, store }) {
  const [newName, setNewName] = useState('');
  const [inviteKid, setInviteKid] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');

  async function sendChildInvite(k) {
    const email = inviteEmail.trim();
    if (!email) return;
    const { error } = await supabase.from('invites').insert({
      email, role: 'child', child_id: k.id, invited_by: store.me.id,
    });
    if (error) { fail('Invite failed', error); return; }
    const emailed = await sendInviteEmail(email, 'child');
    Alert.alert('Invite sent', emailed
      ? `Invitation emailed. When ${k.name} signs in with that address, they get read-only access.`
      : `When ${k.name} signs in with that email, they get read-only access.`);
    setInviteKid(null); setInviteEmail('');
    store.refresh();
  }

  async function add() {
    if (!newName.trim()) return;
    const { error } = await supabase.from('children').insert({
      arrangement_id: arr.id, name: newName.trim(),
      color: KIDCOLORS[arr.children.length % KIDCOLORS.length],
    });
    if (error) { fail("Couldn't add", error); return; }
    setNewName('');
    store.refresh();
  }
  async function update(k, patch) {
    const { error } = await supabase.from('children').update(patch).eq('id', k.id);
    if (error) fail("Couldn't save", error);
    store.refresh();
  }
  async function remove(k) {
    if (!(await confirm(`Remove ${k.name}?`, 'Their expense and schedule history stays but loses the name link.', 'Remove'))) return;
    const { error } = await supabase.from('children').delete().eq('id', k.id);
    if (error) fail("Couldn't remove", error);
    store.refresh();
  }

  return (
    <Section title="Children">
      {arr.children.map(k => (
        <View key={k.id} style={s.kid}>
          <View style={s.kidRow}>
            <Input style={{ flex: 1 }} defaultValue={k.name}
              onEndEditing={e => { const v = e.nativeEvent.text.trim(); if (v && v !== k.name) update(k, { name: v }); }} />
            {k.user_id
              ? <Pill side="accepted">login ✓</Pill>
              : <Button small tone="subtle" title="Invite"
                  onPress={() => { setInviteKid(inviteKid === k.id ? null : k.id); setInviteEmail(''); }} />}
            <Pressable onPress={() => remove(k)} hitSlop={8} accessibilityLabel={`Remove ${k.name}`}>
              <Trash2 size={18} color={C.red} />
            </Pressable>
          </View>
          <View style={s.swatches}>
            {[...new Set([...KIDCOLORS, k.color].filter(Boolean))].map(c => (
              <Pressable key={c} onPress={() => c !== k.color && update(k, { color: c })}
                accessibilityLabel={COLOR_NAMES[c] || 'Custom color'} accessibilityState={{ selected: c === k.color }}
                style={[s.swatch, { backgroundColor: c }, c === k.color && s.swatchOn]} />
            ))}
          </View>
          {inviteKid === k.id && (
            <View style={s.kidRow}>
              <Input style={{ flex: 1 }} placeholder={`${k.name}'s email`} value={inviteEmail} onChangeText={setInviteEmail}
                keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoFocus
                onSubmitEditing={() => sendChildInvite(k)} />
              <Button small title="Send" onPress={() => sendChildInvite(k)} />
            </View>
          )}
        </View>
      ))}
      <View style={s.kidRow}>
        <Input style={{ flex: 1 }} placeholder="Add a child…" value={newName} onChangeText={setNewName}
          autoCapitalize="words" onSubmitEditing={add} />
        <Button small tone="subtle" title="Add" onPress={add} />
      </View>
    </Section>
  );
}

function Schedule({ arr, store }) {
  const sch = arr.schedule || {};
  const savedCycle = sch.cycle?.length === 14 ? sch.cycle : PRESETS.weeks;
  const [type, setType] = useState(sch.type || 'weeks');
  const [anchor, setAnchor] = useState(sch.anchor_date || '');
  const [cycle, setCycle] = useState(savedCycle);
  const [busy, setBusy] = useState(false);

  const dirty = type !== (sch.type || 'weeks')
    || anchor !== (sch.anchor_date || '')
    || (type === 'custom' && JSON.stringify(cycle) !== JSON.stringify(savedCycle));

  async function save() {
    setBusy(true);
    const { error } = await supabase.from('schedules').upsert({
      arrangement_id: arr.id, type, anchor_date: anchor || null,
      cycle: type === 'custom' ? cycle : [],
    });
    if (error) fail("Couldn't save schedule", error);
    await store.refresh();
    setBusy(false);
  }

  return (
    <Section title="Custody schedule">
      <Field label="Pattern">
        <Choice options={Object.entries(PATTERN_LABELS)} value={type} onChange={setType} />
      </Field>
      <Field label={`Cycle start date (day 1 = first day of a stretch with ${sideName(arr, 'h')})`}>
        <DateField value={anchor} onChange={setAnchor} optional addLabel="Set start date" />
      </Field>
      {type === 'custom' && (
        <Field label="Tap days to toggle who has the kids">
          <View style={s.cycle}>
            {cycle.map((w, i) => (
              <Pressable key={i} accessibilityRole="button"
                accessibilityLabel={`Day ${i + 1}: ${sideName(arr, w)}`}
                onPress={() => setCycle(c => c.map((x, j) => (j === i ? (x === 'h' ? 'c' : 'h') : x)))}
                style={[s.cycleDay, { backgroundColor: w === 'h' ? C.meSoft : C.cpSoft }]}>
                <Text style={s.cycleNum}>D{i + 1}</Text>
                <Text style={s.cycleWho} numberOfLines={1}>{sideName(arr, w)}</Text>
              </Pressable>
            ))}
          </View>
        </Field>
      )}
      <SaveButton busy={busy} dirty={dirty} onPress={save} />
    </Section>
  );
}

function People({ arr, side, myHouse, me, store }) {
  const [emails, setEmails] = useState({ coparent: '', partner: '', viewer: '' });
  const setEmail = kind => v => setEmails(e => ({ ...e, [kind]: v }));

  const cJoined = (arr.members || []).some(m => m.side === 'c');
  const personLine = m => {
    const nm = m.profiles?.name || m.profiles?.email;
    const ident = identityLabel(identityOf(arr, m.user_id));
    return ident ? `${nm} (${ident})` : nm;
  };
  const sideMembers = sd => (arr.members || []).filter(m => m.side === sd);

  async function invite(kind) {
    const email = emails[kind].trim();
    if (!email) return;
    const row = {
      coparent: { email, arrangement_id: arr.id, role: 'coparent', invited_by: me.id },
      partner: { email, household_id: myHouse?.id, role: 'household', invited_by: me.id },
      viewer: { email, arrangement_id: arr.id, role: 'viewer', invited_by: me.id },
    }[kind];
    const { error } = await supabase.from('invites').insert(row);
    if (error) { fail('Invite failed', error); return; }
    const emailed = await sendInviteEmail(email, kind);
    Alert.alert('Invite sent', emailed
      ? `Invitation emailed to ${email}. They sign in with that address and connect automatically.`
      : `Invite saved for ${email}. Send them the app link; they sign in with that address and connect automatically.`);
    setEmails({ coparent: '', partner: '', viewer: '' });
    store.refresh();
  }

  async function removeViewer(v) {
    const nm = v.profiles?.name || v.profiles?.email;
    if (!(await confirm(`Remove ${nm}?`, 'They lose read-only access to this arrangement.', 'Remove'))) return;
    const { error } = await supabase.from('arrangement_viewers')
      .delete().eq('arrangement_id', arr.id).eq('user_id', v.user_id);
    if (error) fail("Couldn't remove", error);
    store.refresh();
  }

  async function disconnectCoparent() {
    if (!(await confirm(`Disconnect ${sideName(arr, 'c')}'s home?`,
      `Everyone on their side loses access to ${arrName(arr)} immediately. The schedule, expenses, and history all stay, and you can re-invite a co-parent anytime.`,
      'Disconnect'))) return;
    const { error } = await supabase.from('arrangements').update({ c_household_id: null }).eq('id', arr.id);
    if (error) { fail("Couldn't disconnect", error); return; }
    Alert.alert('Co-parent disconnected.');
    store.refresh();
  }

  async function revokeInvite(inv) {
    if (!(await confirm(`Revoke the invite for ${inv.email}?`, 'Their sign-in will no longer connect to anything.', 'Revoke'))) return;
    const { error } = await supabase.from('invites').delete().eq('id', inv.id);
    if (error) fail("Couldn't revoke", error);
    store.refresh();
  }

  // Pending invites relevant to this arrangement: into it, into my home,
  // or for one of its children.
  const kidIds = (arr.children || []).map(k => k.id);
  const pending = (store.invites || []).filter(i =>
    i.arrangement_id === arr.id
    || (i.household_id && i.household_id === myHouse?.id)
    || (i.child_id && kidIds.includes(i.child_id)));
  const inviteDesc = i =>
    i.role === 'child' ? `child login (${kidName(arr, i.child_id)})`
    : i.role === 'household' ? 'partner in your home'
    : i.role === 'viewer' ? 'read-only viewer'
    : 'co-parent';

  const inviteField = (kind, label, placeholder) => (
    <Field label={label}>
      <View style={s.kidRow}>
        <Input style={{ flex: 1 }} value={emails[kind]} onChangeText={setEmail(kind)} placeholder={placeholder}
          keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
          onSubmitEditing={() => invite(kind)} />
        <Button small tone="subtle" title="Invite" onPress={() => invite(kind)} />
      </View>
    </Field>
  );

  return (
    <Section title="People & invites">
      <Text style={f.body}>
        <Text style={f.bold}>{sideName(arr, 'h')}&apos;s home: </Text>
        {sideMembers('h').map(personLine).join(', ') || '—'}
      </Text>
      <View style={s.lineRow}>
        <Text style={[f.body, { flex: 1 }]}>
          <Text style={f.bold}>{cJoined ? `${sideName(arr, 'c')}'s home: ` : 'Co-parent: '}</Text>
          {sideMembers('c').map(personLine).join(', ') || <Text style={f.muted}>not joined yet</Text>}
        </Text>
        {cJoined && side === 'h' && <Button small tone="red" title="Disconnect" onPress={disconnectCoparent} />}
      </View>
      {(arr.arrangement_viewers || []).length > 0 && (
        <View style={{ gap: 6 }}>
          <Text style={f.label}>Read-only</Text>
          {arr.arrangement_viewers.map(v => (
            <View key={v.user_id} style={s.lineRow}>
              <Text style={[f.body, { flex: 1 }]}>{v.profiles?.name || v.profiles?.email}</Text>
              <Pressable onPress={() => removeViewer(v)} hitSlop={8}
                accessibilityLabel={`Remove ${v.profiles?.name || v.profiles?.email}`}>
                <Trash2 size={17} color={C.red} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      {side === 'h' && !cJoined && inviteField('coparent', `Invite co-parent (${sideName(arr, 'c')}) by email`, 'coparent@example.com')}
      {myHouse && inviteField('partner', 'Invite a partner into your home (they manage everything with you)', 'partner@example.com')}
      {inviteField('viewer', 'Invite a read-only viewer (sees everything, changes nothing)', 'viewer@example.com')}
      {pending.length > 0 && (
        <View style={{ gap: 6 }}>
          <Text style={f.label}>Pending invites</Text>
          {pending.map(i => (
            <View key={i.id} style={s.lineRow}>
              <Text style={[f.body, { flex: 1 }]}>{i.email} <Text style={f.muted}>· {inviteDesc(i)}</Text></Text>
              <Pressable onPress={() => revokeInvite(i)} hitSlop={8} accessibilityLabel={`Revoke invite for ${i.email}`}>
                <Trash2 size={17} color={C.red} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}

function HomeTools({ myHouse, side, store }) {
  const icalBase = store.me ? `${APP_URL}/api/ical/${store.me.ical_token}` : '';
  const feeds = store.arrangements.length > 1
    ? [{ label: 'Everything (all arrangements)', url: icalBase },
       ...store.arrangements.map(a => ({ label: arrName(a), url: `${icalBase}?arrangement=${a.id}` }))]
    : [{ label: 'Custody calendar', url: icalBase }];

  return (
    <>
      <Section title="Calendar feeds (iCal)">
        <Text style={f.hint}>
          Subscribe in Google or Apple Calendar to see custody days everywhere. Treat the links as private.
        </Text>
        {feeds.map(fd => (
          <View key={fd.label} style={s.lineRow}>
            <Text style={[f.body, { flex: 1 }]}>{fd.label}</Text>
            <Button small tone="subtle" title="Share link" onPress={() => Share.share({ message: fd.url })} />
          </View>
        ))}
      </Section>
      {myHouse && side === 'h' && <NewArrangement myHouse={myHouse} store={store} />}
    </>
  );
}

function NewArrangement({ myHouse, store }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [split, setSplit] = useState('50');

  async function create() {
    if (!name.trim()) return;
    // Client-generated id: asking for the row back (RETURNING) trips the read
    // policy, which can't see a row mid-insert. Same pattern as initial setup.
    const arrId = randomUUID();
    const { error } = await supabase.from('arrangements').insert({
      id: arrId, h_household_id: myHouse.id, name: name.trim(),
      split_pct: Math.min(100, Math.max(0, +split || 0)), approval_threshold: 500,
    });
    if (error) { fail("Couldn't create arrangement", error); return; }
    await supabase.from('schedules').insert({ arrangement_id: arrId, type: 'weeks' });
    Alert.alert(`Arrangement “${name.trim()}” created`);
    setOpen(false); setName('');
    store.refresh();
  }

  return (
    <Section title="Add another arrangement">
      <Text style={f.hint}>e.g. your partner&apos;s kids with their co-parent (their own schedule and split).</Text>
      {open ? (
        <>
          <Field label="Kids’ names">
            <Input value={name} onChangeText={setName} placeholder="e.g. Ava & Sam" autoCapitalize="words" autoFocus />
          </Field>
          <Field label="Your side’s share">
            <UnitInput unit="%" value={split} onChangeText={setSplit} />
          </Field>
          <View style={f.row}>
            <Button title="Cancel" tone="subtle" style={{ flex: 1 }} onPress={() => setOpen(false)} />
            <Button title="Create" style={{ flex: 1 }} disabled={!name.trim()} onPress={create} />
          </View>
        </>
      ) : (
        <Button tone="subtle" title="+ New arrangement" onPress={() => setOpen(true)} />
      )}
    </Section>
  );
}

// VoiceOver names for the preset kid colors (components/settings.js KIDCOLORS)
const COLOR_NAMES = {
  '#2563eb': 'Blue', '#16a34a': 'Green', '#9333ea': 'Purple',
  '#e11d48': 'Red', '#0891b2': 'Teal', '#ca8a04': 'Gold',
};

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  nRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nLine: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line },
  nHead: { width: 60, textAlign: 'center', fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  nCell: { width: 60, alignItems: 'center' },
  nLabel: { fontSize: 15, fontWeight: '600', color: C.ink },
  kid: { gap: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  kidRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatches: { flexDirection: 'row', gap: 10, paddingLeft: 2 },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  swatchOn: { borderWidth: 3, borderColor: '#fff', shadowColor: C.navy, shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cycle: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cycleDay: { width: '13%', minWidth: 40, borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  cycleNum: { fontSize: 11.5, fontWeight: '800', color: C.ink },
  cycleWho: { fontSize: 10.5, color: C.muted, maxWidth: '100%', paddingHorizontal: 2 },
});
