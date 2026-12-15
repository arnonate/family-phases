import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { EndSpacer } from '@/components/EndSpacer';
import {
  AppearanceSettings, CalendarFeeds, Children, DeleteAccount, General, IdentityCard, MyProfile, NewArrangement, NotificationSettings, People,
  PhoneNotifications, Schedule,
} from '@/components/settingsSections';
import { Holidays, HolidayEditor } from '@/components/holidays';
import { C, readable, T, themed, useTheme } from '@/lib/theme';
import { mySide } from '@shared/arrangements';
import { HOLIDAYS, holidayName } from '@shared/holidays';

// One Settings screen, opened from the list in ./index.js. Sections about an
// arrangement take its id as ?arr=.
export default function SettingsSection() {
  useTheme();
  const { section, arr: arrId, holiday, key } = useLocalSearchParams();
  const store = useStore();
  const { arrangements, households, me } = store;
  if (!me) return null;

  const myHouse = households.find(h => (h.household_members || []).some(m => m.user_id === me.id));
  const arr = arrangements.find(a => a.id === arrId);
  const side = arr ? mySide(arr, me.id) : null;

  // A missing body means this person can't see that section
  const sections = {
    profile: { title: 'Profile', body: <MyProfile store={store} /> },
    appearance: { title: 'Appearance', body: <AppearanceSettings /> },
    notifications: { title: 'Notifications', body: <><NotificationSettings store={store} /><PhoneNotifications /></> },
    feeds: { title: 'Calendar feeds', body: <CalendarFeeds store={store} /> },
    delete: { title: 'Delete account', body: <DeleteAccount /> },
    new: { title: 'New arrangement', body: myHouse && <NewArrangement myHouse={myHouse} store={store} /> },
    me: { title: 'How the kids know me', body: arr && <IdentityCard arr={arr} me={me} store={store} /> },
    arrangement: { title: 'Split and support', body: side === 'h' && <General arr={arr} store={store} /> },
    kids: { title: 'Kids', body: side === 'h' && <Children arr={arr} store={store} /> },
    schedule: { title: 'Schedule', body: side === 'h' && <Schedule arr={arr} store={store} /> },
    holidays: { title: 'Holidays', body: side === 'h' && <Holidays arr={arr} /> },
    holiday: {
      title: (() => {
        const h = arr?.schedule?.holidays?.find(x => x.id === holiday);
        return h ? holidayName(h) : HOLIDAYS[key]?.name || 'New holiday';
      })(),
      body: side === 'h' && <HolidayEditor key={holiday || key} arr={arr} store={store} id={holiday} keyName={key} />,
    },
    people: { title: 'People & invites', body: side && <People arr={arr} side={side} myHouse={myHouse} me={me} store={store} /> },
  };
  const { title, body } = sections[section] || {};

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
      <Stack.Screen options={{ title: title || 'Settings' }} />
      <ScrollView contentContainerStyle={[s.content, readable]} keyboardShouldPersistTaps="handled">
        {body || <Text style={s.muted}>This setting isn&apos;t available.</Text>}
        <EndSpacer />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 22, paddingBottom: 48 },
  muted: { ...T.body, color: C.muted },
}));
