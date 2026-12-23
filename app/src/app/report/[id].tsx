// Report a user (friend profile, friend's dictionary, incoming request): a reason, optional
// details and, if wanted, the block too. The report is saved on the server and mailed to the
// team (services/safety.ts); the reported user is not told.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppSwitch } from '@/components/AppSwitch';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OptionList } from '@/components/OptionList';
import { Section } from '@/components/Section';
import { TextField } from '@/components/TextField';
import { accountProblem } from '@/domain/account';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useT } from '@/i18n';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { blockUser, REPORT_REASONS, reportUser, type ReportReason } from '@/services/safety';
import { spacing, useTheme } from '@/theme';

type Params = { id: string; nickname?: string; reason?: ReportReason };

export default function ReportScreen() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<Params>();
  const nickname = params.nickname ?? '';
  const [reason, setReason] = useState<ReportReason>(
    params.reason && REPORT_REASONS.includes(params.reason) ? params.reason : 'nickname'
  );
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    setSending(true);
    setProblem(null);
    try {
      await reportUser(params.id, reason, details);
      if (alsoBlock) {
        await blockUser(params.id);
        refreshFriendCounts();
      }
      setSent(true);
    } catch (error) {
      const text = String((error as { message?: unknown })?.message ?? '');
      setProblem(text.includes('too_many_reports') ? t.safety.tooMany : t.account.problems[accountProblem(error)]);
    } finally {
      setSending(false);
    }
  };

  // After a block the profile behind no longer makes sense: back to the friends list
  const close = () => (sent && alsoBlock ? router.dismissTo('/friends') : router.back());

  return (
    <ScrollView
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
      keyboardShouldPersistTaps="handled">
      <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
        {t.safety.reportTitle(nickname)}
      </AppText>

      {sent ? (
        <Appear from="down">
          <Card tone="primary" style={styles.thanks}>
            <AppText>{t.safety.sent}</AppText>
            {alsoBlock ? <AppText color="textMuted">{t.safety.blocked(nickname)}</AppText> : null}
          </Card>
        </Appear>
      ) : (
        <>
          <AppText color="textMuted">{t.safety.reportIntro}</AppText>
          <OptionList
            options={REPORT_REASONS.map((value) => ({ value, label: t.safety.reasons[value] }))}
            value={reason}
            onChange={setReason}
          />
          <Section title={t.safety.details}>
            <TextField multiline value={details} onChangeText={setDetails} maxLength={1000} />
          </Section>
          <View style={styles.switchRow}>
            <AppText style={styles.switchLabel}>{t.safety.alsoBlock}</AppText>
            <AppSwitch value={alsoBlock} onValueChange={setAlsoBlock} accessibilityLabel={t.safety.alsoBlock} />
          </View>
          {problem ? <AppText color="danger">{problem}</AppText> : null}
          <Button label={sending ? t.safety.sending : t.safety.send} tone="danger" onPress={send} disabled={sending} />
        </>
      )}
      <Button label={sent ? t.settings.done : t.common.cancel} tone="secondary" onPress={close} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  thanks: { gap: spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchLabel: { flex: 1 },
});
