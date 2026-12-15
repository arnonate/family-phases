import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { supabase } from '@/lib/supabase';
import { StoreProvider } from '@/lib/store';
import { applyThemePref, C, ThemeProvider, useAppTheme } from '@/lib/theme';

applyThemePref(); // before the first render, so a dark app doesn't flash light

export default function RootLayout() {
  const theme = useAppTheme();
  const [session, setSession] = useState(undefined); // undefined = still loading

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null; // keep the splash until we know

  const detail = { headerShown: true, headerTintColor: C.accentInk, headerBackButtonDisplayMode: 'minimal',
    headerStyle: { backgroundColor: C.paper }, headerShadowVisible: false };
  // Sheets draw their own Cancel / title / submit row (components/sheet.js).
  // iPad gets a form-sized sheet; a full page sheet leaves forms adrift in it.
  const sheet = { presentation: Platform.isPad ? 'formSheet' : 'modal', headerShown: false,
    contentStyle: { backgroundColor: C.paper } };

  // The gesture root lets list rows swipe to delete (components/SwipeRow.js)
  return (
    <ThemeProvider value={theme}>
    <GestureHandlerRootView style={{ flex: 1 }}>
    <StoreProvider session={session}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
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
          <Stack.Screen name="export" options={{ title: 'Export records' }} />
          <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
          <Stack.Screen name="settings/[section]" options={{ title: '' }} />
          <Stack.Screen name="propose" options={sheet} />
          <Stack.Screen name="new-post" options={sheet} />
          <Stack.Screen name="new-todo" options={sheet} />
          <Stack.Screen name="new-expense" options={sheet} />
          <Stack.Screen name="settle" options={sheet} />
          <Stack.Screen name="new-activity" options={sheet} />
          <Stack.Screen name="upload" options={sheet} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </StoreProvider>
    </GestureHandlerRootView>
    </ThemeProvider>
  );
}
