import { Redirect, Tabs } from 'expo-router';
import { CalendarDays, CircleEllipsis, House, ListChecks, MessagesSquare } from 'lucide-react-native';
import { childIdentity } from '@shared/arrangements';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  const { loading, me, arrangements, households } = useStore();
  // Same rule as the web Shell: no arrangement and no household yet means setup.
  if (!loading && me && !arrangements.length && !households.length) return <Redirect href="/setup" />;
  const child = !!me && !!childIdentity(arrangements, me.id);

  const icon = Icon => ({ color }) => <Icon color={color} size={22} />;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: C.midNavy,
      tabBarInactiveTintColor: C.muted,
      sceneStyle: { backgroundColor: C.paper },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon(House) }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon(CalendarDays) }} />
      {/* Kids don't see messages (web hides it from their nav too) */}
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: icon(MessagesSquare), href: child ? null : undefined }} />
      <Tabs.Screen name="todos" options={{ title: 'To-Dos', tabBarIcon: icon(ListChecks) }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon(CircleEllipsis) }} />
    </Tabs>
  );
}
