// SPDX-License-Identifier: GPL-3.0-or-later
/** Keyboard helpers shared by page-wide shortcuts. */

/** True when a key press belongs to a field, so a shortcut key types there instead. */
export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/** True when a modifier is held, so the browser's own shortcut wins. */
export const modified = (e: KeyboardEvent): boolean => e.ctrlKey || e.metaKey || e.altKey;
