// SPDX-License-Identifier: GPL-3.0-or-later
/** The page header: navigation, character finder and theme button (FR-019). */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Header } from '../src/app/Header.js';
import { APPEARANCE_KEY, nextTheme } from '../src/lib/appearance.js';
import { quickFindHref } from '../src/lib/quick-find.js';

const root = document.documentElement;

beforeEach(() => {
  window.location.hash = '#/chars';
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete root.dataset.theme;
  root.style.removeProperty('--font-ui');
  root.style.removeProperty('--font-mono');
});

describe('quickFindHref', () => {
  it('FR-019: a code point or one character opens its page, anything else searches', () => {
    expect(quickFindHref('U+0645')).toBe('#/char/U+0645');
    expect(quickFindHref(' u+1f600 ')).toBe('#/char/U+1F600');
    expect(quickFindHref('0x41')).toBe('#/char/U+0041');
    expect(quickFindHref('م')).toBe('#/char/U+0645');
    expect(quickFindHref('😀')).toBe('#/char/U+1F600');
    expect(quickFindHref(' ')).toBe('#/char/U+0020');
    expect(quickFindHref('arabic letter')).toBe('#/chars?q=arabic%20letter');
    expect(quickFindHref('U+110000')).toBe('#/chars?q=U%2B110000');
    expect(quickFindHref('')).toBeNull();
  });
});

describe('Header', () => {
  const renderHeader = (section = 'chars', onAppearance = () => undefined) =>
    render(<Header section={section} onAppearance={onAppearance} />);

  it('FR-019: marks the current section and opens the appearance dialog', () => {
    const onAppearance = vi.fn();
    renderHeader('char', onAppearance);
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(nav.getByRole('link', { name: 'Characters' }).getAttribute('aria-current')).toBe('page');
    expect(nav.getByRole('link', { name: 'Blocks' }).getAttribute('aria-current')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    expect(onAppearance).toHaveBeenCalledOnce();
  });

  it('FR-019: the finder goes to the character or the search, and / focuses it', () => {
    renderHeader();
    const input = screen.getByRole('searchbox', { name: 'Find a character' });
    fireEvent.change(input, { target: { value: 'U+0041' } });
    fireEvent.submit(input);
    expect(window.location.hash).toBe('#/char/U+0041');
    expect((input as HTMLInputElement).value).toBe('');

    fireEvent.change(input, { target: { value: 'arrow' } });
    fireEvent.submit(input);
    expect(window.location.hash).toBe('#/chars?q=arrow');

    // jsdom has no layout, so the visibility check sees no offsetParent; give it one.
    Object.defineProperty(input, 'offsetParent', { configurable: true, value: document.body });
    fireEvent.keyDown(document.body, { key: '/' });
    expect(document.activeElement).toBe(input);
    (input as HTMLInputElement).blur();
    fireEvent.keyDown(input, { key: '/' });
    expect(document.activeElement).not.toBe(input);
  });

  it('FR-017, FR-019: the theme button cycles system, light, dark and saves each', () => {
    expect(['system', 'light', 'dark'].map((th) => nextTheme(th as 'system'))).toEqual([
      'light',
      'dark',
      'system',
    ]);
    renderHeader();
    fireEvent.click(screen.getByRole('button', { name: 'Theme: System' }));
    expect(root.dataset.theme).toBe('light');
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? '{}')).toMatchObject({
      theme: 'light',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Theme: Light' }));
    expect(root.dataset.theme).toBe('dark');
    const button = screen.getByRole('button', { name: 'Theme: Dark' });
    expect(button.getAttribute('title')).toBe('Switch to System');
    fireEvent.click(button);
    expect(root.dataset.theme).toBeUndefined();
  });

  it('FR-019: the menu button toggles the nav, and Escape or a link closes it', () => {
    renderHeader();
    const menu = screen.getByRole('button', { name: 'Menu' });
    const header = screen.getByRole('banner');
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(header.dataset.open).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menu);
    fireEvent.click(screen.getByRole('link', { name: 'Characters' }));
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    for (const id of menu.getAttribute('aria-controls')?.split(' ') ?? []) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });
});
