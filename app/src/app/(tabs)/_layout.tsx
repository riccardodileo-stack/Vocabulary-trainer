// The tabs on Android and the web, with our floating bar (components/FloatingTabBar.tsx). iOS keeps
// the system bar: _layout.ios.tsx. A new tab goes in both.

import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingTabBar, floatingTabBarSpace } from '@/components/FloatingTabBar';
import { useT } from '@/i18n';
import { TabBarSpace } from '@/navigation/tabBarSpace';
import { useChallengeStore } from '@/store/challengeStore';
import { useProfileStore } from '@/store/profileStore';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Challenges waiting for the user and friend requests to answer: badges on their tabs
  const myTurn = useChallengeStore((state) => state.myTurn);
  const requests = useProfileStore((state) => state.incomingRequests);

  return (
    <TabBarSpace.Provider value={floatingTabBarSpace(insets.bottom)}>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        // A hidden tab stops working in the background: lighter on old phones
        screenOptions={{ headerShown: false, freezeOnBlur: true, sceneStyle: { backgroundColor: colors.background } }}>
        <Tabs.Screen name="index" options={{ title: t.tabs.home }} />
        <Tabs.Screen name="words" options={{ title: t.tabs.words }} />
        <Tabs.Screen name="train" options={{ title: t.tabs.train }} />
        <Tabs.Screen name="challenges" options={{ title: t.tabs.challenges, tabBarBadge: myTurn || undefined }} />
        <Tabs.Screen name="profile" options={{ title: t.tabs.profile, tabBarBadge: requests || undefined }} />
      </Tabs>
    </TabBarSpace.Provider>
  );
}
