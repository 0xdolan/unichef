// SPDX-License-Identifier: GPL-3.0-or-later
/** Code point labels and links, kept apart from `ucd.ts` so the app shell does not pull in its worker. */

/** `U+0041` form, at least four hex digits. */
export const cpLabel = (cp: number): string =>
  `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;

export const charHref = (cp: number): string => `#/char/${cpLabel(cp)}`;
