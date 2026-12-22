// SPDX-License-Identifier: GPL-3.0-or-later
/** Theme and font settings (FR-017, FR-018). */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AppearanceDialog } from '../src/app/Appearance.js';
import {
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  applyAppearance,
  parseAppearance,
} from '../src/lib/appearance.js';
import { FONTS, cleanFontName, fontStack, fontsOf } from '../src/lib/fonts.js';

beforeEach(() => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  const root = document.documentElement;
  delete root.dataset.theme;
  root.style.removeProperty('--font-ui');
  root.style.removeProperty('--font-mono');
});

const root = document.documentElement;

describe('appearance settings', () => {
  it('FR-017: saved settings parse, and anything malformed falls back to the defaults', () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('not json')).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('[]').theme).toBe('system');
    expect(parseAppearance('{"theme":"sepia"}').theme).toBe('system');
    const saved = parseAppearance(
      JSON.stringify({
        theme: 'light',
        text: { source: 'curated', id: 'inter' },
        mono: { source: 'installed', name: ' Ubuntu Mono ' },
      }),
    );
    expect(saved).toEqual({
      theme: 'light',
      text: { source: 'curated', id: 'inter' },
      mono: { source: 'installed', name: 'Ubuntu Mono' },
    });
    // A text font cannot be the code font, an unknown id is dropped, a bad name is dropped.
    const odd = parseAppearance(
      JSON.stringify({
        text: { source: 'curated', id: 'fira-code' },
        mono: { source: 'installed', name: 'x"; color: red' },
      }),
    );
    expect(odd.text).toEqual(DEFAULT_APPEARANCE.text);
    expect(odd.mono).toEqual(DEFAULT_APPEARANCE.mono);
  });

  it('FR-017: the theme sets data-theme, and system removes it', async () => {
    await applyAppearance({ ...DEFAULT_APPEARANCE, theme: 'light' });
    expect(root.dataset.theme).toBe('light');
    await applyAppearance({ ...DEFAULT_APPEARANCE, theme: 'dark' });
    expect(root.dataset.theme).toBe('dark');
    await applyAppearance(DEFAULT_APPEARANCE);
    expect(root.dataset.theme).toBeUndefined();
  });

  it('FR-018: Manrope and Source Code Pro are the defaults, with system fallbacks', async () => {
    await applyAppearance(DEFAULT_APPEARANCE);
    expect(root.style.getPropertyValue('--font-ui')).toMatch(/^"Manrope Variable", system-ui/);
    expect(root.style.getPropertyValue('--font-mono')).toMatch(
      /^"Source Code Pro Variable", ui-monospace/,
    );
  });

  it('FR-018: every curated font is self-hosted, OFL, and loads', async () => {
    expect(fontsOf('text').length).toBeGreaterThanOrEqual(15);
    expect(fontsOf('mono').length).toBeGreaterThanOrEqual(8);
    expect(new Set(FONTS.map((f) => f.id)).size).toBe(FONTS.length);
    for (const f of FONTS) {
      // Each family name matches the package's own @font-face rules, under the OFL.
      const dir = join(process.cwd(), 'node_modules', '@fontsource-variable', f.id);
      const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
        license: string;
      };
      expect(pkg.license, f.id).toBe('OFL-1.1');
      expect(readFileSync(join(dir, 'index.css'), 'utf8'), f.id).toContain(
        `font-family: '${f.family}'`,
      );
      await expect(f.load()).resolves.not.toBeInstanceOf(Error);
    }
  });

  it('FR-018: an installed font is used by name, after it the default, then the system', () => {
    expect(fontStack('text', { source: 'installed', name: 'Ubuntu Sans' })).toBe(
      `"Ubuntu Sans", "Manrope Variable", system-ui, -apple-system, 'Segoe UI', sans-serif`,
    );
    expect(fontStack('mono', { source: 'curated', id: 'jetbrains-mono' })).toMatch(
      /^"JetBrains Mono Variable", "Source Code Pro Variable", ui-monospace/,
    );
    expect(fontStack('text', { source: 'installed', name: '' })).toMatch(/^"Manrope Variable"/);
    for (const bad of ['a"b', "a'b", 'a\\b', 'a;b', 'a{b', 'a<b', 'a\u0000b', 'x'.repeat(101)]) {
      expect(cleanFontName(bad)).toBeNull();
    }
    expect(cleanFontName('  Noto Sans Arabic UI ')).toBe('Noto Sans Arabic UI');
  });

  it('FR-017, FR-018: the dialog applies and saves each change, and resets', () => {
    render(<AppearanceDialog open onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Light', hidden: true }));
    expect(root.dataset.theme).toBe('light');
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? '{}')).toMatchObject({
      theme: 'light',
    });

    fireEvent.change(screen.getByRole('combobox', { name: 'Code font', hidden: true }), {
      target: { value: 'fira-code' },
    });
    expect(root.style.getPropertyValue('--font-mono')).toMatch(/^"Fira Code Variable"/);

    fireEvent.change(screen.getByRole('combobox', { name: 'Text font', hidden: true }), {
      target: { value: '__installed__' },
    });
    const name = screen.getByRole('textbox', {
      name: 'Font name, as your system lists it',
      hidden: true,
    });
    fireEvent.change(name, { target: { value: 'Ubuntu Sans' } });
    expect(root.style.getPropertyValue('--font-ui')).toMatch(/^"Ubuntu Sans", "Manrope Variable"/);
    fireEvent.change(name, { target: { value: 'Bad"Name' } });
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(root.style.getPropertyValue('--font-ui')).toMatch(/^"Manrope Variable"/);

    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults', hidden: true }));
    expect(root.dataset.theme).toBeUndefined();
    expect(parseAppearance(localStorage.getItem(APPEARANCE_KEY))).toEqual(DEFAULT_APPEARANCE);
    expect(screen.queryByRole('textbox', { hidden: true })).toBeNull();
  });
});
