// Daily reminder: local notifications at the time chosen in the settings, one per day for the
// next two weeks, each with its own words. They need no server and work in Expo Go.
//
// What they say and when is decided by domain/reminderPlan.ts and hooks/useReminderSync.ts:
// this file only talks to the OS.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'daily-reminder';

/** Show the reminder even when the app is open. Call once at startup. */
export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** The channel of the reminders in the settings of Android, with its name in the language of the app. */
async function prepareChannel(name: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name,
    // eslint-disable-next-line import/namespace -- re-exported with `export *`, the lint rule can't follow it
    importance: Notifications.AndroidImportance.DEFAULT,
  }).catch((error) => {
    // Expo Go of SDK 58 fails here on Android, whatever the options. The reminders arrive anyway,
    // on the default channel: the failure must not stop the switch from turning on
    console.warn('Notification channel error:', error);
  });
}

/** Asks for permission if needed. Returns false if the user refused. */
export async function ensureNotificationPermission(channelName: string): Promise<boolean> {
  // On Android 13+ the permission prompt appears only once a channel exists
  await prepareChannel(channelName);

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }
  if (!current.canAskAgain) {
    return false;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export type ScheduledReminder = { at: Date; title: string; body: string };

/** Replaces the reminders waiting on the phone with these (one per day, domain/reminderPlan.ts). */
export async function scheduleReminders(reminders: ScheduledReminder[], channelName: string): Promise<void> {
  // Also here: the permission may come from before, and the name follows the language
  await prepareChannel(channelName);
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { at, title, body } of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
      },
    });
  }
}

export async function cancelReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** "20:00" */
export function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** DEBUG: a notification in a few seconds, on the same channel. The waiting reminders stay. */
export async function sendTestReminder(title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + 5000),
      channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
    },
  });
}
