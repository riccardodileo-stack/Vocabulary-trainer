// Old or modest Android phones: the app gives up what costs most to draw and is seen least.
// Today that is the living Goricheco (a page of its own for each one, drawn again at every frame),
// replaced by its picture in the same pose.

import * as Device from 'expo-device';
import { Platform } from 'react-native';

/** A phone sold with 4 GB says a little less than that; the ones with 6 or more keep everything. */
const MODEST_MEMORY = 4.5 * 1024 ** 3;
/** Android 10. */
const RECENT_ANDROID = 29;

export const LIGHT_GRAPHICS =
  Platform.OS === 'android' && ((Device.totalMemory ?? Infinity) < MODEST_MEMORY || Number(Platform.Version) < RECENT_ANDROID);
