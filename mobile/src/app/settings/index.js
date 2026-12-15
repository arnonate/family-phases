import { Alert, Linking, Platform, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { useStore } from '@/lib/store';
import { signOut } from '@/lib/push';
import { Button } from '@/components/ui';
import { Group, LinkRow } from '@/components/settings';
import { EndSpacer } from '@/components/EndSpacer';
import { readable, THEMES, themed, useTheme, useThemePref } from '@/lib/theme';
import { PATTERN_LABELS } from '@shared/custody';
import { arrName, identityLabel, identityOf, mySide } from '@shared/arrangements';
import { APP_URL } from '@/lib/api';
import { EMAIL_FROM_ADDRESS } from '@shared/notify';

const holidaysDetail = a => {
  const n = a.schedule?.holidays?.length || 0;
  return n ? `${n} ${n === 1 ? 'holiday' : 'holidays'}` : 'None';
};

const page = path => WebBrowser.openBrowserAsync(`${APP_URL}${path}`).catch(() => {});

// Opens a mail draft with the app version and phone in it, so a report says
// which build it's about. Falls back to showing the address.
async function contactSupport() {
  const body = `\n\n\nFamily Phases ${Constants.expoConfig?.version ?? ''} · ${Platform.OS} ${Platform.Version}`;
  const url = `mailto:${EMAIL_FROM_ADDRESS}?subject=${encodeURIComponent('Family Phases help')}&body=${encodeURIComponent(body)}`;
  try { await Linking.openURL(url); } catch { Alert.alert('Email us', EMAIL_FROM_ADDRESS); }
}

// Settings as a grouped list of short screens, as in iOS Settings: your own
// things first, then one group per arrangement, then calendar feeds. Each row
// opens app/settings/[section].js.
export default function SettingsScreen() {
  useTheme();
  const pref = useThemePref();
  const { arrangements, households, me } = useStore();
  if (!me) return null;

  const myHouse = households.find(h => (h.household_members || []).some(m => m.user_id === me.id));
  const member = arrangements.some(a => mySide(a, me.id));
  const canAdd = myHouse && (!arrangements.length || arrangements.some(a => mySide(a, me.id) === 'h'));
  const open = (section, a) => router.push({ pathname: '/settings/[section]', params: { section, ...(a && { arr: a.id }) } });

  return (
    <ScrollView contentContainerStyle={[s.content, readable]}>
      <Group>
        <LinkRow title="Profile" detail={me.name} onPress={() => open('profile')} />
        <LinkRow title="Notifications" onPress={() => open('notifications')} />
        <LinkRow title="Appearance" detail={THEMES.find(([v]) => v === pref)[1]} onPress={() => open('appearance')} />
      </Group>

      {arrangements.map(a => {
        const side = mySide(a, me.id);
        const people = (a.members || []).length + (a.arrangement_viewers || []).length;
        return (
          <Group key={a.id} title={arrangements.length > 1 ? arrName(a) : 'Your arrangement'}>
            <LinkRow title="How the kids know me" detail={identityLabel(identityOf(a, me.id))} onPress={() => open('me', a)} />
            {side === 'h' && <LinkRow title="Split and support" detail={`${a.split_pct}% your share`} onPress={() => open('arrangement', a)} />}
            {side === 'h' && <LinkRow title="Kids" detail={a.children.map(k => k.name).join(', ')} onPress={() => open('kids', a)} />}
            {side === 'h' && <LinkRow title="Schedule" detail={PATTERN_LABELS[a.schedule?.type || 'weeks']} onPress={() => open('schedule', a)} />}
            {side === 'h' && <LinkRow title="Holidays" detail={holidaysDetail(a)} onPress={() => open('holidays', a)} />}
            {side && <LinkRow title="People & invites" detail={`${people} ${people === 1 ? 'person' : 'people'}`} onPress={() => open('people', a)} />}
          </Group>
        );
      })}

      {(member || canAdd || arrangements.length > 0) && (
        <Group>
          {member && <LinkRow title="Calendar feeds" onPress={() => open('feeds')} />}
          {arrangements.length > 0 && <LinkRow title="Export records (PDF)" onPress={() => router.push('/export')} />}
          {canAdd && <LinkRow title="Add another arrangement" onPress={() => open('new')} />}
        </Group>
      )}

      <Group title="Help">
        <LinkRow title="Help and questions" onPress={() => page('/support')} />
        <LinkRow title="Contact support" onPress={contactSupport} />
        <LinkRow title="Privacy policy" onPress={() => page('/privacy')} />
        <LinkRow title="Terms of use" onPress={() => page('/terms')} />
      </Group>

      <Button title="Sign out" tone="red" onPress={signOut} />
      <Group>
        <LinkRow title="Delete account" onPress={() => open('delete')} />
      </Group>
      <EndSpacer />
    </ScrollView>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 22, paddingBottom: 48 },
}));
