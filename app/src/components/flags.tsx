// The flags of the languages. They are written as emoji everywhere ("🇬🇧 → 🇮🇹"), but every Android
// maker draws them in its own way: there AppText puts our pictures (assets/flags) in their place.

import { createElement, Fragment, type ReactNode } from 'react';
import { Image, Platform, type ImageSourcePropType } from 'react-native';

import { LANGUAGES, type LanguageCode } from '@/domain/languages';

const PICTURES: Record<LanguageCode, ImageSourcePropType> = {
  en: require('../../assets/flags/en.png'),
  it: require('../../assets/flags/it.png'),
  es: require('../../assets/flags/es.png'),
  fr: require('../../assets/flags/fr.png'),
  de: require('../../assets/flags/de.png'),
};

const PICTURE_OF = new Map<string, ImageSourcePropType>(
  (Object.keys(LANGUAGES) as LanguageCode[]).map((code) => [LANGUAGES[code].flag, PICTURES[code]])
);

/** Two "regional indicator" letters: a flag. */
const FLAG = /(\uD83C[\uDDE6-\uDDFF]\uD83C[\uDDE6-\uDDFF])/;

function replaceIn(text: string, size: number): ReactNode {
  // Most texts have no flag: they leave here
  if (!text.includes('\uD83C') || !FLAG.test(text)) return text;
  const height = Math.round(size * 0.86);
  const parts = text.split(FLAG).map((part) => {
    const picture = PICTURE_OF.get(part);
    return picture ? <Image source={picture} style={{ width: Math.round((height * 4) / 3), height }} /> : part;
  });
  return createElement(Fragment, null, ...parts);
}

/** The children of a text, with the flags drawn by us on Android. */
export function withFlags(children: ReactNode, size: number): ReactNode {
  if (Platform.OS !== 'android') return children;
  if (typeof children === 'string') return replaceIn(children, size);
  if (!Array.isArray(children) || !children.some((child) => typeof child === 'string' && child.includes('\uD83C'))) return children;
  return createElement(Fragment, null, ...children.map((child) => (typeof child === 'string' ? replaceIn(child, size) : child)));
}
