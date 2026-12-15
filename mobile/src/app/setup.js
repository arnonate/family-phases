import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { signOut } from '@/lib/push';
import { Button } from '@/components/ui';
import { Choice, Field, IDENTITIES, Input, KIDCOLORS, Section, f, sendInviteEmail } from '@/components/settings';
import { SchedulePreview, nextSwitch } from '@/components/onboarding';
import { C, readable, T, themed, useTheme } from '@/lib/theme';
import { PATTERN_LABELS, addDays, baseCustody, fmt, listNames, todayStr } from '@shared/custody';

const PATTERNS = ['weeks', '223', '2255', 'eow'].map(k => [k, PATTERN_LABELS[k]]);
const STEPS = ['Welcome', 'The kids', 'The schedule', 'Invite'];

// First run, in four short steps that end on a working calendar: who you
// are, the kids, the pattern (checked against a two-week preview), and an
// optional invite for the co-parent. Nothing is saved until the last step,
// so Back never leaves half an arrangement behind. Expense split and
// approvals start at 50% and $500; Settings changes them.
export default function SetupScreen() {
  useTheme();
  const { me, refresh } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(me?.name && me.name !== me.email?.split('@')[0] ? me.name : '');
  const [identity, setIdentity] = useState('mom');
  const [identityLabel, setIdentityLabel] = useState('');
  const [cpName, setCpName] = useState('');
  const [kids, setKids] = useState([]);
  const [kidName, setKidName] = useState('');
  const [type, setType] = useState('weeks');
  const [anchor, setAnchor] = useState(todayStr());
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const me1 = name.trim() || 'You';
  const them = cpName.trim() || 'Co-parent';
  const schedule = { type, anchor_date: anchor };
  const tod = todayStr();
  const tonight = baseCustody(schedule, tod) === 'h' ? me1 : them;
  const switchOn = nextSwitch(schedule, tod);

  function addKid() {
    const k = kidName.trim();
    if (!k) return;
    setKids(ks => [...ks, k]);
    setKidName('');
  }

  function next() {
    if (step === 0 && !name.trim()) { Alert.alert('Add your name to get started.'); return; }
    if (step === 1 && kidName.trim()) addKid();
    setStep(n => n + 1);
  }

  async function create(invite) {
    setBusy(true);
    try {
      await supabase.from('profiles').update({ name: name.trim() }).eq('id', me.id);
      // IDs generated client-side: inserting with RETURNING would trip the read
      // policies, which require memberships that don't exist until a step later.
      const houseId = randomUUID();
      const arrId = randomUUID();
      const { error: e1 } = await supabase.rpc('create_household_with_membership', {
        hid: houseId, hname: `${name.trim()}'s home`,
      });
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('arrangements').insert({
        id: arrId, h_household_id: houseId, name: kids.length ? listNames(kids) : 'Our kids',
        split_pct: 50, approval_threshold: 500, c_label: cpName.trim() || null,
      });
      if (e2) throw e2;
      const { error: e3 } = await supabase.from('member_identities').insert({
        arrangement_id: arrId, user_id: me.id, identity,
        label: identity === 'other' ? identityLabel.trim() || null : null,
      });
      if (e3) throw e3;
      const { error: e4 } = await supabase.from('schedules').insert({ arrangement_id: arrId, type, anchor_date: anchor });
      if (e4) throw e4;
      if (kids.length) {
        const { error: e5 } = await supabase.from('children').insert(kids.map((k, i) => ({
          arrangement_id: arrId, name: k, color: KIDCOLORS[i % KIDCOLORS.length],
        })));
        if (e5) throw e5;
      }
      const addr = invite && email.trim();
      if (addr) {
        const { error: e6 } = await supabase.from('invites')
          .insert({ email: addr, arrangement_id: arrId, role: 'coparent', invited_by: me.id });
        if (e6) throw e6;
        await sendInviteEmail(addr, 'coparent');
      }
      await refresh();
      router.replace('/');
    } catch (ex) {
      Alert.alert('Couldn’t finish setup', ex.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const body = [
    <Section key="you" title="About you">
      <Field label="Your name">
        <Input value={name} onChangeText={setName} placeholder="Your first name" autoCapitalize="words" autoFocus />
      </Field>
      <Field label="The kids know you as">
        <Choice options={IDENTITIES} value={identity} onChange={setIdentity} />
      </Field>
      {identity === 'other' && (
        <Field label="What should the kids see?">
          <Input value={identityLabel} onChangeText={setIdentityLabel} placeholder="e.g. Grandma Jo" />
        </Field>
      )}
      <Field label="Co-parent’s name" hint="Used until they join.">
        <Input value={cpName} onChangeText={setCpName} placeholder="Their first name" autoCapitalize="words" />
      </Field>
    </Section>,

    <Section key="kids">
      {kids.map((k, i) => (
        <View key={`${k}${i}`} style={s.kidRow}>
          <Text style={s.kid}>{k}</Text>
          <Pressable onPress={() => setKids(ks => ks.filter((_, j) => j !== i))} hitSlop={8}
            accessibilityRole="button" accessibilityLabel={`Remove ${k}`}>
            <Text style={s.remove}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <View style={s.kidRow}>
        <Input style={{ flex: 1 }} value={kidName} onChangeText={setKidName} placeholder={kids.length ? 'Another child' : 'First name'}
          autoCapitalize="words" autoFocus onSubmitEditing={addKid} submitBehavior="submit" accessibilityLabel="Child’s name" />
        <Button small tone="subtle" title="Add" onPress={addKid} />
      </View>
      <Text style={f.hint}>The schedule, expenses and to-dos can be tagged to each child.</Text>
    </Section>,

    <Section key="schedule">
      <Field label="Pattern">
        <Choice options={PATTERNS} value={type} onChange={setType} />
      </Field>
      <Field label="The next two weeks">
        <SchedulePreview schedule={schedule} hName={me1} cName={them} />
      </Field>
      <Text style={f.body}>
        Tonight: <Text style={f.bold}>with {tonight}</Text>
        {switchOn ? `. Next switch ${fmt(switchOn)}.` : '.'}
      </Text>
      <Text style={f.hint}>Doesn’t match your week? Move the switches until it does.</Text>
      <View style={s.shift}>
        <Button small tone="subtle" title="A day earlier" style={{ flex: 1 }} onPress={() => setAnchor(a => addDays(a, -1))} />
        <Button small tone="subtle" title="A day later" style={{ flex: 1 }} onPress={() => setAnchor(a => addDays(a, 1))} />
      </View>
    </Section>,

    <Section key="invite">
      <Text style={f.body}>
        Family Phases works best when both homes are in it. {them} signs in with this email and lands
        on the same calendar.
      </Text>
      <Input value={email} onChangeText={setEmail} placeholder="their@email.com" keyboardType="email-address"
        autoCapitalize="none" autoCorrect={false} accessibilityLabel="Co-parent’s email" />
    </Section>,
  ][step];

  const last = step === STEPS.length - 1;
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.content, readable]} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>{step === 3 ? `Invite ${them}` : STEPS[step]}</Text>
          <View style={s.progress} accessible accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((st, i) => <View key={st} style={[s.dot, i <= step && s.dotOn]} />)}
          </View>
          {body}
          {last ? (
            <>
              <Button title={busy ? 'Setting up…' : email.trim() ? 'Send invite and finish' : 'Finish'}
                disabled={busy} onPress={() => create(true)} />
              {!!email.trim() && (
                <Pressable onPress={() => create(false)} disabled={busy} hitSlop={8} style={s.link} accessibilityRole="button">
                  <Text style={s.linkText}>Skip the invite for now</Text>
                </Pressable>
              )}
            </>
          ) : (
            <Button title="Next" onPress={next} />
          )}
          {step > 0 && (
            <Pressable onPress={() => setStep(n => n - 1)} disabled={busy} hitSlop={8} style={s.link} accessibilityRole="button">
              <Text style={s.linkText}>Back</Text>
            </Pressable>
          )}
          {step === 0 && (
            <Pressable onPress={signOut} hitSlop={8} style={s.link} accessibilityRole="button">
              <Text style={s.linkText}>Not {me?.email}? Sign out</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  h1: { ...T.h1, color: C.ink, marginTop: 8 },
  progress: { flexDirection: 'row', gap: 6 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line },
  dotOn: { backgroundColor: C.midNavy },
  kidRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kid: { ...T.body, fontWeight: '600', color: C.ink, flex: 1 },
  remove: { ...T.control, color: C.slateBlue },
  shift: { flexDirection: 'row', gap: 8 },
  link: { alignSelf: 'center', padding: 8 },
  linkText: { ...T.control, color: C.slateBlue },
}));
