// Where the elements highlighted by the guided tour are: each <TourTarget id> registers itself
// here while it is on screen, and the tour asks for its position (scrolling to it first, only
// when it isn't already well in view).

import type { ComponentRef, RefObject } from 'react';
import { Platform, StatusBar, type ScrollView, type View } from 'react-native';

export type TourRect = { x: number; y: number; width: number; height: number };

type ViewRef = ComponentRef<typeof View>;

type Entry = {
  view: RefObject<ViewRef | null>;
  scroll: RefObject<ComponentRef<typeof ScrollView> | null> | null;
  /** Space above the content when the page is at the top (components/Screen.tsx). */
  topInset: RefObject<number | null> | null;
  /** Height of the screen's header with the status bar, if it has one. */
  header?: RefObject<number | undefined>;
};

const targets = new Map<string, Entry>();

export function registerTarget(id: string, entry: Entry): () => void {
  targets.set(id, entry);
  return () => {
    if (targets.get(id) === entry) targets.delete(id);
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * On Android the page starts below the header and never goes above 0: no space to learn there.
 * Asking for a place out of the page would even confuse the positions measured later.
 */
const ANDROID = Platform.OS === 'android';

/** Room left free below the header, and at the bottom (tab bar and the tour's bubble). */
const TOP_GAP = 12;
const BOTTOM_ROOM = 120;
/** Without a page (an element outside a Screen): what counts as the top of the screen. */
const DEFAULT_TOP = 100;

/** A view at the top left corner of the screen (TourOrigin in TourOverlay.tsx). */
let origin: RefObject<ViewRef | null> | null = null;

export function setTourOrigin(view: RefObject<ViewRef | null> | null) {
  origin = view;
}

function measureRaw(view: ViewRef): Promise<TourRect | null> {
  return new Promise((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  });
}

/**
 * Position from the top left corner of the screen. Android counts from below the status bar,
 * iOS from the top: the corner is measured too, and taken away.
 */
async function measureInWindow(view: ViewRef): Promise<TourRect | null> {
  const corner = origin?.current;
  const [rect, zero] = await Promise.all([measureRaw(view), corner ? measureRaw(corner) : null]);
  return rect && zero ? { ...rect, x: rect.x - zero.x, y: rect.y - zero.y } : rect;
}

function innerView(entry: Entry): ViewRef | null {
  const scroll = entry.scroll?.current as unknown as { getInnerViewRef?: () => ViewRef | null } | null;
  return scroll?.getInnerViewRef?.() ?? null;
}

/** Where the visible part of the page starts (below header and status bar). */
async function visibleTop(entry: Entry): Promise<number> {
  const scroll = entry.scroll?.current as unknown as ViewRef | null;
  const inset = ANDROID ? 0 : entry.topInset?.current;
  const header = entry.header?.current ?? 0;
  if (!scroll || inset == null) return Math.max(DEFAULT_TOP, header + TOP_GAP);
  const frame = await measureInWindow(scroll);
  return frame ? Math.max(frame.y + inset, header) + TOP_GAP : Math.max(DEFAULT_TOP, header + TOP_GAP);
}

/**
 * Scrolls the page so the element starts just below the header. The top of the page is above
 * 0 on iOS (under the header): the page knows how much (topInset), so an element at the very
 * top doesn't end up hidden.
 */
async function scrollIntoView(entry: Entry): Promise<void> {
  const scroll = entry.scroll?.current;
  const view = entry.view.current;
  const inner = innerView(entry);
  if (!scroll || !view || !inner) return;
  const contentY = await new Promise<number | null>((resolve) => {
    try {
      view.measureLayout(inner as never, (_x, y) => resolve(y), () => resolve(null));
    } catch {
      resolve(null);
    }
  });
  const [frame, content] = await Promise.all([measureInWindow(scroll as unknown as ViewRef), measureInWindow(inner)]);
  if (contentY === null || !frame || !content) return;
  if (ANDROID) {
    // A page without a header (the Home) starts under the clock
    const clock = Math.max(0, (StatusBar.currentHeight ?? 0) - frame.y);
    const place = Math.min(Math.max(contentY - TOP_GAP - clock, 0), Math.max(0, content.height - frame.height));
    if (Math.abs(place - (frame.y - content.y)) >= 2) {
      scroll.scrollTo({ y: place, animated: true });
      await wait(400);
    }
    return;
  }
  // Whenever the page is seen nearer the top than ever, that is the real space above it
  const seen = content.y - frame.y;
  if (entry.topInset && seen > (entry.topInset.current ?? -1)) entry.topInset.current = seen;
  const inset = entry.topInset?.current ?? 0;
  const top = -inset;
  const bottom = Math.max(top, content.height - frame.height + BOTTOM_ROOM);
  const target = Math.min(Math.max(contentY - inset - TOP_GAP, top), bottom);
  // Where the page is now: the content starts `offset` above the top of the scroll view
  const offset = frame.y - content.y;
  if (Math.abs(target - offset) >= 2) {
    scroll.scrollTo({ y: target, animated: true });
    await wait(340);
  }
  // Still partly under the header (the space above the page was measured too small): a bit
  // further, and the page remembers the right space for the next time
  const [placed, top2] = await Promise.all([measureInWindow(view), visibleTop(entry)]);
  if (placed && placed.y < top2 - 1) {
    const missing = top2 - placed.y;
    if (entry.topInset) entry.topInset.current = inset + missing;
    scroll.scrollTo({ y: target - missing, animated: true });
    await wait(300);
  }
}

/**
 * Where the element is on screen now, or null when it isn't there (not mounted, not laid
 * out). The page scrolls only when the element is not already well in view.
 */
export async function locateTarget(id: string, screenHeight: number): Promise<TourRect | null> {
  const entry = targets.get(id);
  const view = entry?.view.current;
  if (!entry || !view) return null;
  const now = await measureInWindow(view);
  const top = await visibleTop(entry);
  if (now && now.y >= top - TOP_GAP && now.y + now.height <= screenHeight - BOTTOM_ROOM) return now;
  await scrollIntoView(entry);
  return measureInWindow(view);
}
