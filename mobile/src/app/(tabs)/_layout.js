import { Tabs } from 'expo-router';
import { CalendarDays, House, MessagesSquare, Settings } from 'lucide-react-native';
import { C } from '@/lib/theme';

export default function TabsLayout() {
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
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: icon(MessagesSquare) }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon(Settings) }} />
    </Tabs>
  );
}
