// Feedback (Settings > "Tell us what you think"): a 1-5 rating, what the user likes, what they
// don't like, problems, and an optional screenshot from the gallery. Everything is optional,
// but something must be there. Sent with services/feedback.ts: saved on the server and mailed
// to the team; app version, system and phone model go along by themselves.

import { router } from 'expo-router';
import { Image } from 'expo-image';
import { SymbolView } from '@/components/SymbolView';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { TextField } from '@/components/TextField';
import { accountProblem } from '@/domain/account';
import { canSendFeedback, EMPTY_FEEDBACK, FEEDBACK_MAX, type FeedbackDraft } from '@/domain/feedback';
import { useT, useUiLanguage } from '@/i18n';
import { pickScreenshot, sendFeedback } from '@/services/feedback';
import { iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';

const STAR = { ios: 'star.fill', android: 'star_rate', web: 'star_rate' } as const;
const STAR_EMPTY = { ios: 'star', android: 'star_outline', web: 'star_outline' } as const;

export default function FeedbackScreen() {
  const t = useT();
  const language = useUiLanguage();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = (field: 'liked' | 'disliked' | 'problems') => (text: string) => setDraft((current) => ({ ...current, [field]: text }));

  const addScreenshot = async () => {
    const uri = await pickScreenshot();
    if (uri) setScreenshot(uri);
  };

  const send = async () => {
    setSending(true);
    setProblem(null);
    try {
      await sendFeedback(draft, screenshot, language);
      setSent(true);
    } catch (error) {
      const text = String((error as { message?: unknown })?.message ?? '');
      const reason = accountProblem(error);
      setProblem(text.includes('too_many_feedback') ? t.feedback.tooMany : reason === 'unknown' ? t.feedback.error : t.account.problems[reason]);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <Screen>
        <Appear from="down">
          <Card tone="primary" style={styles.thanks}>
            <AppText variant="title" accessibilityRole="header">
              {t.feedback.thanksTitle}
            </AppText>
            <AppText>{t.feedback.thanks}</AppText>
          </Card>
        </Appear>
        <Button label={t.settings.done} onPress={() => router.back()} />
        <Button
          label={t.feedback.another}
          tone="secondary"
          onPress={() => {
            setDraft(EMPTY_FEEDBACK);
            setScreenshot(null);
            setSent(false);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppText color="textMuted">{t.feedback.intro}</AppText>

      <Section title={t.feedback.rating}>
        <View style={styles.stars} accessibilityRole="radiogroup">
          {[1, 2, 3, 4, 5].map((value) => {
            const on = draft.rating !== null && value <= draft.rating;
            return (
              <Pressable
                key={value}
                // Tapping the chosen star again removes the rating
                onPress={() => setDraft((current) => ({ ...current, rating: current.rating === value ? null : value }))}
                accessibilityRole="radio"
                accessibilityState={{ selected: draft.rating === value }}
                accessibilityLabel={t.feedback.stars(value)}
                hitSlop={spacing.xs}
                style={styles.star}>
                <SymbolView name={on ? STAR : STAR_EMPTY} size={iconSize.lg} tintColor={on ? colors.gold : colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title={t.feedback.liked}>
        <TextField multiline value={draft.liked} onChangeText={change('liked')} placeholder={t.feedback.likedPlaceholder} maxLength={FEEDBACK_MAX} />
      </Section>
      <Section title={t.feedback.disliked}>
        <TextField multiline value={draft.disliked} onChangeText={change('disliked')} placeholder={t.feedback.dislikedPlaceholder} maxLength={FEEDBACK_MAX} />
      </Section>
      <Section title={t.feedback.problems} hint={t.feedback.problemsHint}>
        <TextField multiline value={draft.problems} onChangeText={change('problems')} placeholder={t.feedback.problemsPlaceholder} maxLength={FEEDBACK_MAX} />
      </Section>

      <Section title={t.feedback.screenshot}>
        {screenshot ? (
          <View style={styles.shotRow}>
            <Image source={{ uri: screenshot }} style={[styles.shot, { borderColor: colors.border }]} contentFit="cover" accessibilityLabel={t.feedback.screenshot} />
            <Button label={t.feedback.removeScreenshot} size="sm" tone="secondary" onPress={() => setScreenshot(null)} />
          </View>
        ) : (
          <Button label={t.feedback.addScreenshot} tone="secondary" onPress={addScreenshot} />
        )}
      </Section>

      {problem ? <AppText color="danger">{problem}</AppText> : null}
      <Button
        label={sending ? t.feedback.sending : t.feedback.send}
        onPress={send}
        disabled={sending || !canSendFeedback(draft, screenshot !== null)}
      />
      <AppText variant="small" color="textMuted">
        {t.feedback.whatIsSent}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', gap: spacing.sm },
  star: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  shotRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  shot: { width: 72, height: 128, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth },
  thanks: { gap: spacing.sm },
});
