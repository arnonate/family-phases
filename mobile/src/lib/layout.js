import { useWindowDimensions } from 'react-native';

// True when the window is wide enough for side-by-side layouts: an iPad in
// landscape, or a 13-inch iPad in portrait. It follows the window, not the
// device, so Split View and Stage Manager get the narrow layout when small.
export function useWide() {
  return useWindowDimensions().width >= 900;
}

// A conversation for the Messages tab to open when it's next in view. New
// conversations use it on wide screens, where the thread opens beside the
// list instead of as its own screen.
let openThread = null;
export const openThreadNext = id => { openThread = id; };
export const takeOpenThread = () => { const id = openThread; openThread = null; return id; };
