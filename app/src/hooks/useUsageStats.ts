// Measures the sessions (services/usage.ts) while the app is open. Mounted once in
// app/_layout.tsx, with an account.

import { useEffect } from 'react';
import { AppState } from 'react-native';

import { actionOfRoute } from '@/domain/usage';
import { clearUsage, countUsage, usageBackground, usageForeground } from '@/services/usage';
import { useSettingsStore } from '@/store/settingsStore';

export function useUsageStats(enabled: boolean, route: string) {
  const allowed = useSettingsStore((state) => state.usageStats);

  useEffect(() => {
    if (!allowed) clearUsage();
  }, [allowed]);

  useEffect(() => {
    if (!enabled || !allowed) return;
    usageForeground();
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') usageForeground();
      else usageBackground();
    });
    return () => {
      listener.remove();
      usageBackground();
    };
  }, [enabled, allowed]);

  useEffect(() => {
    const action = actionOfRoute(route);
    if (enabled && allowed && action) countUsage(action);
  }, [enabled, allowed, route]);
}
