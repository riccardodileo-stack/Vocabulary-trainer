'use dom';

import type { DOMProps } from 'expo/dom';
import { useEffect, useRef } from 'react';

import type { SceneEvent, SceneState } from './collegamento';
import { createGorichecoEngine, type GorichecoRenderer } from './scena-generata';

type Props = {
  dom?: DOMProps;
  state: SceneState;
  onSceneEvent?: (event: SceneEvent) => Promise<void>;
};

export default function Superficie({ state, onSceneEvent }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const renderer = useRef<GorichecoRenderer | null>(null);
  const notify = useRef(onSceneEvent);

  useEffect(() => {
    notify.current = onSceneEvent;
  }, [onSceneEvent]);

  useEffect(() => {
    if (!host.current) return;
    const emit = (event: SceneEvent) => {
      void notify.current?.(event).catch(() => {});
    };

    try {
      const engine = createGorichecoEngine();
      renderer.current = engine.mount(host.current, { onEvent: emit });
    } catch {
      emit('error');
    }

    return () => {
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);

  useEffect(() => {
    renderer.current?.configure(state);
  }, [state]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'block',
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  );
}