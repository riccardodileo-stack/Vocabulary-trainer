// The challenges whose ending (victory, defeat, draw) was already celebrated with sound and
// confetti on this phone: the next times the page opens without them. AsyncStorage
// `celebrated-challenges`, the last 200 ids.

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'celebrated-challenges';
const MAX = 200;

/** True the first time it is asked for this challenge, false afterwards. */
export async function firstCelebration(id: string): Promise<boolean> {
  try {
    const text = await AsyncStorage.getItem(KEY);
    const ids: string[] = text ? JSON.parse(text) : [];
    if (ids.includes(id)) return false;
    await AsyncStorage.setItem(KEY, JSON.stringify([...ids, id].slice(-MAX)));
    return true;
  } catch {
    return false;
  }
}
