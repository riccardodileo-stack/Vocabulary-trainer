import { createContext, createElement, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, Dimensions, useColorScheme, useWindowDimensions } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';

import { palette, type ColorScheme, type ThemeColors } from './colors';
import { DESIGN_SCREEN_WIDTH } from './tokens';

export * from './fonts';
export * from './tokens';
export type { ColorScheme, ThemeColors };

type Look = {
  scheme: ColorScheme;
  /** Current colors, already resolved for light or dark mode. */
  colors: ThemeColors;
  /** Factor applied to every text size (see textScaleOf). */
  textScale: number;
};

const LookContext = createContext<Look | null>(null);

function lookOf(scheme: ColorScheme, width: number): Look {
  return { scheme, colors: palette[scheme], textScale: textScaleOf(width) };
}

/**
 * Follows the user's choice (system / light / dark), the phone and the width of the screen. Once for
 * the whole app, in the root layout: every text used to follow them on its own, and a page has
 * hundreds of texts.
 */
export function useCurrentLook(): Look {
  const preference = useSettingsStore((state) => state.themePreference);
  const systemScheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { width } = useWindowDimensions();
  const scheme = preference === 'system' ? systemScheme : preference;
  return useMemo(() => lookOf(scheme, width), [scheme, width]);
}

export function LookProvider({ look, children }: { look: Look; children: ReactNode }) {
  return createElement(LookContext.Provider, { value: look }, children);
}

/** Outside the provider (the page shown when the app breaks): the look of this moment. */
function lookNow(): Look {
  const preference = useSettingsStore.getState().themePreference;
  const scheme = preference === 'system' ? (Appearance.getColorScheme() === 'dark' ? 'dark' : 'light') : preference;
  return lookOf(scheme, Dimensions.get('window').width);
}

/** Current colors and text size, already resolved. */
export function useTheme(): Look {
  return useContext(LookContext) ?? lookNow();
}

/**
 * Applies the user's choice (system / light / dark) to the native parts too
 * (keyboard, alerts, tab bar). Call it once in the root layout.
 * The web has no such API: there useTheme alone colors the app.
 */
export function useApplyThemePreference() {
  const preference = useSettingsStore((state) => state.themePreference);

  useEffect(() => {
    if (typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
    }
  }, [preference]);
}

/** Limits of the text scale: small phones (SE) and big ones (Max) stay readable. */
const MIN_TEXT_SCALE = 0.9;
const MAX_TEXT_SCALE = 1.1;

/**
 * Factor applied to every text size: the text grows and shrinks with the screen width.
 * Without it a label fits on one line on an iPhone Max and wraps on a normal iPhone;
 * with it the lines break in the same places on every phone.
 * Rounded to 0.01 so tiny width changes don't re-render the text.
 */
function textScaleOf(width: number): number {
  const scale = Math.min(Math.max(width / DESIGN_SCREEN_WIDTH, MIN_TEXT_SCALE), MAX_TEXT_SCALE);
  return Math.round(scale * 100) / 100;
}

export function useTextScale(): number {
  return useTheme().textScale;
}

/** Very narrow screens (small phones, or the display zoom at its largest): the greeting on the Home gets smaller. */
export function useNarrowLayout(): boolean {
  return useWindowDimensions().width < 340;
}
