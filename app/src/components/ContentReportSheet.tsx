// "Report a problem" (quiz, multiple choice, end of a training, challenge results).
// With several words (end of a round) the user first picks the word, the wrong ones on top.
// - A word the user wrote: "Correct the word" (opens the edit sheet) and, right after a wrong
//   answer, "My answer was right" (counts it as right and adds it to the translations).
// - A word of the built-in list or of a challenge: a reason (wrong translation, my answer was
//   right, wrong example, spelling), optional details, sent to the team (reportContent).
//   Right after an answer in training "my answer was right" also counts the answer as right.

import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { orderForReport, reasonsFor, type ContentItem, type ContentReason } from '@/domain/contentReport';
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
  /** The word(s) the report can be about; null = closed. One word: no choice to make. */
  items: ContentItem[] | null;
  onClose: () => void;
  /** Counts the answer as right (only right after an answer in training). */
  onAcceptAnswer?: () => void;
  /** Opens the edit sheet of an own word. */
  onEdit?: (item: ContentItem) => void;
};

export function ContentReportSheet({ items, ...rest }: Props) {
  // Closed between two reports: every report starts with a clean form
  return items && items.length > 0 ? <ReportSheet items={items} {...rest} /> : null;
}

function ReportSheet({ items, onClose, onAcceptAnswer, onEdit }: Props & { items: ContentItem[] }) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<ContentItem | null>(items.length === 1 ? items[0] : null);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.container, Platform.OS === 'android' && { paddingBottom: insets.bottom + spacing.lg }]}
        keyboardShouldPersistTaps="handled">
        <AppText variant="title" accessibilityRole="header">
          {t.contentReport.title}
        </AppText>

        {chosen ? (
          <ReportForm
            key={`${chosen.term}|${chosen.translation}`}
            item={chosen}
            onClose={onClose}
            onAcceptAnswer={onAcceptAnswer}
            onEdit={onEdit}
            onBack={items.length > 1 ? () => setChosen(null) : undefined}
          />
        ) : (
          <>
            <AppText color="textMuted">{t.contentReport.whichWord}</AppText>
            <Card style={styles.list}>
              {orderForReport(items).map((item, index) => (
                <Pressable
                  key={`${item.term}|${index}`}
                  onPress={() => setChosen(item)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                    pressed && styles.pressed,
                  ]}>
                  <AppText variant="bodyBold">{item.term}</AppText>
                  <AppText variant="small" color="textMuted">
                    → {item.translation}
                  </AppText>
                  {item.given?.trim() ? (
                    <AppText variant="small" color="warning">
                      {t.contentReport.yourAnswer(item.given.trim())}
                    </AppText>
                  ) : null}
                </Pressable>
              ))}
            </Card>
            <Button label={t.common.cancel} tone="secondary" onPress={onClose} />
          </>
        )}
      </ScrollView>
    </Modal>
  );
}

function ReportForm({
  item,
  onClose,
  onAcceptAnswer,
  onEdit,
  onBack,
}: {
  item: ContentItem;
  onClose: () => void;
  onAcceptAnswer?: () => void;
  onEdit?: (item: ContentItem) => void;
  onBack?: () => void;
}) {
  const t = useT();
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
    <>
      <Card>
        <AppText variant="bodyBold">{item.term}</AppText>
        <AppText color="textMuted">→ {item.translation}</AppText>
        {item.given?.trim() ? <AppText color="textMuted">{t.contentReport.yourAnswer(item.given.trim())}</AppText> : null}
      </Card>
      {onBack && !sent ? (
        <AppText color="primary" accessibilityRole="button" onPress={onBack}>
          {t.contentReport.otherWord}
        </AppText>
      ) : null}

      {own ? (
        <>
          <AppText color="textMuted">{t.contentReport.ownHint}</AppText>
          {onEdit && item.wordId ? <Button label={t.contentReport.edit} onPress={() => onEdit(item)} /> : null}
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
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  row: { paddingVertical: spacing.sm, gap: 2 },
  pressed: { opacity: 0.6 },
  close: { marginTop: spacing.sm },
});
