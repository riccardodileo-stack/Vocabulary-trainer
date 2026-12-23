// Title of a page that changes it while open ("3 of 10", then "Quiz finished"). The Android header
// keeps the width of the first title and cuts a longer one: there the title is a view of ours, always
// as wide as the room between the back arrow and the button on the right.

import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';

/** Back arrow, button on the right and the margins. */
const SIDES = 160;

function FixedTitle({ title }: { title: string }) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.box, { width: Math.min(width - SIDES, 320) }]}>
      <AppText fixed variant="bodyBold" numberOfLines={1} accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

export function titleOptions(title: string) {
  return Platform.OS === 'android' ? { title, headerTitle: () => <FixedTitle title={title} /> } : { title };
}

const styles = StyleSheet.create({
  // Always as tall as the header, or the title moves up when the button on the right goes away
  box: { height: 48, justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 26 },
});
