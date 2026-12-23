// Bottom tab bar on iOS: the system one. Android and the web have ours (_layout.tsx): a new tab goes
// in both. Each Trigger name matches a route in this folder.

import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/i18n';
import { useChallengeStore } from '@/store/challengeStore';
import { useProfileStore } from '@/store/profileStore';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const t = useT();
  const { colors } = useTheme();
  // Challenges waiting for the user: a badge on their tab
  const myTurn = useChallengeStore((state) => state.myTurn);
  // Friend requests to answer: a badge on the profile tab
  const requests = useProfileStore((state) => state.incomingRequests);

  return (
    <NativeTabs tintColor={colors.primary}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.tabs.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="words">
        <NativeTabs.Trigger.Label>{t.tabs.words}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="train">
        <NativeTabs.Trigger.Label>{t.tabs.train}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="target" md="target" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="challenges">
        <NativeTabs.Trigger.Label>{t.tabs.challenges}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'trophy', selected: 'trophy.fill' }} md="emoji_events" />
        {/* Only with challenges waiting: a hidden badge still showed "0" on some phones */}
        {myTurn > 0 ? <NativeTabs.Trigger.Badge>{String(myTurn)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{t.tabs.profile}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
        {requests > 0 ? <NativeTabs.Trigger.Badge>{String(requests)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
