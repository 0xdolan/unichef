// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Fonts the user can pick (FR-018). Every one is OFL-1.1 and served from UniChef's own origin
 * (SEC-002: no third-party fonts or CDNs). The defaults are bundled and cached for offline use;
 * the rest download on first pick, from the same origin. A font installed on the device can be
 * used by name instead.
 */

export type FontKind = 'text' | 'mono';

export interface FontChoice {
  readonly id: string;
  readonly label: string;
  /** The CSS family name the package declares. */
  readonly family: string;
  readonly kind: FontKind;
  /** Registers the @font-face rules. The defaults are already registered by main.tsx. */
  readonly load: () => Promise<unknown>;
}

const font = (
  id: string,
  label: string,
  kind: FontKind,
  load: () => Promise<unknown>,
): FontChoice => ({ id, label, family: `${label} Variable`, kind, load });

const loaded = (): Promise<void> => Promise.resolve();

export const DEFAULT_TEXT_FONT = 'manrope';
export const DEFAULT_MONO_FONT = 'source-code-pro';

export const FONTS: readonly FontChoice[] = [
  font('manrope', 'Manrope', 'text', loaded),
  font(
    'atkinson-hyperlegible-next',
    'Atkinson Hyperlegible Next',
    'text',
    () => import('@fontsource-variable/atkinson-hyperlegible-next'),
  ),
  font('dm-sans', 'DM Sans', 'text', () => import('@fontsource-variable/dm-sans')),
  font('figtree', 'Figtree', 'text', () => import('@fontsource-variable/figtree')),
  font(
    'ibm-plex-sans',
    'IBM Plex Sans',
    'text',
    () => import('@fontsource-variable/ibm-plex-sans'),
  ),
  font('inter', 'Inter', 'text', () => import('@fontsource-variable/inter')),
  font('lexend', 'Lexend', 'text', () => import('@fontsource-variable/lexend')),
  font('noto-sans', 'Noto Sans', 'text', () => import('@fontsource-variable/noto-sans')),
  font('nunito', 'Nunito', 'text', () => import('@fontsource-variable/nunito')),
  font('open-sans', 'Open Sans', 'text', () => import('@fontsource-variable/open-sans')),
  font('outfit', 'Outfit', 'text', () => import('@fontsource-variable/outfit')),
  font(
    'plus-jakarta-sans',
    'Plus Jakarta Sans',
    'text',
    () => import('@fontsource-variable/plus-jakarta-sans'),
  ),
  font('public-sans', 'Public Sans', 'text', () => import('@fontsource-variable/public-sans')),
  font('rubik', 'Rubik', 'text', () => import('@fontsource-variable/rubik')),
  font(
    'source-sans-3',
    'Source Sans 3',
    'text',
    () => import('@fontsource-variable/source-sans-3'),
  ),
  font('work-sans', 'Work Sans', 'text', () => import('@fontsource-variable/work-sans')),

  font('source-code-pro', 'Source Code Pro', 'mono', loaded),
  font('fira-code', 'Fira Code', 'mono', () => import('@fontsource-variable/fira-code')),
  font('geist-mono', 'Geist Mono', 'mono', () => import('@fontsource-variable/geist-mono')),
  font('inconsolata', 'Inconsolata', 'mono', () => import('@fontsource-variable/inconsolata')),
  font(
    'jetbrains-mono',
    'JetBrains Mono',
    'mono',
    () => import('@fontsource-variable/jetbrains-mono'),
  ),
  font(
    'noto-sans-mono',
    'Noto Sans Mono',
    'mono',
    () => import('@fontsource-variable/noto-sans-mono'),
  ),
  font('red-hat-mono', 'Red Hat Mono', 'mono', () => import('@fontsource-variable/red-hat-mono')),
  font('roboto-mono', 'Roboto Mono', 'mono', () => import('@fontsource-variable/roboto-mono')),
];

export const fontsOf = (kind: FontKind): readonly FontChoice[] =>
  FONTS.filter((f) => f.kind === kind);

export const findFont = (id: string, kind: FontKind): FontChoice | undefined =>
  FONTS.find((f) => f.id === id && f.kind === kind);

/** System fallbacks after the chosen family, so scripts the font lacks still render. */
export const FALLBACK: Readonly<Record<FontKind, string>> = {
  text: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "ui-monospace, 'Cascadia Code', Menlo, monospace",
};

/** Longest name accepted for a font installed on the device. */
export const MAX_FONT_NAME = 100;

/**
 * A family name typed by the user, cleaned for use as a quoted CSS string, or null when it is
 * empty or holds something a family name never has (quotes, backslashes, control characters).
 */
export function cleanFontName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed === '' || trimmed.length > MAX_FONT_NAME) return null;
  // eslint-disable-next-line no-control-regex
  if (/["'\\;{}<>\u0000-\u001f\u007f]/u.test(trimmed)) return null;
  return trimmed;
}

/** The full `font-family` value for a curated font id or an installed font name. */
export function fontStack(kind: FontKind, choice: FontSetting): string {
  const family =
    choice.source === 'installed'
      ? cleanFontName(choice.name)
      : (findFont(choice.id, kind)?.family ?? null);
  const fallbackFamily =
    findFont(kind === 'text' ? DEFAULT_TEXT_FONT : DEFAULT_MONO_FONT, kind)?.family ?? '';
  const families = [family, fallbackFamily].filter(
    (f, i, all): f is string => f !== null && f !== '' && all.indexOf(f) === i,
  );
  return [...families.map((f) => `"${f}"`), FALLBACK[kind]].join(', ');
}

export type FontSetting =
  | { readonly source: 'curated'; readonly id: string }
  | { readonly source: 'installed'; readonly name: string };
