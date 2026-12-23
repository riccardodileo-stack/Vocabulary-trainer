// Sends the version of the app when it opens and when it comes back to the foreground
// (services/appVersion.ts, at most once an hour). Mounted once in app/_layout.tsx, with an account.

import { useEffect } from 'react';

import { onForeground } from '@/hooks/foreground';
import { reportAppVersion } from '@/services/appVersion';

export function useVersionReport(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    reportAppVersion();
    return onForeground(() => reportAppVersion());
  }, [enabled]);
}
