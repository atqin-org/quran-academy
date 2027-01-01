import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** How long after a move the list still follows a change in the row's height. */
const FOLLOW_MS = 4000;

type Move = {
  id: number;
  /** Offsets the list was at and is going to. */
  start: number;
  target: number;
  /** The row's height the target was worked out from. */
  height: number;
  until: number;
};

/**
 * Lets a scrolling list move up by one row, so the next row arrives where the
 * current one was. Give `listRef` and `onScrollOffset` to the `Screen`, and
 * `onRowLayout(id)` to the view around each row.
 *
 * @param gap Space between two rows of the list.
 */
export function useListAdvance(gap: number) {
  const reducedMotion = useReducedMotion();
  const listRef = useRef<ScrollView>(null);
  /** How far the list is scrolled, and how tall each row is. */
  const scrolled = useRef(0);
  const heights = useRef(new Map<number, number>());
  const move = useRef<Move | null>(null);

  const onScrollOffset = useCallback((offset: number) => {
    scrolled.current = offset;
  }, []);

  const onRowLayout = useCallback(
    (id: number) => (event: LayoutChangeEvent) => {
      const height = event.nativeEvent.layout.height;
      heights.current.set(id, height);

      // The row that was just passed changed height again (a "waiting to sync" line came or went):
      // keep the next row where it was meant to land.
      const last = move.current;
      if (!last || last.id !== id || height === last.height || Date.now() > last.until) return;
      const low = Math.min(last.start, last.target) - 2;
      const high = Math.max(last.start, last.target) + 2;
      if (scrolled.current < low || scrolled.current > high) {
        // The user has moved the list since: leave it alone.
        move.current = null;
        return;
      }
      last.target += height - last.height;
      last.height = height;
      listRef.current?.scrollTo({ y: last.target, animated: !reducedMotion });
    },
    [reducedMotion],
  );

  /** Scroll past the row `id`. */
  const advance = useCallback(
    (id: number) => {
      // After the row has been drawn and measured again: what was just recorded can change its height.
      setTimeout(() => {
        const height = heights.current.get(id);
        if (height === undefined) return;
        const start = scrolled.current;
        const target = start + height + gap;
        move.current = { id, start, target, height, until: Date.now() + FOLLOW_MS };
        listRef.current?.scrollTo({ y: target, animated: !reducedMotion });
      }, 150);
    },
    [gap, reducedMotion],
  );

  return { listRef, onScrollOffset, onRowLayout, advance };
}
