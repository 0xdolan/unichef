// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Theme and fonts (FR-017, FR-018), kept per browser in localStorage. `applyAppearance` runs
 * before the first render, so a saved light theme never flashes dark.
 */

import {
  DEFAULT_MONO_FONT,
  DEFAULT_TEXT_FONT,
  cleanFontName,
  findFont,
  fontStack,
  type FontKind,
  type FontSetting,
} from './fonts.js';

export type Theme = 'system' | 'light' | 'dark';

export interface Appearance {
  readonly theme: Theme;
  readonly text: FontSetting;
  readonly mono: FontSetting;
}

export const APPEARANCE_KEY = 'unichef.appearance';

export const DEFAULT_APPEARANCE: Appearance = {
  theme: 'system',
  text: { source: 'curated', id: DEFAULT_TEXT_FONT },
  mono: { source: 'curated', id: DEFAULT_MONO_FONT },
};

function parseFont(value: unknown, kind: FontKind, fallback: FontSetting): FontSetting {
  if (typeof value !== 'object' || value === null) return fallback;
  const v = value as Record<string, unknown>;
  if (v.source === 'curated' && typeof v.id === 'string' && findFont(v.id, kind) !== undefined) {
    return { source: 'curated', id: v.id };
  }
  if (v.source === 'installed' && typeof v.name === 'string') {
    const name = cleanFontName(v.name);
    if (name !== null) return { source: 'installed', name };
  }
  return fallback;
}

/** Saved settings, with anything unknown or malformed replaced by its default. */
export function parseAppearance(raw: string | null): Appearance {
  if (raw === null) return DEFAULT_APPEARANCE;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_APPEARANCE;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_APPEARANCE;
  const d = data as Record<string, unknown>;
  const theme: Theme =
    d.theme === 'light' || d.theme === 'dark' || d.theme === 'system' ? d.theme : 'system';
  return {
    theme,
    text: parseFont(d.text, 'text', DEFAULT_APPEARANCE.text),
    mono: parseFont(d.mono, 'mono', DEFAULT_APPEARANCE.mono),
  };
}

export function loadAppearance(): Appearance {
  try {
    return parseAppearance(localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearance(a: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(a));
  } catch {
    // Storage may be full or blocked; the choice still applies until the page reloads.
  }
}

async function loadFont(kind: FontKind, setting: FontSetting): Promise<void> {
  if (setting.source !== 'curated') return;
  await findFont(setting.id, kind)?.load();
}

/**
 * Sets the theme and font variables on the root element. A curated font that is not bundled
 * downloads first; until it arrives the fallback stack shows. Returns when the fonts are ready.
 */
export async function applyAppearance(
  a: Appearance,
  root = document.documentElement,
): Promise<void> {
  if (a.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = a.theme;
  // CSSOM writes are allowed by the CSP (style-src 'self'); inline style attributes are not.
  root.style.setProperty('--font-ui', fontStack('text', a.text));
  root.style.setProperty('--font-mono', fontStack('mono', a.mono));
  await Promise.all([loadFont('text', a.text), loadFont('mono', a.mono)]);
}
