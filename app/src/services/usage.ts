// Sends the anonymous usage statistics (report_usage, migration 20261223170000_usage_stats.sql on
// the `server` branch). The code that tells installs apart is random and used only here: it is not
// linked to the account, the nickname or the install id of the version report. Off with the switch
// in the settings; nothing is kept in development or on the web.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { activate, count, deactivate, EMPTY_USAGE, restart, type UsageAction, type UsageState } from '@/domain/usage';

import { supabase } from './supabase';

const STATE_KEY = 'usage-state';
const ID_KEY = 'usage-id';

let state: UsageState | null = null;
/** One change at a time: events arrive while storage and server are still busy. */
let queue: Promise<unknown> = Promise.resolve();

function randomId(): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function inTurn(task: () => Promise<void>): Promise<void> {
  const next = queue.then(task).catch(() => undefined);
  queue = next;
  return next;
}

async function load(): Promise<UsageState> {
  if (state) return state;
  const saved = await AsyncStorage.getItem(STATE_KEY);
  state = saved ? restart(JSON.parse(saved) as UsageState) : EMPTY_USAGE;
  return state;
}

async function save(next: UsageState) {
  state = next;
  await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next));
}

async function send() {
  const current = await load();
  const sessions = [...current.pending, ...(current.current ? [current.current] : [])];
  if (sessions.length === 0) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  let anon = await AsyncStorage.getItem(ID_KEY);
  if (!anon) {
    anon = randomId();
    await AsyncStorage.setItem(ID_KEY, anon);
  }
  const { error } = await supabase.rpc('report_usage', {
    p_usage: {
      anon,
      platform: Platform.OS,
      appVersion: Constants.expoConfig?.version ?? null,
      // Everybody is on the free plan until subscriptions exist
      plan: 'free',
      sessions,
    },
  });
  if (!error) await save({ ...current, pending: [] });
}

const off = (isDev: boolean) => isDev || Platform.OS === 'web';

export function usageForeground(isDev = __DEV__): Promise<void> {
  if (off(isDev)) return Promise.resolve();
  return inTurn(async () => {
    await save(activate(await load(), Date.now(), randomId()));
    await send();
  });
}

export function usageBackground(isDev = __DEV__): Promise<void> {
  if (off(isDev)) return Promise.resolve();
  const now = Date.now();
  return inTurn(async () => {
    await save(deactivate(await load(), now));
    await send();
  });
}

export function countUsage(action: UsageAction, isDev = __DEV__): Promise<void> {
  if (off(isDev)) return Promise.resolve();
  return inTurn(async () => {
    // Nothing open (switch off, or no account yet): nothing to count
    const current = await load();
    if (current.current && current.activeSince !== null) await save(count(current, action));
  });
}

/** The switch was turned off: forget what is on the phone, the random code included. */
export function clearUsage(): Promise<void> {
  return inTurn(async () => {
    state = EMPTY_USAGE;
    await AsyncStorage.removeItem(STATE_KEY);
    await AsyncStorage.removeItem(ID_KEY);
  });
}
