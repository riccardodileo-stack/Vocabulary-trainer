// Keeps the reminders of the next days in line with what the user did (domain/reminderPlan.ts):
// silent on a day already trained, with the right number of words, a warning when the streak is
// about to end. Prepared again after a training, a change of settings or language, and when the
// app comes back; removed when the reminder is off. Mounted once in the root layout.

import { getPermissionsAsync } from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { planReminders, type ReminderMessage } from '@/domain/reminderPlan';
import { belongsToPair } from '@/domain/word';
import { onForeground } from '@/hooks/foreground';
import { useT } from '@/i18n';
import { cancelReminders, scheduleReminders } from '@/services/reminders';
import { useActivityStore } from '@/store/activityStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';

/** Wait after a change, so a quiz prepares them once and not at every answer. */
const DELAY_MS = 1500;

/** `ready`: the saved data is loaded (before that the defaults would cancel the reminders). */
export function useReminderSync(ready: boolean) {
  const t = useT();

  useEffect(() => {
    // Local notifications don't exist on the web
    if (Platform.OS === 'web' || !ready) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // One update at a time, and only when something changed
    let pending: Promise<unknown> = Promise.resolve();
    let scheduled: string | null = null;

    const text = (message: ReminderMessage) => {
      switch (message.kind) {
        case 'streak':
          return { title: t.reminder.streakTitle, body: t.reminder.streakBody(message.days) };
        case 'words':
          return { title: t.reminder.title, body: t.reminder.wordsBody(message.count) };
        default:
          return { title: t.reminder.dailyTitle, body: t.reminder.dailyBody };
      }
    };

    const sync = async () => {
      if (cancelled) return;
      const { reminderEnabled, reminderTime, dailyGoal, studyLanguage, nativeLanguage } = useSettingsStore.getState();
      if (!reminderEnabled) {
        if (scheduled !== '') await cancelReminders();
        scheduled = '';
        return;
      }
      const { days, bonusSaveDays } = useActivityStore.getState();
      const pair = { source: studyLanguage, target: nativeLanguage };
      const reminders = planReminders({
        now: new Date(),
        minutes: reminderTime,
        days,
        bonusDays: bonusSaveDays,
        words: useWordStore.getState().words.filter((word) => belongsToPair(word, pair)),
        goal: dailyGoal,
      }).map(({ at, message }) => ({ at, ...text(message) }));
      const key = JSON.stringify(reminders);
      if (key === scheduled) return;
      // Permission is asked when the user turns the reminder on, never here
      const { granted } = await getPermissionsAsync();
      if (!granted || cancelled) return;
      await scheduleReminders(reminders, t.reminder.channel);
      scheduled = key;
    };

    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        pending = pending.then(sync).catch((error) => console.warn('Reminder error:', error));
      }, DELAY_MS);
    };

    later();
    const stops = [
      useSettingsStore.subscribe(later),
      useActivityStore.subscribe(later),
      useWordStore.subscribe((state, previous) => {
        if (state.words !== previous.words) later();
      }),
      onForeground(later),
    ];
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stops.forEach((stop) => stop());
    };
  }, [ready, t]);
}
