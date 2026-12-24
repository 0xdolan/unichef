// SPDX-License-Identifier: GPL-3.0-or-later
/** A docs page's table of contents (FR-028): its h2 and h3 headings with unique ids. */
import type { Block, Inline } from './tree.js';

export interface Section {
  /** The heading's index in the page's top-level blocks. */
  readonly index: number;
  readonly id: string;
  readonly text: string;
  readonly level: 2 | 3;
}

/** The text of inline nodes, without markup. */
export const plainText = (nodes: readonly Inline[]): string =>
  nodes
    .map((node) =>
      node.t === 'text' || node.t === 'code'
        ? node.v
        : node.t === 'br'
          ? ' '
          : 'c' in node
            ? plainText(node.c)
            : '',
    )
    .join('');

/** `How it works` → `how-it-works`; accents dropped, anything else joined by `-`. */
export const slug = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';

export function sections(blocks: readonly Block[]): readonly Section[] {
  const seen = new Map<string, number>();
  const found: Section[] = [];
  blocks.forEach((block, index) => {
    if (block.t !== 'h' || (block.level !== 2 && block.level !== 3)) return;
    const text = plainText(block.c).trim();
    const base = slug(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    found.push({
      index,
      id: count === 0 ? base : `${base}-${String(count + 1)}`,
      text,
      level: block.level,
    });
  });
  return found;
}
