// Space taken at the bottom of the pages by our floating tab bar (Android and web): 0 outside the
// tabs and on iOS, where the system bar moves the content by itself. Read by components/Screen.tsx.

import { createContext } from 'react';

export const TabBarSpace = createContext(0);
