// "Pull down to refresh" for a Screen: pass the result as `refreshControl`. The spinner stays
// until `load` has finished (successfully or not).

import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { haptic } from '@/services/haptics';
import { useTheme } from '@/theme';

export function usePullToRefresh(load: () => Promise<unknown>) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    haptic('refresh');
    load()
      .catch(() => undefined)
      .finally(() => setRefreshing(false));
  };
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />;
}
