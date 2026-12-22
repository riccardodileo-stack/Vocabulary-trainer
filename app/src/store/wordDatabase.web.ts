// The web version (used only while developing) keeps the words in AsyncStorage: SQLite there is
// still experimental and needs special headers from the server.

import type { WordDatabase } from './wordStorage';

export const openWordDatabase: (() => Promise<WordDatabase>) | null = null;
