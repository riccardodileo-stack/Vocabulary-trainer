// What the scroll view of a page in a sheet needs on Android: `<ScrollView {...useSheetScroll()} …>`
// (Screen does it by itself with `sheet`). The page scrolls under the finger, and the sheet knows when
// the page is at the top: from there, pulling down closes it (navigation/AndroidSheet.tsx).

import { createContext, useContext } from 'react';
import { Platform, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

/** Given by the sheet: called with how far the page has scrolled. */
export const SheetScroll = createContext<((offset: number) => void) | null>(null);

/**
 * For the content of that scroll view: a hair taller than the sheet. A page that fits whole would not
 * scroll at all, and the finger on it could not pull the sheet down.
 */
export const sheetPage = Platform.OS === 'android' ? ({ minHeight: '100.5%' } as const) : null;

export function useSheetScroll() {
  const tell = useContext(SheetScroll);
  if (Platform.OS !== 'android' || !tell) return {};
  const report = (event: ScrollEvent) => tell(event.nativeEvent.contentOffset.y);
  // The last movement can be skipped by the throttle: the end of the gesture is always told
  return { nestedScrollEnabled: true, onScroll: report, onScrollEndDrag: report, onMomentumScrollEnd: report, scrollEventThrottle: 32 };
}
