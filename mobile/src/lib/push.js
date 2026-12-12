import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { notifHref } from '@shared/notify';
import { supabase } from '@/lib/supabase';

// Pushes come from the server (app/api/push) through Expo's push service.
// This file registers the phone's token, tells the OS how to show a push
// while the app is open, and maps a notification to the screen it opens.

// While the app is open, still show the banner: the user may be on a
// different screen from the one the push is about.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true,
  }),
});

// Web routes from notifHref, mapped to the app's screens
export const notifRoute = type => {
  const href = notifHref(type);
  return href === '/dashboard' ? '/' : href;
};

// Expo Go can't receive remote pushes (SDK 53+); a development or store build can.
export const pushSupported = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
let registered = null; // the token this phone last registered, for sign-out

// Registers this phone for the signed-in user. With ask, shows the system
// prompt if the user hasn't answered it yet (iOS only ever shows it once).
// Returns 'on' | 'off' (not asked yet) | 'denied' | 'unsupported' | 'error'.
export async function registerForPush({ ask = false } = {}) {
  if (!pushSupported) return 'unsupported';
  try {
    if (Platform.OS === 'android') {
      // Android 13+ only prompts once a channel exists
      await Notifications.setNotificationChannelAsync('default', {
        // eslint-disable-next-line import/namespace -- exported, but through an export * of a .d.ts enum the rule can't follow
        name: 'Family Phases', importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && ask && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return perm.canAskAgain ? 'off' : 'denied';

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
    if (error) throw error;
    registered = token;
    return 'on';
  } catch (e) {
    console.warn('push registration failed:', e.message);
    return 'error';
  }
}

// Stop pushes to this phone for the signed-in user, then sign out. Pushes
// meant for someone who signed out must not keep arriving on this phone.
export async function signOut() {
  if (registered) {
    await supabase.from('push_tokens').delete().eq('token', registered).then(() => {}, () => {});
    registered = null;
  }
  await Notifications.setBadgeCountAsync(0).catch(() => {});
  await supabase.auth.signOut();
}
