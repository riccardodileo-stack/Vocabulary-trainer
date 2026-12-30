// "I am at least 14 years old": required to create an account (in Italy 14 is the age to
// consent alone to the use of personal data; under it a parent must agree).

import { StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { spacing } from '@/theme';

import { AppSwitch } from './AppSwitch';
import { AppText } from './AppText';
import { LegalLinks } from './LegalLinks';

export function AgeConfirm({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const t = useT();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {/* The words work too: it is the last thing between the user and the app */}
        <AppText style={styles.label} onPress={() => onChange(!value)} suppressHighlighting accessible={false}>
          {t.safety.ageConfirm}
        </AppText>
        <AppSwitch value={value} onValueChange={onChange} accessibilityLabel={t.safety.ageConfirm} />
      </View>
      <AppText variant="small" color="textMuted">
        {t.safety.ageHint}
      </AppText>
      <LegalLinks />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { flex: 1 },
});
