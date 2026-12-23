// The small icons of buttons and rows, one per meaning, instead of emoji (which every phone draws
// in its own way). The ones of challenges, medals and categories are in their own components.

import { iconSize, useTheme, type ThemeColors } from '@/theme';

import { SymbolView } from './SymbolView';

const ICONS = {
  mail: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  photo: { ios: 'photo.fill', android: 'add_photo_alternate', web: 'add_photo_alternate' },
  phone: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = iconSize.md, color = 'text' }: { name: IconName; size?: number; color?: keyof ThemeColors }) {
  const { colors } = useTheme();
  return <SymbolView name={ICONS[name]} size={size} weight="semibold" tintColor={colors[color]} accessible={false} />;
}
