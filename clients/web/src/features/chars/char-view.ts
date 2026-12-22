// SPDX-License-Identifier: GPL-3.0-or-later
/** What the character and compare pages show for one character (FR-005, FR-024, FR-025). */

import { t, type MessageKey } from '../../i18n/index.js';
import type { CharDetail } from '../../worker/ucd-protocol.js';

export const MAX_CODE_POINT = 0x10ffff;

const LABELS: Readonly<Record<string, MessageKey>> = {
  cp: 'char.field.cp',
  char: 'char.field.char',
  name: 'char.field.name',
  gc: 'char.field.gc',
  block: 'char.field.block',
  script: 'char.field.script',
  scx: 'char.field.scx',
  age: 'char.field.age',
  bidi: 'char.field.bidi',
  ea: 'char.field.ea',
  utf8: 'char.field.utf8',
  utf16: 'char.field.utf16',
  decomposition: 'char.field.decomposition',
  flags: 'char.field.flags',
};

export const fieldLabel = (field: string): string => {
  const key = LABELS[field];
  return key === undefined ? field : t(key);
};

export interface Group {
  readonly id: string;
  readonly title: MessageKey;
  readonly fields: readonly string[];
}

/** The property groups, in page order; a field none of them names goes to "More". */
export const GROUPS: readonly Group[] = [
  { id: 'identity', title: 'char.group.identity', fields: ['cp', 'char', 'name', 'age'] },
  { id: 'class', title: 'char.group.class', fields: ['gc', 'block', 'script', 'scx'] },
  {
    id: 'behaviour',
    title: 'char.group.behaviour',
    fields: ['bidi', 'ea', 'decomposition', 'flags'],
  },
  { id: 'encoding', title: 'char.group.encoding', fields: ['utf8', 'utf16'] },
];

/** `fields` sorted into GROUPS, keeping only groups that have something to show. */
export function grouped(
  fields: readonly (readonly [string, string])[],
): readonly (Group & { readonly rows: readonly (readonly [string, string])[] })[] {
  const known = new Set(GROUPS.flatMap((g) => g.fields));
  const more: Group = {
    id: 'more',
    title: 'char.group.more',
    fields: fields.map(([f]) => f).filter((f) => !known.has(f)),
  };
  return [...GROUPS, more]
    .map((group) => ({
      ...group,
      rows: group.fields.flatMap((f) => fields.filter(([name]) => name === f)),
    }))
    .filter((group) => group.rows.length > 0);
}

export const fieldOf = (detail: CharDetail, name: string): string =>
  detail.fields.find(([f]) => f === name)?.[1] ?? '';

/** C0 controls, space and DEL have Control Pictures (U+2400 block). */
function controlPicture(cp: number): string | null {
  if (cp <= 0x20) return String.fromCodePoint(0x2400 + cp);
  if (cp === 0x7f) return '\u2421';
  return null;
}

export interface Glyph {
  /** What to draw in the glyph box. */
  readonly glyph: string;
  /** True when `glyph` stands in for a character with no visible form of its own. */
  readonly standIn: boolean;
}

/**
 * The glyph to draw for a character. Characters the UCD shows as `⟨NAME⟩` (controls, spaces,
 * format characters, unassigned, surrogates, private use) get their abbreviation (`NUL`,
 * `NBSP`, `ZWJ`), a Control Picture or their category, so the box is never blank.
 */
export function glyphOf(detail: CharDetail): Glyph {
  const shown = fieldOf(detail, 'char');
  if (shown !== '' && !shown.startsWith('⟨')) return { glyph: shown, standIn: false };
  const abbreviation = detail.aliases.find((a) => a.type === 'abbreviation')?.alias;
  return {
    glyph: abbreviation ?? controlPicture(detail.cp) ?? fieldOf(detail, 'gc'),
    standIn: true,
  };
}

/** A space-separated list (`scx`) or a comma-separated one (`flags`) as its items. */
export const items = (value: string): readonly string[] =>
  value.split(/[\s,]+/).filter((v) => v !== '');
