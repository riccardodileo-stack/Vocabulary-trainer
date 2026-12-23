// Sheet opened by "Sort" in the dictionary: one order for the section it comes from (param `section`).
// A tap chooses and closes.

import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { OptionList } from '@/components/OptionList';
import { ORDERS, type BrowseSection } from '@/domain/wordBrowse';
import { useT } from '@/i18n';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { useBrowseStore } from '@/store/browseStore';
import { spacing, useTheme } from '@/theme';

export default function WordOrderSheet() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const section: BrowseSection = params.section === 'mistakes' ? 'mistakes' : 'all';
  const order = useBrowseStore((state) => state.orders[section]);

  return (
    <ScrollView
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
      contentInsetAdjustmentBehavior="automatic">
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {t.words.orderTitle}
      </AppText>
      <OptionList
        options={ORDERS[section].map((value) => ({ value, label: t.words.orders[value] }))}
        value={order}
        onChange={(value) => {
          useBrowseStore.getState().setOrder(section, value);
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingTop: spacing.xl, gap: spacing.xl },
  title: { textAlign: 'center' },
});
