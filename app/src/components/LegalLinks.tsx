// "By continuing you accept the Terms…" under the account creation, with links to the pages
// published on the web (content/legal.ts). Nothing is shown while they aren't published.

import * as WebBrowser from 'expo-web-browser';
import { StyleSheet } from 'react-native';

import { LEGAL_URLS, type LegalPage } from '@/content/legal';
import { useT } from '@/i18n';

import { AppText } from './AppText';

export function openLegalPage(page: LegalPage) {
  const url = LEGAL_URLS[page];
  if (url) WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

export function LegalLinks() {
  const t = useT();
  if (!LEGAL_URLS.terms || !LEGAL_URLS.privacy) return null;

  return (
    <AppText variant="small" color="textMuted">
      {t.legal.acceptBefore}
      <AppText variant="small" color="primary" style={styles.link} onPress={() => openLegalPage('terms')} accessibilityRole="link">
        {t.legal.terms}
      </AppText>
      {t.legal.acceptMiddle}
      <AppText variant="small" color="primary" style={styles.link} onPress={() => openLegalPage('privacy')} accessibilityRole="link">
        {t.legal.privacy}
      </AppText>
      .
    </AppText>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
});
