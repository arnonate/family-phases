import { useEffect } from 'react';
import { Redirect, router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import * as Notifications from 'expo-notifications';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { notifRoute, registerForPush } from '@/lib/push';
import { C, useTheme } from '@/lib/theme';
import Loading, { FadeCover } from '@/components/Loading';

export default function TabsLayout() {
  useTheme();
  const { loading, me, arrangements, households, notifications, refresh } = useStore();
  usePush(me, arrangements.length > 0, notifications, refresh);

  // First load: hold the whole app until we know whose family this is
  if (loading && !me) return <Loading />;
  // Same rule as the web Shell: no arrangement and no household yet means setup.
  if (!loading && me && !arrangements.length && !households.length) return <Redirect href="/setup" />;

  // Native tabs: the system tab bar on each device, which on iPad is the
  // floating bar at the top of the screen. iOS draws SF Symbols and Android
  // draws Material Symbols (through expo-symbols).
  const tab = (name, title, sf, md) => (
    <NativeTabs.Trigger name={name}>
      <NativeTabs.Trigger.Icon sf={sf} md={md} />
      <NativeTabs.Trigger.Label>{title}</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  );
  return (
    <>
      <NativeTabs tintColor={C.accentInk} labelVisibilityMode="labeled">
        {tab('index', 'Today', { default: 'house', selected: 'house.fill' }, 'home')}
        {tab('calendar', 'Calendar', 'calendar', 'calendar_month')}
        {tab('messages', 'Messages', { default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' }, 'forum')}
        {tab('expenses', 'Expenses', { default: 'receipt', selected: 'receipt.fill' }, 'receipt_long')}
        {tab('more', 'More', { default: 'ellipsis.circle', selected: 'ellipsis.circle.fill' }, 'more_horiz')}
      </NativeTabs>
      <FadeCover />
    </>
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
