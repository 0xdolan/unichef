// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The header's character finder (FR-019). A code point or a single character opens its page;
 * anything else searches the character list with the §4.8 query language.
 */

import { charHref } from './ucd.js';

const MAX_CODE_POINT = 0x10ffff;

/** `U+0645`, `u+645` and `0x645` name a code point. */
const CODE_POINT = /^(?:U\+|0x)([0-9A-F]{1,6})$/i;

/** Where the finder goes for `query`, or null when there is nothing to find. */
export function quickFindHref(query: string): string | null {
  const q = query.trim();
  // Code points, not graphemes: the page is per code point. A lone space is still one.
  const one = Array.from(q === '' ? query : q);
  if (one.length === 0) return null;
  const match = CODE_POINT.exec(q);
  if (match !== null) {
    const cp = parseInt(match[1] ?? '', 16);
    if (cp <= MAX_CODE_POINT) return charHref(cp);
  }
  if (one.length === 1) return charHref(one[0]?.codePointAt(0) ?? 0);
  return `#/chars?q=${encodeURIComponent(q)}`;
}
