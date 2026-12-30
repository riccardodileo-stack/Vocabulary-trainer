// Root of the app: loads saved data, applies the theme and declares
// the top-level screens (the first-launch questions until they are done, app/onboarding/; the welcome screens without an account; with one the tab bar, the settings, the language sheet, the
// medal sheet, the medals-per-level sheet, the streak sheet, the friends sheet and a friend's profile). It also mounts the tracker that
// dates the medal levels and keeps the streak and the summary friends see on the server up to date.
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { HeaderButton } from '@/components/HeaderButton';
import { MedalCelebration } from '@/components/MedalCelebration';
import { ModerationNotice } from '@/components/ModerationNotice';
import { StreakCelebration } from '@/components/StreakCelebration';
import { TourOverlay } from '@/components/tour/TourOverlay';
import { AppDialog } from '@/components/AppDialog';
import { AchievementTracker } from '@/hooks/useAchievements';
import { useAccountSession } from '@/hooks/useAccountSession';
import { useChallengeRealtime } from '@/hooks/useChallengeRealtime';
import { useChallengeSync } from '@/hooks/useChallengeSync';
import { useOnboardingCheck, useSectionTours, useTourAutoStart } from '@/hooks/useOnboarding';
import { useProfileStatsSync } from '@/hooks/useProfileStatsSync';
import { useProgressSync } from '@/hooks/useProgressSync';
import { useUsageStats } from '@/hooks/useUsageStats';
import { useVersionReport } from '@/hooks/useVersionReport';
import { useReminderSync } from '@/hooks/useReminderSync';
import { useServerTopicCheck } from '@/hooks/useServerTopicCheck';
import { useStreakSync } from '@/hooks/useStreakSync';
import { useWordSync } from '@/hooks/useWordSync';
import { useWordKindCheck } from '@/hooks/useWordKindCheck';
import { useT } from '@/i18n';
import { headerOptions } from '@/navigation/AndroidHeader';
import { AndroidSheet, SHEET_RADIUS, sheetContent, sheetHeights } from '@/navigation/AndroidSheet';
import { flushErrors, installErrorReports, setErrorPlace } from '@/services/errorReports';
import { configureNotifications } from '@/services/reminders';
import { useAccountStore } from '@/store/accountStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useProfileStore } from '@/store/profileStore';
import { useStoresHydrated } from '@/store/useStoresHydrated';
import { appFontsLoaded, LookProvider, useApplyThemePreference, useCurrentLook } from '@/theme';

SplashScreen.preventAutoHideAsync();
installErrorReports();

/** A screen that breaks shows this instead of a white page, and the team knows about it. */
export { ErrorScreen as ErrorBoundary } from '@/components/ErrorScreen';

if (Platform.OS !== 'web') {
  configureNotifications();
}

function useNavigationTheme({ scheme, colors }: ReturnType<typeof useCurrentLook>) {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };
}

export default function RootLayout() {
  const hydrated = useStoresHydrated();
  const look = useCurrentLook();
  const navigationTheme = useNavigationTheme(look);
  const [fonts, setFonts] = useState(false);
  useEffect(() => void appFontsLoaded.then(() => setFonts(true)), []);
  const t = useT();
  const account = useAccountStore((state) => state.status);
  // The app needs an account (guest or registered); without one only the welcome screens exist
  const signedIn = account === 'ready';

  useApplyThemePreference();
  // The window behind everything: white by default, it flashed when the settings opened or closed
  const background = navigationTheme.colors.background;
  useEffect(() => {
    if (Platform.OS !== 'web') SystemUI.setBackgroundColorAsync(background).catch(() => undefined);
  }, [background]);
  useAccountSession(hydrated);
  useReminderSync(hydrated);
  // Kinds of word guessed offline are checked on Wiktionary in the background
  useWordKindCheck(hydrated);
  // Meanings left without topics on the phone are asked to the server in the background
  useServerTopicCheck(hydrated);
  // The streak (current, record, saves) is copied to the server
  useStreakSync(hydrated && signedIn);
  // The summary friends see in the user's profile (languages, medals, learned words)
  useProfileStatsSync(hydrated && signedIn);
  // Challenges: the badge on their tab, wins and the save won with 5 wins
  useChallengeSync(hydrated && signedIn);
  // And in real time while the app is open (the friend plays: lists and pages update)
  const userId = useProfileStore((state) => state.userId);
  useChallengeRealtime(hydrated && signedIn ? userId : null);
  // The vocabulary on the server: same words on another phone, friends can browse them
  useWordSync(hydrated && signedIn);
  // Streak, medals' dates and known words on the server: a new phone gets them back
  useProgressSync(hydrated && signedIn);
  useVersionReport(hydrated && signedIn);

  // For the reports of errors: which screen, and send the ones left from the last time
  const route = useSegments().join('/');
  useEffect(() => setErrorPlace(route), [route]);
  // Anonymous usage statistics: time in the app and what gets opened
  useUsageStats(hydrated && signedIn, route);
  useEffect(() => {
    if (signedIn) flushErrors();
  }, [signedIn]);

  const loaded = hydrated && account !== 'loading';
  // First launch: the questions and the first words (null = being decided, see useOnboardingCheck)
  const setupDone = useOnboardingStore((state) => state.setupDone);
  useOnboardingCheck(loaded, signedIn);
  const ready = loaded && fonts && setupDone !== null;
  // The guided tour starts by itself the first time the app is open after the setup
  useTourAutoStart(ready && setupDone === true && signedIn);
  // The other sections explain themselves the first time they are opened
  useSectionTours(ready && setupDone === true && signedIn);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <LookProvider look={look}>
    <ThemeProvider value={navigationTheme}>
      {/* Its color is what shows for a moment while a page opens or closes on Android */}
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: navigationTheme.colors.background }}>
      {/* Clock and battery: outside Expo Go Android draws them white even on a light page */}
      {Platform.OS === 'android' ? <StatusBar style={look.scheme === 'dark' ? 'light' : 'dark'} /> : null}
      <AchievementTracker />
      <ModerationNotice />
      {signedIn && setupDone ? <StreakCelebration /> : null}
      {signedIn && setupDone ? <MedalCelebration /> : null}
      {/* Back button: just the arrow (otherwise iOS writes the name of the previous route, e.g. "(tabs)") */}
      <Stack
        screenOptions={{ headerBackButtonDisplayMode: 'minimal', ...headerOptions }}
        screenLayout={({ children, options, navigation }) =>
          Platform.OS === 'android' && options.presentation === 'formSheet' ? (
            <AndroidSheet options={options} navigation={navigation}>
              {children}
            </AndroidSheet>
          ) : (
            children
          )
        }>
        <Stack.Protected guard={!setupDone}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!setupDone && !signedIn}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!setupDone && signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

          <Stack.Screen
            name="add-word"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />

          {/* The settings have their own stack (app/settings/_layout.tsx) with its own header */}
          <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen
            name="medal/[id]"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          {/* The quiz covers the tabs: opened from Home or Train, closing it goes back there */}
          <Stack.Screen name="quiz" options={{ title: t.train.title }} />
          <Stack.Screen name="choice" options={{ title: t.train.title }} />
          {/* Challenges: above the tabs, like the quiz */}
          <Stack.Screen name="challenge/new" options={{ title: t.challenges.newChallenge }} />
          <Stack.Screen name="challenge/[id]" options={{ title: t.challenges.title }} />
          <Stack.Screen name="challenge/play" options={{ title: t.challenges.title, gestureEnabled: false }} />
          <Stack.Screen
            name="daily-topics"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="daily-goal"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              // Android: the handle takes some room
              ...sheetHeights(Platform.OS === 'android' ? 0.56 : 0.5),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="quiz-filters"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="word-filters"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="word-order"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.6),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="streak"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />

          <Stack.Screen
            name="learned-words"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          
          <Stack.Screen
            name="friends"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="friend/[id]"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.75),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="edit-word/[id]"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="report/[id]"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="friend-words/[id]"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="medals"
            options={{
              presentation: 'formSheet',
              ...sheetContent,
              sheetGrabberVisible: true,
              ...sheetHeights(0.6),
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="languages"
            options={{
              presentation: 'modal',
              title: t.languagesSheet.title,
              headerRight: () => <HeaderButton label={t.settings.done} onPress={() => router.back()} />,
            }}
          />
        </Stack.Protected>
      </Stack>
      {signedIn && setupDone ? <TourOverlay /> : null}
      <AppDialog />
      </GestureHandlerRootView>
    </ThemeProvider>
    </LookProvider>
  );
}
