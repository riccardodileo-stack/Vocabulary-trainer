// Settings: a stack inside the settings modal. The main page lists the
// categories; each one opens its own page, sliding in from the right.

import { Stack, router } from 'expo-router';

import { HeaderButton } from '@/components/HeaderButton';
import { useT } from '@/i18n';
import { headerOptions } from '@/navigation/AndroidHeader';

export default function SettingsLayout() {
  const t = useT();

  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', ...headerOptions }}>
      <Stack.Screen
        name="index"
        options={{
          title: t.settings.title,
          // First page of the stack: going back closes the whole settings modal
          headerRight: () => <HeaderButton label={t.settings.done} onPress={() => router.back()} />,
        }}
      />
      <Stack.Screen name="sounds" options={{ title: t.settings.sounds }} />
      <Stack.Screen name="notifications" options={{ title: t.settings.notifications }} />
      <Stack.Screen name="languages" options={{ title: t.settings.languagesCategory }} />
      <Stack.Screen name="goal" options={{ title: t.goal.title }} />
      <Stack.Screen name="account" options={{ title: t.settings.account }} />
      <Stack.Screen name="backup" options={{ title: t.settings.backup }} />
      <Stack.Screen name="import-list" options={{ title: t.importList.title }} />
      <Stack.Screen name="feedback" options={{ title: t.feedback.title }} />
      <Stack.Screen name="blocked" options={{ title: t.safety.blockedUsers }} />
      <Stack.Screen name="credits" options={{ title: t.legal.credits }} />
      {/* Not in a published version, not even through a link */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="debug" options={{ title: t.settings.debug }} />
      </Stack.Protected>
    </Stack>
  );
}
