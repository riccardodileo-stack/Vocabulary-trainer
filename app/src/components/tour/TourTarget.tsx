// Marks an element that the guided tour can highlight: <TourTarget id="home.stats">…</TourTarget>.
// It adds a plain View around the children (it doesn't change the layout: give it the same
// style the child had, if any, e.g. flex).

import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { ScreenScroll, ScreenTopInset } from '@/components/Screen';

import { registerTarget } from './registry';

export function TourTarget({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const scroll = useContext(ScreenScroll);
  const topInset = useContext(ScreenTopInset);
  // Height of the screen's header (with the status bar), when it has one: nothing may hide under it
  const headerHeight = useContext(HeaderHeightContext);
  const header = useRef<number | undefined>(headerHeight);

  useEffect(() => {
    header.current = headerHeight;
  }, [headerHeight]);

  useEffect(() => registerTarget(id, { view, scroll, topInset, header }), [id, scroll, topInset]);

  return (
    <View ref={view} collapsable={false} style={style}>
      {children}
    </View>
  );
}
