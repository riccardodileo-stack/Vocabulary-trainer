import type { SceneEvent, SceneState } from './collegamento';

export type GorichecoRenderer = {
  configure(state: SceneState): void;
  dispose(): void;
};

export function createGorichecoEngine(): {
  mount(
    host: HTMLDivElement,
    options?: { onEvent?: (event: SceneEvent) => void },
  ): GorichecoRenderer;
};