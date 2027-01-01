import { useSyncExternalStore } from 'react';

import { kv } from '@/lib/kv';

const KEY = 'attendance-auto-scroll';

let enabled = false;
let loaded = false;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Read the saved choice the first time a screen asks for it.
  if (!loaded) {
    loaded = true;
    void kv.get(KEY).then((saved) => {
      if (saved !== 'true' || enabled) return;
      enabled = true;
      notify();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Kept on the device. Off until the user turns it on. */
export function setAutoScroll(next: boolean) {
  loaded = true;
  enabled = next;
  notify();
  void (next ? kv.set(KEY, 'true') : kv.remove(KEY));
}

/** Whether the attendance list moves on to the next student after a status is recorded. */
export function useAutoScroll(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  );
}
