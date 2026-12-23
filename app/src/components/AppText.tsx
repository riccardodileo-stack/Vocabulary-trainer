import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { fontSize, fontWeight, MAX_TEXT_GROWTH, useTheme, withAppFont, type ThemeColors } from '@/theme';

import { withFlags } from './flags';

type Variant = 'display' | 'hero' | 'title' | 'large' | 'body' | 'bodyBold' | 'small' | 'caption';

export type AppTextProps = TextProps & {
  variant?: Variant;
  color?: keyof ThemeColors;
  /** Never follows the text size of the phone: labels in tight places (tab bar, choices, counters). */
  fixed?: boolean;
};

/**
 * How much the text can grow with the size chosen in the phone's settings. What is read grows up
 * to 30%; titles, already big, less; big numbers not at all (they live in tiles). Without a limit
 * the largest sizes broke every screen.
 */
const MAX_GROWTH: Record<Variant, number> = {
  display: 1,
  hero: 1.1,
  title: 1.15,
  large: MAX_TEXT_GROWTH,
  body: MAX_TEXT_GROWTH,
  bodyBold: MAX_TEXT_GROWTH,
  small: MAX_TEXT_GROWTH,
  caption: 1.15,
};

/** Text with the app typography and theme colors. Use it instead of <Text>. */
export function AppText({ variant = 'body', color = 'text', fixed = false, adjustsFontSizeToFit, style, children, ...rest }: AppTextProps) {
  const { colors, textScale } = useTheme();
  const look = withAppFont([scaled(VARIANTS[variant], textScale), { color: colors[color] }, style]);
  return (
    <Text
      // On Android a text that shrinks to fit can disappear when it changes (React Native bug)
      adjustsFontSizeToFit={Platform.OS === 'ios' && adjustsFontSizeToFit}
      allowFontScaling={!fixed && !adjustsFontSizeToFit}
      maxFontSizeMultiplier={MAX_GROWTH[variant]}
      style={look}
      {...rest}>
      {withFlags(children, look.fontSize ?? fontSize.body)}
    </Text>
  );
}

/** Sizes are for a 393pt wide screen; useTextScale adapts them to the actual width. */
const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontSize: fontSize.display, fontWeight: fontWeight.heavy, letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  hero: { fontSize: fontSize.hero, fontWeight: fontWeight.heavy, letterSpacing: -0.8 },
  title: { fontSize: fontSize.title, fontWeight: fontWeight.heavy, letterSpacing: -0.4 },
  large: { fontSize: fontSize.large, fontWeight: fontWeight.regular, lineHeight: 25 },
  body: { fontSize: fontSize.body, fontWeight: fontWeight.regular, lineHeight: 22 },
  bodyBold: { fontSize: fontSize.body, fontWeight: fontWeight.bold, lineHeight: 22 },
  small: { fontSize: fontSize.small, fontWeight: fontWeight.regular, lineHeight: 20 },
  caption: { fontSize: fontSize.caption, fontWeight: fontWeight.bold, letterSpacing: 0.3 },
};

function scaled(style: TextStyle, scale: number): TextStyle {
  if (scale === 1) {
    return style;
  }
  return {
    ...style,
    fontSize: style.fontSize && style.fontSize * scale,
    lineHeight: style.lineHeight && Math.round(style.lineHeight * scale),
  };
}
