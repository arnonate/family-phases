import { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import Moon from '@/components/Moon';
import { C, ui, T, themed, useTheme } from '@/lib/theme';

// Same flow as the web login: email a one-time code, then type it in.
export default function Login() {
  useTheme();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const addr = email.trim().toLowerCase();
  // App Review can't read a sign-in email, so one review account signs in
  // with a password instead (README, "App Review account").
  const review = !!addr && addr === (process.env.EXPO_PUBLIC_REVIEW_EMAIL || '').trim().toLowerCase();

  async function send() {
    if (busy || !addr) return;
    if (review) { setError(null); setSent(true); return; }
    setBusy(true); setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: addr });
    setBusy(false);
    if (error) setError(error.message); else setSent(true);
  }

  async function verify() {
    if (review) return signInWithPassword();
    const token = code.replace(/\D/g, '');
    if (busy || token.length < 6) return;
    setBusy(true); setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: addr, token, type: 'email' });
    setBusy(false);
    if (error) setError(error.message);
    // on success the root layout's auth listener swaps in the tabs
  }

  async function signInWithPassword() {
    if (busy || !code) return;
    setBusy(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: addr, password: code });
    setBusy(false);
    if (error) setError(error.message);
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.inner}>
        <View style={s.brand}>
          <Moon size={44} frac={0.6} />
          <View>
            <Text style={s.word}>Family Phases</Text>
            <Text style={s.tag}>Every week, in phase</Text>
          </View>
        </View>

        <View style={ui.card}>
          {sent && review ? (
            <>
              <Text style={s.label}>Password</Text>
              <TextInput style={s.input} value={code} onChangeText={setCode} secureTextEntry accessibilityLabel="Password"
                autoCapitalize="none" autoCorrect={false} textContentType="password" autoFocus
                onSubmitEditing={verify} />
              <Button title={busy ? 'Signing in…' : 'Sign in'} disabled={busy || !code} onPress={verify} />
              <Pressable onPress={() => { setSent(false); setCode(''); setError(null); }} hitSlop={8}>
                <Text style={s.link}>Use a different email</Text>
              </Pressable>
            </>
          ) : sent ? (
            <>
              <Text style={s.p}>We emailed <Text style={s.b}>{addr}</Text>. Enter the 6-digit code from that email.</Text>
              <Text style={s.label}>Sign-in code</Text>
              <TextInput style={s.input} value={code} onChangeText={setCode} placeholder="123456"
                keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
                maxLength={6} autoFocus onSubmitEditing={verify} />
              <Button title={busy ? 'Verifying…' : 'Sign in'} disabled={busy || code.trim().length < 6} onPress={verify} />
              <Pressable onPress={() => { setSent(false); setCode(''); setError(null); }} hitSlop={8}>
                <Text style={s.link}>Use a different email</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={s.label}>Email</Text>
              <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="you@example.com"
                keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
                textContentType="emailAddress" autoComplete="email" onSubmitEditing={send} />
              <Button title={busy ? 'Sending…' : 'Email me a sign-in code'} disabled={busy || !addr} onPress={send} />
            </>
          )}
          {error && <Text style={s.error}>{error}</Text>}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Button({ title, disabled, onPress }) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, disabled && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}>
      <Text style={s.btnText}>{title}</Text>
    </Pressable>
  );
}

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper },
  inner: { flex: 1, justifyContent: 'center', padding: 20, gap: 24, width: '100%', maxWidth: 480, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'center' },
  word: { ...T.h1, color: C.ink },
  tag: { ...T.meta, color: C.muted },
  p: { ...T.body, color: C.ink, marginBottom: 14 },
  b: { fontWeight: '700' },
  label: { ...T.label, color: C.muted, marginBottom: 6 },
  input: { ...T.input, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: C.card, marginBottom: 14 },
  btn: { backgroundColor: C.midNavy, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnText: { ...T.button, color: C.white },
  link: { ...T.control, color: C.slateBlue, textAlign: 'center', marginTop: 14 },
  error: { ...T.meta, color: C.red, marginTop: 12 },
}));
