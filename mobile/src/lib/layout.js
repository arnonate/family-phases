import { useWindowDimensions } from 'react-native';

// True when the window is wide enough for side-by-side layouts: an iPad in
// landscape, or in portrait at full screen. It follows the window, not the
// device, so Split View and Stage Manager get the narrow layout when small.
export function useWide() {
  return useWindowDimensions().width >= 900;
}
