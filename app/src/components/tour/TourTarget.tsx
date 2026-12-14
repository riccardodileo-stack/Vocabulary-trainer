// Marks an element that the guided tour can highlight: <TourTarget id="home.stats">…</TourTarget>.
// It adds a plain View around the children (it doesn't change the layout: give it the same
// style the child had, if any, e.g. flex).

import { useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { ScreenScroll } from '@/components/Screen';

import { registerTarget } from './registry';

export function TourTarget({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const scroll = useContext(ScreenScroll);

  useEffect(() => registerTarget(id, { view, scroll }), [id, scroll]);

  return (
    <View ref={view} collapsable={false} style={style}>
      {children}
    </View>
  );
}
