import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { C, card } from '@/lib/theme';

export default function Settings() {
  const { me } = useStore();
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.content}>
        <Text style={s.h1}>Settings</Text>
        <View style={card}>
          <Text style={s.label}>Signed in as</Text>
          <Text style={s.value}>{me?.name}</Text>
          <Text style={s.muted}>{me?.email}</Text>
        </View>
        <Pressable onPress={() => supabase.auth.signOut()}
          style={({ pressed }) => [s.btn, pressed && { opacity: 0.8 }]}>
          <Text style={s.btnText}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14 },
  h1: { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.4, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: C.muted, marginBottom: 4 },
  value: { fontSize: 17, fontWeight: '700', color: C.ink },
  muted: { fontSize: 14, color: C.muted },
  btn: { borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: C.red, fontSize: 15.5, fontWeight: '700' },
});
