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
  // iOS 26 wraps header buttons in a glass capsule sized to the button, so
  // the padding is what keeps "Cancel" off the capsule's edges.
  const sheet = { ...detail, presentation: 'modal', headerLeft: () => (
    <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button"
      style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
      <Text style={{ color: C.slateBlue, fontSize: 16 }}>Cancel</Text>
    </Pressable>
  ) };

  return (
    <StoreProvider session={session}>
      <StatusBar style="dark" />
      {/* Stack screens get a header by default; set a title from inside a screen
          with <Stack.Screen options={{ title }} />. Sheets are registered here
          because presentation has to be known before the screen mounts. */}
      <Stack screenOptions={{ ...detail, contentStyle: { backgroundColor: C.paper } }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="setup" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="thread/[id]" options={{ title: '' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="todos" options={{ title: 'To-Dos' }} />
          <Stack.Screen name="activities" options={{ title: 'Activities' }} />
          <Stack.Screen name="files" options={{ title: 'Files' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="propose" options={{ ...sheet, title: 'Propose a change' }} />
          <Stack.Screen name="new-post" options={{ ...sheet, title: 'New conversation' }} />
          <Stack.Screen name="new-todo" options={{ ...sheet, title: 'New to-do' }} />
          <Stack.Screen name="new-expense" options={{ ...sheet, title: 'Add expense' }} />
          <Stack.Screen name="settle" options={{ ...sheet, title: 'Record a payment' }} />
          <Stack.Screen name="new-activity" options={{ ...sheet, title: 'Add to the calendar' }} />
          <Stack.Screen name="upload" options={{ ...sheet, title: 'Upload files' }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </StoreProvider>
  );
}
