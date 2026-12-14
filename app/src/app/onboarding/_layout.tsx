// First launch (only while the setup isn't done, see app/_layout.tsx): Goricheco's hello, then
// the questions (language to learn, own language, level, topics) and the first words. After it
// comes the account (welcome screens) or, already signed in, the app with the guided tour.

import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', title: '' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
