// "Shall I remind you tomorrow?", at the end of a training: the moment the user has just seen
// what the reminder is for. Once only, and never when it is already on: later it can be turned
// on in Settings. The permission of the phone is asked only after "Yes".

import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { showDialog } from '@/services/dialog';
import { ensureNotificationPermission, formatTime } from '@/services/reminders';
import { useSettingsStore } from '@/store/settingsStore';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

export function ReminderOffer() {
  const t = useT();
  const time = formatTime(useSettingsStore((state) => state.reminderTime));
  const [visible, setVisible] = useState(() => {
    const { reminderEnabled, reminderOffered } = useSettingsStore.getState();
    return Platform.OS !== 'web' && !reminderEnabled && !reminderOffered;
  });
  const [accepted, setAccepted] = useState(false);

  if (!visible) return null;

  const close = () => {
    useSettingsStore.getState().setReminderOffered();
    setVisible(false);
  };

  const accept = async () => {
    const granted = await ensureNotificationPermission().catch(() => false);
    const settings = useSettingsStore.getState();
    settings.setReminderOffered();
    if (granted) {
      settings.setReminderEnabled(true);
      setAccepted(true);
    } else {
      setVisible(false);
      showDialog(t.settings.notificationsDenied);
    }
  };

  return (
    <Card>
      {accepted ? (
        <AppText>{t.reminderOffer.done(time)}</AppText>
      ) : (
        <>
          <AppText variant="bodyBold">{t.reminderOffer.title}</AppText>
          <AppText variant="small" color="textMuted">
            {t.reminderOffer.body(time)}
          </AppText>
          <View style={styles.actions}>
            <Button label={t.reminderOffer.yes} size="sm" onPress={accept} />
            <Button label={t.reminderOffer.no} size="sm" tone="secondary" onPress={close} />
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
