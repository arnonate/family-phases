import { useEffect } from 'react';
import { Redirect, Tabs, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { CalendarDays, CircleEllipsis, House, MessagesSquare, Receipt } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { notifRoute, registerForPush } from '@/lib/push';
import { C } from '@/lib/theme';
import Loading, { FadeIn } from '@/components/Loading';

export default function TabsLayout() {
  const { loading, me, arrangements, households, notifications, refresh } = useStore();
  usePush(me, arrangements.length > 0, notifications, refresh);

  // First load: hold the whole app until we know whose family this is
  if (loading && !me) return <Loading />;
  // Same rule as the web Shell: no arrangement and no household yet means setup.
  if (!loading && me && !arrangements.length && !households.length) return <Redirect href="/setup" />;

  const icon = Icon => ({ color }) => <Icon color={color} size={22} />;
  return (
    <FadeIn>
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: C.midNavy,
      tabBarInactiveTintColor: C.muted,
      sceneStyle: { backgroundColor: C.paper },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon(House) }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon(CalendarDays) }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: icon(MessagesSquare) }} />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses', tabBarIcon: icon(Receipt) }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon(CircleEllipsis) }} />
    </Tabs>
    </FadeIn>
  );
}

function usePush(me, connected, notifications, refresh) {
  // Register on every launch so the token stays current and belongs to
  // whoever is signed in. Only ask for permission once there's an
  // arrangement, when a push could actually be about something.
  useEffect(() => {
    if (me?.id) registerForPush({ ask: connected });
  }, [me?.id, connected]);

  // App icon badge follows the bell
  const unread = notifications.filter(n => !n.read).length;
  useEffect(() => {
    if (me?.id) Notifications.setBadgeCountAsync(unread).catch(() => {});
  }, [me?.id, unread]);

  // Tapping a push (including one that launched the app) opens its screen
  // and marks it read, as tapping it in the bell would.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || !me?.id || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    Notifications.clearLastNotificationResponse();
    const { id, type } = response.notification.request.content.data || {};
    if (id) supabase.from('notifications').update({ read: true }).eq('id', id).then(() => refresh());
    router.navigate(notifRoute(type));
  }, [response, me?.id, refresh]);
}
