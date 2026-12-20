// "Report a problem" after a quiz answer (quiz, multiple choice, challenge results).
// - A word the user wrote: "Correct the word" (opens the edit sheet) and, after a wrong answer,
//   "My answer was right" (counts it as right and adds it to the translations).
// - A word of the built-in list or of a challenge: a reason (wrong translation, my answer was
//   right, wrong example, spelling), optional details, sent to the team (reportContent).
//   In training "my answer was right" also counts the answer as right; in challenges it doesn't.

import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { reasonsFor, type ContentItem, type ContentReason } from '@/domain/contentReport';
import { accountProblem } from '@/domain/account';
import { useT } from '@/i18n';
import { reportContent } from '@/services/safety';
import { spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { OptionList } from './OptionList';
import { Section } from './Section';
import { TextField } from './TextField';

type Props = {
  item: ContentItem | null;
  onClose: () => void;
  /** Counts the answer as right (training only). Absent: the answer can't be changed. */
  onAcceptAnswer?: () => void;
  /** Opens the word's edit sheet (own words only). */
  onEdit?: () => void;
};

export function ContentReportSheet({ item, ...rest }: Props) {
  // Closed between two reports: every report starts with a clean form
  return item ? <ReportForm item={item} {...rest} /> : null;
}

function ReportForm({ item, onClose, onAcceptAnswer, onEdit }: Props & { item: ContentItem }) {
  const t = useT();
  const { colors } = useTheme();
  const [reason, setReason] = useState<ContentReason>('translation');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const own = item.origin === 'own';
  const canAccept = !!onAcceptAnswer && !!item.given?.trim();

  const send = async () => {
    setSending(true);
    setProblem(null);
    try {
      await reportContent(item, reason, details);
      if (reason === 'my_answer') {
        onAcceptAnswer?.();
      }
      setSent(true);
    } catch (error) {
      setProblem(t.account.problems[accountProblem(error)]);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <AppText variant="title" accessibilityRole="header">
          {t.contentReport.title}
        </AppText>
        <Card>
          <AppText variant="bodyBold">{item.term}</AppText>
          <AppText color="textMuted">→ {item.translation}</AppText>
          {item.given?.trim() ? <AppText color="textMuted">{t.contentReport.yourAnswer(item.given.trim())}</AppText> : null}
        </Card>

        {own ? (
          <>
            <AppText color="textMuted">{t.contentReport.ownHint}</AppText>
            {onEdit ? <Button label={t.contentReport.edit} onPress={onEdit} /> : null}
            {canAccept ? (
              <Button
                label={t.contentReport.accept}
                tone="secondary"
                onPress={() => {
                  onAcceptAnswer?.();
                  onClose();
                }}
              />
            ) : null}
          </>
        ) : sent ? (
          <Card tone="primary">
            <AppText>{t.contentReport.sent}</AppText>
            {reason === 'my_answer' && canAccept ? <AppText color="textMuted">{t.contentReport.accepted}</AppText> : null}
          </Card>
        ) : (
          <>
            <AppText color="textMuted">{t.contentReport.intro}</AppText>
            <OptionList
              options={reasonsFor(item).map((value) => ({
                value,
                label: value === 'my_answer' && canAccept ? t.contentReport.reasonsAccept.my_answer : t.contentReport.reasons[value],
              }))}
              value={reason}
              onChange={setReason}
            />
            <Section title={t.contentReport.details}>
              <TextField
                multiline
                value={details}
                onChangeText={setDetails}
                placeholder={t.contentReport.detailsPlaceholder}
                maxLength={1000}
              />
            </Section>
            {problem ? <AppText color="danger">{problem}</AppText> : null}
            <Button label={sending ? t.contentReport.sending : t.contentReport.send} onPress={send} disabled={sending} />
          </>
        )}
        <View style={styles.close}>
          <Button label={sent ? t.settings.done : t.common.cancel} tone="secondary" onPress={onClose} />
        </View>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  close: { marginTop: spacing.sm },
});
