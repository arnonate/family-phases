import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { PRESETS, PATTERN_LABELS, addDays, fmt, pd } from '@shared/custody';
import { EMAIL_FROM_ADDRESS, NOTIF_CATEGORIES } from '@shared/notify';
import { sideName, identityOf, identityLabel, arrName } from '@shared/arrangements';
import { supabase } from '@/lib/supabase';
import { registerForPush, signOut } from '@/lib/push';
import { APP_URL } from '@/lib/api';
import { Button, DateField, Pill, confirm } from '@/components/ui';
import {
  Field, FieldRow, Group, HeaderSave, IDENTITIES, Input, KIDCOLORS, RowInput, Section,
  StructureHelp, TextRow, f, optionRows, sendInviteEmail,
} from '@/components/settings';
import { C, KID_COLORS, T, THEMES, setThemePref, sideFill, themed, useThemePref } from '@/lib/theme';
import { SwipeRow } from '@/components/SwipeRow';

const fail = (what, error) => Alert.alert(what, error.message);

// The pieces of Settings. Each is the body of one short screen
// (app/settings/[section].js), reached from the list in app/settings/index.js.

// Which categories reach this person by push and by email. Account-wide:
// the same settings show on the web and on every phone.
export function NotificationSettings({ store }) {
  const prefs = store.notify;
  async function set(ch, key, on) {
    const next = { ...prefs, [ch]: key ? { ...prefs[ch], [key]: on } : on };
    const error = await store.setNotify(next);
    if (error) fail("Couldn't save", error);
  }
  const sw = { trackColor: { true: C.midNavy }, ios_backgroundColor: C.line };

  return (
    <Section title="Push and email">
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
export function PhoneNotifications() {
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
    <Section title="This phone" right={status === 'on' ? <Pill side="accepted">On</Pill> : null}>
      <Text style={f.hint}>{hint}</Text>
      {(status === 'off' || status === 'error') && (
        <Button small title="Turn on" onPress={() => registerForPush({ ask: true }).then(setStatus)} />
      )}
      {status === 'denied' && <Button small tone="subtle" title="Open Settings" onPress={() => Linking.openSettings()} />}
    </Section>
  );
}

export function MyProfile({ store }) {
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
    <Group title="Display name"
      footer={`Shown on comments, to-dos and anywhere your name appears. Signed in as ${store.me?.email}.`}>
      <HeaderSave busy={busy} dirty={dirty} disabled={!name.trim()} onPress={save} />
      <TextRow value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words"
        accessibilityLabel="Display name" />
    </Group>
  );
}

// Deleting your account, which the App Store and Google Play require apps to
// offer. The server does the work (app/api/delete-account), then this phone
// signs out. What stays behind is spelled out first, since it's not obvious.
export function DeleteAccount() {
  const [busy, setBusy] = useState(false);

  async function remove() {
    const ok = await confirm('Delete your account?', "This can't be undone.", 'Delete account');
    if (!ok) return;
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`${APP_URL}/api/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session?.access_token}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || "Couldn't delete the account. Please try again.");
      await signOut();
    } catch (e) {
      setBusy(false);
      fail("Couldn't delete your account", e);
    }
  }

  return (
    <>
      <Section>
        <Text style={f.body}>
          Deleting your account removes your name, email, settings and sign-in. Any arrangement
          nobody else has joined is deleted too, with everything in it.
        </Text>
        <Text style={f.body}>
          In an arrangement the other home still uses, what you added stays with them, marked
          as from a former member: messages, expenses, payments, to-dos and files. That keeps
          their records complete.
        </Text>
      </Section>
      <Button title={busy ? 'Deleting…' : 'Delete account'} tone="red" disabled={busy} onPress={remove} />
    </>
  );
}

// Who am I to these kids, and what do I personally call this arrangement.
// Both are per-person: nobody else's labels move when these change.
export function IdentityCard({ arr, me, store }) {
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
    <>
      <HeaderSave busy={busy} dirty={dirty} onPress={save} />
      <Group title="The kids know me as">{optionRows(IDENTITIES, identity, setIdentity)}</Group>
      <Group footer="Replaces the name above, e.g. Grandma Jo.">
        <TextRow value={label} onChangeText={setLabel} placeholder="Custom label (optional)" accessibilityLabel="Custom label" />
      </Group>
      <Group title="My name for this arrangement" footer="Only you see it.">
        <TextRow value={nickname} onChangeText={setNickname} placeholder={arrName(arr)} accessibilityLabel="Nickname" />
      </Group>
    </>
  );
}

export function General({ arr, store }) {
  const cJoined = (arr.members || []).some(m => m.side === 'c');
  const [cLabel, setCLabel] = useState(arr.c_label || '');
  const [split, setSplit] = useState(String(arr.split_pct));
  const [threshold, setThreshold] = useState(String(Number(arr.approval_threshold)));
  // Free text like the web ("6:00 PM"), not a 24h time
  const [time, setTime] = useState(arr.transfer_time || '');
  const [supAmount, setSupAmount] = useState(arr.support_amount ? String(Number(arr.support_amount)) : '');
  const [supFrom, setSupFrom] = useState(arr.support_from || '');
  const [supDays, setSupDays] = useState((arr.support_days || []).join(', '));
  const [busy, setBusy] = useState(false);

  const dirty = cLabel !== (arr.c_label || '')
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
    <>
      <HeaderSave busy={busy} dirty={dirty} onPress={save} />
      <Group title="Expenses" right={<StructureHelp />}>
        {!cJoined && (
          <FieldRow label="Co-parent’s name">
            <RowInput accessibilityLabel="Co-parent’s name" value={cLabel} onChangeText={setCLabel} placeholder="Until they join" />
          </FieldRow>
        )}
        <FieldRow label="My share"><RowInput accessibilityLabel="My share" unit="%" number value={split} onChangeText={setSplit} /></FieldRow>
        <FieldRow label="Approval above"><RowInput accessibilityLabel="Approval above" unit="USD" number value={threshold} onChangeText={setThreshold} /></FieldRow>
        <FieldRow label="Transfer time"><RowInput accessibilityLabel="Transfer time" value={time} onChangeText={setTime} placeholder="6:00 PM" /></FieldRow>
      </Group>
      <Group title="Support & maintenance"
        footer="Optional. A standing amount owed on set days each month. It lands in the expenses automatically, adds to the payer’s balance, and is settled with Record payment.">
        <FieldRow label="Amount per due day">
          <RowInput accessibilityLabel="Amount per due day" unit="USD" number decimal value={supAmount} onChangeText={setSupAmount} placeholder="0.00" />
        </FieldRow>
        <FieldRow label="Days of the month">
          <RowInput accessibilityLabel="Days of the month" value={supDays} onChangeText={setSupDays} placeholder="1, 15" keyboardType="numbers-and-punctuation" />
        </FieldRow>
      </Group>
      {!!supAmount && (
        <Group title="Who pays">
          {optionRows([
            ['h', `${sideName(arr, 'h')} pays ${sideName(arr, 'c')}`],
            ['c', `${sideName(arr, 'c')} pays ${sideName(arr, 'h')}`],
          ], supFrom, setSupFrom)}
        </Group>
      )}
    </>
  );
}

export function Children({ arr, store }) {
  const [newName, setNewName] = useState('');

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
    <Section>
      {arr.children.map(k => (
        <View key={k.id} style={s.kid}>
          <View style={s.kidRow}>
            <Input style={{ flex: 1 }} defaultValue={k.name}
              onEndEditing={e => { const v = e.nativeEvent.text.trim(); if (v && v !== k.name) update(k, { name: v }); }} />
            <Pressable onPress={() => remove(k)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${k.name}`}>
              <Text style={s.remove}>Remove</Text>
            </Pressable>
          </View>
          <View style={s.swatches}>
            {[...new Set([...KIDCOLORS, k.color].filter(Boolean))].map(c => (
              <Pressable key={c} onPress={() => c !== k.color && update(k, { color: c })}
                accessibilityLabel={COLOR_NAMES[c] || 'Custom color'} accessibilityState={{ selected: c === k.color }}
                style={[s.swatch, { backgroundColor: c }, c === k.color && s.swatchOn]} />
            ))}
          </View>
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

// Pattern order for the picker: the common ones first, custom last
const PATTERNS = ['weeks', '223', '2255', 'eow', 'custom'].map(k => [k, PATTERN_LABELS[k]]);

export function Schedule({ arr, store }) {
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

  const h = sideName(arr, 'h');
  return (
    <>
      <HeaderSave busy={busy} dirty={dirty} onPress={save} />
      <Group title="Pattern">{optionRows(PATTERNS, type, setType)}</Group>
      <Group footer={`The first day of a stretch with ${h}.`}>
        <FieldRow label="Cycle starts">
          <DateField value={anchor} onChange={setAnchor} optional addLabel="Set date" />
        </FieldRow>
      </Group>
      {type === 'custom' && (
        <Group title="Two weeks" footer="Tap a day to switch who has the kids.">
          <CycleGrid arr={arr} cycle={cycle} anchor={anchor}
            onToggle={i => setCycle(c => c.map((x, j) => (j === i ? (x === 'h' ? 'c' : 'h') : x)))} />
        </Group>
      )}
    </>
  );
}

// The custom cycle as two calendar weeks, each day filled with the home that
// has the kids. Days are dated from the start date when there is one.
function CycleGrid({ arr, cycle, anchor, onToggle }) {
  const fill = sideFill;
  return (
    <View style={s.grid}>
      <View style={s.legend}>
        {['h', 'c'].map(w => (
          <View key={w} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: fill(w) }]} />
            <Text style={s.legendText}>{sideName(arr, w)}</Text>
          </View>
        ))}
      </View>
      {[0, 7].map(start => (
        <View key={start} style={s.week}>
          {cycle.slice(start, start + 7).map((w, k) => {
            const i = start + k;
            const date = anchor ? addDays(anchor, i) : null;
            return (
              <Pressable key={i} onPress={() => onToggle(i)} accessibilityRole="button"
                accessibilityLabel={`${date ? fmt(date, { weekday: 'long', month: 'long', day: 'numeric' }) : `Day ${i + 1}`}, with ${sideName(arr, w)}`}
                accessibilityHint="Switches who has the kids"
                style={[s.day, { backgroundColor: fill(w) }]}>
                {date
                  ? <><Text style={s.dayName}>{fmt(date, { weekday: 'narrow' })}</Text><Text style={s.dayNum}>{pd(date).getDate()}</Text></>
                  : <Text style={s.dayNum}>{i + 1}</Text>}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function People({ arr, side, myHouse, me, store }) {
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

  // Pending invites relevant to this arrangement: into it or into my home.
  const pending = (store.invites || []).filter(i =>
    i.arrangement_id === arr.id
    || (i.household_id && i.household_id === myHouse?.id));
  const inviteDesc = i =>
    i.role === 'household' ? 'partner in your home'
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
    <Section>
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
            <SwipeRow key={v.user_id} label="Remove" onDelete={() => removeViewer(v)} style={s.swipeLine}>
              <Text style={f.body}>{v.profiles?.name || v.profiles?.email}</Text>
            </SwipeRow>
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
            <SwipeRow key={i.id} label="Revoke" onDelete={() => revokeInvite(i)} style={s.swipeLine}>
              <Text style={f.body}>{i.email} <Text style={f.muted}>· {inviteDesc(i)}</Text></Text>
            </SwipeRow>
          ))}
        </View>
      )}
    </Section>
  );
}

export function CalendarFeeds({ store }) {
  const icalBase = store.me ? `${APP_URL}/api/ical/${store.me.ical_token}` : '';
  const feeds = store.arrangements.length > 1
    ? [{ label: 'Everything (all arrangements)', url: icalBase },
       ...store.arrangements.map(a => ({ label: arrName(a), url: `${icalBase}?arrangement=${a.id}` }))]
    : [{ label: 'Custody calendar', url: icalBase }];

  return (
    <Section>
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
  );
}

export function NewArrangement({ myHouse, store }) {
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
    store.refresh();
    router.back();
  }

  return (
    <>
      <Group footer="For example, your partner’s kids with their co-parent, with their own schedule and split.">
        <TextRow value={name} onChangeText={setName} placeholder="Kids’ names, e.g. Ava & Sam" autoCapitalize="words"
          autoFocus accessibilityLabel="Kids’ names" />
        <FieldRow label="Your side’s share"><RowInput accessibilityLabel="Your side’s share" unit="%" number value={split} onChangeText={setSplit} /></FieldRow>
      </Group>
      <Button title="Create" disabled={!name.trim()} onPress={create} />
    </>
  );
}

const COLOR_NAMES = Object.fromEntries(KID_COLORS);

// Light, dark, or whatever the phone is set to. Takes effect right away.
export function AppearanceSettings() {
  return (
    <Group footer="System follows this device's light or dark setting. Other devices keep their own.">
      {optionRows(THEMES, useThemePref(), setThemePref)}
    </Group>
  );
}

const s = themed(() => ({
  nRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nLine: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line },
  nHead: { ...T.eyebrow, color: C.muted, width: 60, textAlign: 'center' },
  nCell: { width: 60, alignItems: 'center' },
  nLabel: { ...T.title, color: C.ink },
  kid: { gap: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  kidRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatches: { flexDirection: 'row', gap: 10, paddingLeft: 2 },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  swatchOn: { borderWidth: 3, borderColor: C.white, shadowColor: C.navy, shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swipeLine: { paddingVertical: 6 },
  remove: { ...T.control, color: C.muted },
  grid: { padding: 14, gap: 6 },
  legend: { flexDirection: 'row', gap: 16, marginBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 4 },
  legendText: { ...T.meta, color: C.ink },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, aspectRatio: 1, maxHeight: 64, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dayName: { ...T.tiny, color: C.muted },
  dayNum: { ...T.label, color: C.ink },
}));
