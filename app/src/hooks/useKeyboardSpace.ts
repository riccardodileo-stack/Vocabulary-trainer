// Android draws the app under the keyboard too, and does not move the page as iOS does: this says
// how much of a full page the keyboard covers. Used by components/Screen.tsx.

import { useEffect, useState } from 'react';
import { Keyboard, Platform, type LayoutChangeEvent } from 'react-native';

/**
 * True while an Android keyboard is open. The pages where one reads a word and writes the answer get
 * tighter, so both stay visible over it, also on a small phone with big text.
 */
export function useWritingRoom(): boolean {
  const [open, setOpen] = useState(() => Platform.OS === 'android' && Keyboard.isVisible());
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

/** `bottomInset`: the system bar at the bottom, which the height of the keyboard leaves out. */
export function useKeyboardSpace(enabled: boolean, bottomInset: number) {
  const active = enabled && Platform.OS === 'android';
  const [keyboard, setKeyboard] = useState(() => (active ? (Keyboard.metrics()?.height ?? 0) : 0));
  // Tallest the page has been, and now: on some phones the system does shrink it by itself
  const [page, setPage] = useState({ width: 0, full: 0, now: 0 });

  useEffect(() => {
    if (!active) return;
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => setKeyboard(endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [active]);

  const onPageLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setPage((current) => ({ width, now: height, full: width === current.width ? Math.max(current.full, height) : height }));
  };

  const space = active && keyboard > 0 ? Math.max(0, keyboard + bottomInset - (page.full - page.now)) : 0;
  return { space, onPageLayout };
}
