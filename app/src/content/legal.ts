// Legal pages (published on the web, the stores ask for their addresses) and the credits.
// Empty address = page not published yet: the app hides its link.
// TODO before the release: publish privacy policy, terms and the deletion page, then fill these.

export const LEGAL_URLS = {
  privacy: '',
  terms: '',
  /** How to delete the account without the app (asked by Google Play). */
  deletion: '',
} as const;

/**
 * Public copy of the word data derived from CC BY-SA sources (senseTopics.ts, topicModel.ts),
 * required by the share-alike licence. Empty = not published yet. Update it when they are regenerated.
 */
export const OPEN_DATA_URL = '';

export type LegalPage = keyof typeof LEGAL_URLS;

/** Data and services the app uses whose licence asks to credit them. */
export const DATA_CREDITS = [
  {
    name: 'Wiktionary',
    url: 'https://www.wiktionary.org',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    use: 'senses',
  },
  {
    name: 'kaikki.org (Tatu Ylonen, Wiktextract)',
    url: 'https://kaikki.org',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    use: 'kaikki',
  },
  {
    name: 'FrequencyWords (Hermit Dave, OpenSubtitles)',
    url: 'https://github.com/hermitdave/FrequencyWords',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    use: 'frequency',
  },
  {
    name: 'Tatoeba',
    url: 'https://tatoeba.org',
    license: 'CC BY 2.0 FR',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/fr/',
    use: 'examples',
  },
  {
    name: 'MyMemory (Translated)',
    url: 'https://mymemory.translated.net',
    license: 'API',
    licenseUrl: 'https://mymemory.translated.net/doc/spec.php',
    use: 'translations',
  },
] as const;

export type DataCreditUse = (typeof DATA_CREDITS)[number]['use'];

/** Open source libraries inside the app (all MIT). Update when package.json changes. */
export const LIBRARIES = [
  'React',
  'React Native',
  'Expo (expo, expo-router, expo-audio, expo-image, expo-notifications, expo-updates e gli altri moduli expo-*)',
  'React Native Reanimated, Worklets, Gesture Handler, Screens, Safe Area Context, WebView',
  'React Native Web, React DOM',
  'Supabase JS',
  'AsyncStorage',
  'Zustand',
  'react-native-url-polyfill',
] as const;
