import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { signOut } from '@/lib/push';
import { Button } from '@/components/ui';
import { Choice, Field, IDENTITIES, Input, Section, StructureHelp, UnitInput, f } from '@/components/settings';
import { C, readable } from '@/lib/theme';

// First run: creates your home and first arrangement, same as the web's Setup.
export default function SetupScreen() {
  const { me, refresh } = useStore();
  const [name, setName] = useState(me?.name || '');
  const [identity, setIdentity] = useState('mom');
  const [identityLabel, setIdentityLabel] = useState('');
  const [cpName, setCpName] = useState('');
  const [split, setSplit] = useState('75');
  const [threshold, setThreshold] = useState('500');
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!name.trim()) { Alert.alert('Add your name to get started.'); return; }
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
      const { error: e3 } = await supabase.from('arrangements').insert({
        id: arrId, h_household_id: houseId, name: 'Our kids',
        split_pct: Math.min(100, Math.max(0, +split || 0)),
        approval_threshold: Math.max(0, +threshold || 0),
        c_label: cpName.trim() || null,
      });
      if (e3) throw e3;
      const { error: e4 } = await supabase.from('member_identities').insert({
        arrangement_id: arrId, user_id: me.id, identity,
        label: identity === 'other' ? identityLabel.trim() || null : null,
      });
      if (e4) throw e4;
      await supabase.from('schedules').insert({ arrangement_id: arrId, type: 'weeks' });
      await refresh();
      router.replace('/');
    } catch (ex) {
      Alert.alert('Couldn’t finish setup', ex.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.content, readable]} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>Welcome</Text>
          <Text style={f.muted}>
            This creates your home and your first co-parenting arrangement. You&apos;ll add children,
            the custody schedule, and invite people in Settings right after.
          </Text>
          <Section title="Let’s set things up" right={<StructureHelp />}>
            <Field label="Your name">
              <Input value={name} onChangeText={setName} placeholder="Nate" autoCapitalize="words" />
            </Field>
            <Field label="The kids know you as">
              <Choice options={IDENTITIES} value={identity} onChange={setIdentity} />
            </Field>
            {identity === 'other' && (
              <Field label="What should the kids see?">
                <Input value={identityLabel} onChangeText={setIdentityLabel} placeholder="e.g. Grandma Jo" />
              </Field>
            )}
            <Field label="Co-parent’s name">
              <Input value={cpName} onChangeText={setCpName} placeholder="Their name, used until they join" autoCapitalize="words" />
            </Field>
            <View style={f.row}>
              <View style={{ flex: 1 }}><Field label="Your share of shared expenses">
                <UnitInput unit="%" value={split} onChangeText={setSplit} />
              </Field></View>
              <View style={{ flex: 1 }}><Field label="Approval needed above">
                <UnitInput unit="USD" value={threshold} onChangeText={setThreshold} />
              </Field></View>
            </View>
            <Button title={busy ? 'Creating…' : 'Get started'} disabled={busy} onPress={create} />
          </Section>
          <Pressable onPress={signOut} hitSlop={8} style={s.signOut} accessibilityRole="button">
            <Text style={s.signOutText}>Not {me?.email}? Sign out</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  h1: { fontSize: 26, fontWeight: '800', color: C.navy, letterSpacing: -0.4, marginTop: 8 },
  signOut: { alignSelf: 'center', padding: 8 },
  signOutText: { color: C.slateBlue, fontSize: 14.5, fontWeight: '600' },
});
