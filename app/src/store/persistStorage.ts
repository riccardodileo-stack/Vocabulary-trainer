// Where the stores are saved on the device: one entry of AsyncStorage each, written whole at every
// change. Fine for small data; the words have a database of their own (wordStorage.ts).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const persistStorage = createJSONStorage(() => AsyncStorage);
