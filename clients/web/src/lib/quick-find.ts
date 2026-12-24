// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The header's character finder (FR-019). A code point or a single character opens its page;
 * anything else searches the character list with the §4.8 query language.
 */

import { charHref } from './codepoint.js';

const MAX_CODE_POINT = 0x10ffff;

/** `U+0645`, `u+645` and `0x645` name a code point. */
const CODE_POINT = /^(?:U\+|0x)([0-9A-F]{1,6})$/i;

/** The code point `query` names (`U+0645`, `0x645` or one character), or null. */
export function codePointOf(query: string): number | null {
  const q = query.trim();
  const match = CODE_POINT.exec(q);
  if (match !== null) {
    const cp = parseInt(match[1] ?? '', 16);
    if (cp <= MAX_CODE_POINT) return cp;
  }
  // Code points, not graphemes: the page is per code point. A lone space is still one.
  const one = Array.from(q === '' ? query : q);
  return one.length === 1 ? (one[0]?.codePointAt(0) ?? null) : null;
}

/** Where the finder goes for `query`, or null when there is nothing to find. */
export function quickFindHref(query: string): string | null {
  if (query === '') return null;
  const cp = codePointOf(query);
  if (cp !== null) return charHref(cp);
  const q = query.trim();
  return q === '' ? null : `#/chars?q=${encodeURIComponent(q)}`;
}
