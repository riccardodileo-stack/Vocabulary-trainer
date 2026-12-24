// Errors of the app on the users' phones, sent to the server (report_app_error, migration
// 20261222190100_app_errors.sql on the `server` branch), which mails the team the new ones every
// night. Only what broke, on which screen and on which version: not who, not which words.
// Saved on the phone first: an error may close the app, or happen offline or before signing in;
// it leaves at the next chance (flushErrors). In development nothing is sent: Metro shows them.
// Only JavaScript errors: a crash of the native part doesn't pass here (it needs a service like
// Sentry in our own build, see README "Errori").

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { cutText } from '@/domain/limits';

import { supabase } from './supabase';

const STORAGE_KEY = 'app-errors';
/** Waiting to be sent at most: with an error at every render the first ones say it all. */
const MAX_WAITING = 10;

type ErrorReport = {
  message: string;
  stack: string | null;
  place: string;
  fatal: boolean;
  appVersion: string | null;
  update: string | null;
  platform: string;
  osVersion: string;
};

let place = '';
/** The same error counts once per opening of the app. */
const seen = new Set<string>();
/** One storage operation at a time. */
let queue: Promise<unknown> = Promise.resolve();

/** The screen the user is on, as the route of its file ("challenge/[id]", no ids). */
export function setErrorPlace(route: string) {
  place = route;
}

function inOrder<T>(task: () => Promise<T>): Promise<T | undefined> {
  const next = queue.then(task).catch(() => undefined);
  queue = next;
  return next;
}

async function readWaiting(): Promise<ErrorReport[]> {
  const saved: unknown = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]');
  return Array.isArray(saved) ? (saved as ErrorReport[]) : [];
}

/** Saves an error and tries to send it. Never throws. */
export function captureError(error: unknown, fatal: boolean, isDev = __DEV__): Promise<unknown> {
  if (isDev) return Promise.resolve();
  const known = error instanceof Error ? error : new Error(String(error));
  const message = cutText(`${known.name}: ${known.message}`, 300);
  const key = `${place}|${message}`;
  if (seen.has(key)) return Promise.resolve();
  seen.add(key);
  const report: ErrorReport = {
    message,
    stack: known.stack?.slice(0, 4000) ?? null,
    place,
    fatal,
    appVersion: Constants.expoConfig?.version ?? null,
    update: (Constants.manifest2 as { id?: string } | null)?.id ?? null,
    platform: Platform.OS,
    osVersion: Device.osVersion ?? String(Platform.Version ?? ''),
  };
  inOrder(async () => {
    const waiting = await readWaiting();
    if (waiting.length < MAX_WAITING) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...waiting, report]));
  });
  return flushErrors();
}

/** Sends the errors waiting on the phone. Without network or account they stay for the next time. */
export function flushErrors(): Promise<unknown> {
  return inOrder(async () => {
    const waiting = await readWaiting();
    if (waiting.length === 0) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    let sent = 0;
    for (const report of waiting) {
      const { error } = await supabase.rpc('report_app_error', { p_error: report });
      if (error) break;
      sent += 1;
    }
    if (sent > 0) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(waiting.slice(sent)));
  });
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsType = { getGlobalHandler: () => GlobalHandler; setGlobalHandler: (handler: GlobalHandler) => void };

/** Errors outside the screens (a tap, a timer): saved, then handled as before. Once, at start. */
export function installErrorReports() {
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsType }).ErrorUtils;
  if (!utils || __DEV__) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    // A fatal error closes the app: the moment to write it down (it leaves at the next opening)
    const saved = captureError(error, isFatal === true);
    if (isFatal) {
      Promise.race([saved, new Promise((resolve) => setTimeout(resolve, 1500))]).finally(() => previous(error, isFatal));
    } else {
      previous(error, isFatal);
    }
  });
}
