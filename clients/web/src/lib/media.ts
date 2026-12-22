// SPDX-License-Identifier: GPL-3.0-or-later
/** Media queries as React state (FR-028). */
import { useSyncExternalStore } from 'react';

const query = (media: string): MediaQueryList | null =>
  typeof window.matchMedia === 'function' ? window.matchMedia(media) : null;

/** Whether `media` matches now; re-renders when that changes. False where it can't be asked. */
export function useMediaQuery(media: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = query(media);
      list?.addEventListener('change', onChange);
      return () => {
        list?.removeEventListener('change', onChange);
      };
    },
    () => query(media)?.matches ?? false,
  );
}
