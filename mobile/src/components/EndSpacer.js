import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Android draws screens edge to edge, under its transparent navigation bar.
// This goes last in a screen's scroll content so the final item can scroll
// clear of the bar. iOS insets scroll views by itself. Tab screens don't need
// it: the tab bar already sits above the system bar.
export function EndSpacer() {
  const { bottom } = useSafeAreaInsets();
  if (Platform.OS !== 'android') return null;
  return <View style={{ height: bottom }} />;
}
