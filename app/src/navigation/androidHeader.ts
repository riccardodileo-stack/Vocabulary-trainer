// Titles of the headers on Android: by default they are big and grow with the text size of the
// phone, and the longer ones were cut. Here they have our sizes and grow 10% at most.

import { PixelRatio, Platform } from 'react-native';

const MAX_GROWTH = 1.1;
const scale = PixelRatio.getFontScale();

/** The size to ask for: the system multiplies it by the text size of the phone. */
const sizeOf = (size: number) => (size * Math.min(scale, MAX_GROWTH)) / scale;

const header = (size: number) => (Platform.OS === 'android' ? { headerTitleStyle: { fontSize: sizeOf(size), fontWeight: '600' as const } } : {});

/** Pages with the back arrow. */
export const pageHeader = header(18.5);
/** First pages of the tabs. */
export const tabHeader = header(23);
