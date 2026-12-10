import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '@/lib/supabase';
import { StoreProvider } from '@/lib/store';
import { C } from '@/lib/theme';

export default function RootLayout() {
  const [session, setSession] = useState(undefined); // undefined = still loading

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null; // keep the splash until we know

  const detail = { headerShown: true, headerTintColor: C.midNavy, headerBackButtonDisplayMode: 'minimal',
    headerStyle: { backgroundColor: C.paper }, headerShadowVisible: false };
  const sheet = { ...detail, presentation: 'modal', headerLeft: () => (
    <Pressable onPress={() => router.back()} hitSlop={10}>
      <Text style={{ color: C.slateBlue, fontSize: 16 }}>Cancel</Text>
    </Pressable>
  ) };

  return (
    <StoreProvider session={session}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" options={{ title: 'Back' }} />
          <Stack.Screen name="day/[date]" options={detail} />
          <Stack.Screen name="thread/[id]" options={{ ...detail, title: '' }} />
          <Stack.Screen name="propose" options={{ ...sheet, title: 'Propose a change' }} />
          <Stack.Screen name="new-post" options={{ ...sheet, title: 'New conversation' }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </StoreProvider>
  );
}
