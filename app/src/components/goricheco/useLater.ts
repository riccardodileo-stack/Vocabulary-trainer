// Android: the page of the living Goricheco is heavy to start. It waits for the screen to be open, so
// the tab (or the page) changes at once; meanwhile there is its picture.

import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

const WAIT_MS = 700;

export function useLater(): boolean {
  const [later, setLater] = useState(Platform.OS !== 'android');

  useEffect(() => {
    if (later) return;
    const timer = setTimeout(() => setLater(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, [later]);

  return later;
}
