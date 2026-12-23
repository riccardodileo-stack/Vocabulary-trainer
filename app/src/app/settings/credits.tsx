// Settings > Credits and licences: the data the app uses (some licences ask to credit them,
// CC BY-SA also asks to say what was changed), our own images and sounds, the libraries.

import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { DATA_CREDITS, LIBRARIES, OPEN_DATA_URL } from '@/content/legal';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';

const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => undefined);

export default function CreditsScreen() {
  const t = useT();
  const { colors } = useTheme();
  const divider = { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth };

  return (
    <Screen>
      <Section title={t.legal.dataTitle} hint={t.legal.dataHint}>
        <Card style={styles.list}>
          {DATA_CREDITS.map((credit, index) => (
            <View key={credit.name} style={[styles.item, index > 0 && divider]}>
              <AppText color="primary" onPress={() => open(credit.url)} accessibilityRole="link">
                {credit.name}
              </AppText>
              <AppText variant="small" color="textMuted">
                {t.legal.uses[credit.use]}
              </AppText>
              <AppText variant="small" color="primary" onPress={() => open(credit.licenseUrl)} accessibilityRole="link">
                {credit.license === 'API' ? t.legal.apiTerms : t.legal.license(credit.license)}
              </AppText>
            </View>
          ))}
        </Card>
        {OPEN_DATA_URL ? (
          <AppText variant="small" color="primary" onPress={() => open(OPEN_DATA_URL)} accessibilityRole="link">
            {t.legal.openData}
          </AppText>
        ) : null}
      </Section>

      <Section title={t.legal.artTitle}>
        <Card style={styles.list}>
          {[t.legal.avatars, t.legal.mascot, t.legal.sounds, t.legal.icons, t.legal.fonts, t.legal.flags].map((text, index) => (
            <AppText key={text} style={[styles.item, index > 0 && divider]}>
              {text}
            </AppText>
          ))}
        </Card>
      </Section>

      <Section title={t.legal.librariesTitle} hint={t.legal.librariesHint}>
        <Card style={styles.list}>
          {LIBRARIES.map((name, index) => (
            <AppText key={name} style={[styles.item, index > 0 && divider]}>
              {name}
            </AppText>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.xs },
  item: { paddingVertical: spacing.sm, gap: 2 },
});
