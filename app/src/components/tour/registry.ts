// Where the elements highlighted by the guided tour are: each <TourTarget id> registers itself
// here while it is on screen, and the tour asks for its position (scrolling to it first).

import type { ComponentRef, RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

export type TourRect = { x: number; y: number; width: number; height: number };

type ViewRef = ComponentRef<typeof View>;

type Entry = {
  view: RefObject<ViewRef | null>;
  scroll: RefObject<ComponentRef<typeof ScrollView> | null> | null;
};

const targets = new Map<string, Entry>();

export function registerTarget(id: string, entry: Entry): () => void {
  targets.set(id, entry);
  return () => {
    if (targets.get(id) === entry) targets.delete(id);
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function measureInWindow(view: ViewRef): Promise<TourRect | null> {
  return new Promise((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  });
}

/** Scrolls the screen so the element is in view (a bit below the header). */
async function scrollIntoView(entry: Entry): Promise<boolean> {
  const scroll = entry.scroll?.current;
  const view = entry.view.current;
  const inner = (scroll as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.();
  if (!scroll || !view || !inner) return false;
  const top = await new Promise<number | null>((resolve) => {
    try {
      view.measureLayout(inner as never, (_x, y) => resolve(y), () => resolve(null));
    } catch {
      resolve(null);
    }
  });
  if (top === null) return false;
  scroll.scrollTo({ y: Math.max(0, top - 140), animated: true });
  await wait(420);
  return true;
}

/** Where the element is on screen now, or null when it isn't there (not mounted, not laid out). */
export async function locateTarget(id: string): Promise<TourRect | null> {
  const entry = targets.get(id);
  const view = entry?.view.current;
  if (!entry || !view) return null;
  await scrollIntoView(entry);
  return measureInWindow(view);
}
