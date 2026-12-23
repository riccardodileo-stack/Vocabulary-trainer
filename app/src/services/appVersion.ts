// Tells the server which version of the app is in use on this phone (report_app_version, migration
// 20261223150000_app_versions.sql on the `server` branch): which update, when it was published,
// iPhone or Android and its system version. The server notes the first and the last opening of each
// version, so the team knows who still has an old one. Nothing is sent in development or on the web.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { supabase } from './supabase';

/** A random number that tells the user's phones apart: it says nothing about the phone. */
const INSTALL_KEY = 'install-id';
/** Coming back to the app again and again counts as one opening. */
const REPORT_EVERY_MS = 60 * 60 * 1000;

let reported: { userId: string; at: number } | null = null;

function randomId(): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

async function installId(): Promise<string> {
  const saved = await AsyncStorage.getItem(INSTALL_KEY);
  if (saved) return saved;
  const made = randomId();
  await AsyncStorage.setItem(INSTALL_KEY, made);
  return made;
}

/** Never throws: offline it is tried again at the next opening. */
export async function reportAppVersion(isDev = __DEV__): Promise<void> {
  if (isDev || Platform.OS === 'web') return;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    if (reported?.userId === userId && Date.now() - reported.at < REPORT_EVERY_MS) return;
    // The update downloaded from EAS (Expo Go included); without it, the version inside the build
    const update = Constants.manifest2 as { id?: string; createdAt?: string } | null;
    const { error } = await supabase.rpc('report_app_version', {
      p_version: {
        install: await installId(),
        update: update?.id ?? null,
        publishedAt: update?.createdAt ?? null,
        appVersion: Constants.expoConfig?.version ?? null,
        platform: Platform.OS,
        osVersion: Device.osVersion ?? String(Platform.Version ?? ''),
      },
    });
    if (!error) reported = { userId, at: Date.now() };
  } catch {
    // Next time
  }
}
