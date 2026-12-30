// The database of the words on the phone (expo-sqlite, also in Expo Go). Only store/wordStorage.ts
// uses it. On the web there is no database: see wordDatabase.web.ts.

import { requireOptionalNativeModule } from 'expo';

import type { WordDatabase } from './wordStorage';

const FILE = 'words.db';

/**
 * Loaded only when needed: where the module is missing the words stay where they were.
 * `require` and not `import()`: with `expo start --no-dev` an `import()` becomes a separate file
 * that the phone can't download, and the database would not open.
 */
export const openWordDatabase: (() => Promise<WordDatabase>) | null = async () => {
  // Asked before: loading expo-sqlite without its native part closes a published app at once,
  // and no `catch` can stop it (an APK with versions that don't match, December 2026)
  if (!requireOptionalNativeModule('ExpoSQLite')) throw new Error('ExpoSQLite is not in this build');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  return openDatabaseAsync(FILE);
};
