// SPDX-License-Identifier: GPL-3.0-or-later
/** The list pages and the character grid (FR-026): blocks, scripts and search results. */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { App } from '../src/app/App.js';
import { charsText } from '../src/features/chars/CharsPage.js';
import { UcdContext } from '../src/lib/ucd.js';
import { handle } from '../src/worker/ucd.js';
import { inProcessUcd, useDiskData } from './ucd-data.js';

beforeAll(() => {
  useDiskData();
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(760);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(420);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = '';
});

function open(hash: string) {
  window.location.hash = hash;
  render(
    <UcdContext.Provider value={inProcessUcd}>
      <App />
    </UcdContext.Provider>,
  );
}

describe('list pages (FR-026)', () => {
  it('FR-026: the grid cell size is chosen with buttons and kept for the next visit', async () => {
    open('#/blocks/Basic_Latin');
    const sizes = await screen.findByRole('group', { name: 'Cell size' });
    expect(within(sizes).getByRole('button', { name: 'Medium' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(within(sizes).getByRole('button', { name: 'Large' }));
    expect(within(sizes).getByRole('button', { name: 'Large' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(localStorage.getItem('unichef.grid-size')).toBe('l');
    cleanup();
    open('#/blocks/Basic_Latin');
    const again = await screen.findByRole('group', { name: 'Cell size' });
    expect(within(again).getByRole('button', { name: 'Large' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('FR-026: a block links to its neighbours and to a search within it', async () => {
    open('#/blocks/Latin-1_Supplement');
    await screen.findByRole('heading', { level: 1, name: 'Latin-1 Supplement' });
    const pager = screen.getByRole('navigation', { name: 'Block navigation' });
    expect(within(pager).getByRole('link', { name: 'Previous block' })).toHaveProperty(
      'hash',
      '#/blocks/Basic_Latin',
    );
    expect(within(pager).getByRole('link', { name: 'Next block' })).toHaveProperty(
      'hash',
      '#/blocks/Latin_Extended-A',
    );
    const search = within(pager).getByRole('link', { name: 'Search in this block' });
    const query = new URLSearchParams(search.getAttribute('href')?.split('?')[1]).get('q') ?? '';
    expect((await handle({ kind: 'search', query })).total).toBe(128);
    expect(screen.getByText('0080–00FF')).toBeTruthy();
  });

  it('FR-026: the first block has no previous link', async () => {
    open('#/blocks/Basic_Latin');
    const pager = await screen.findByRole('navigation', { name: 'Block navigation' });
    expect(within(pager).queryByRole('link', { name: 'Previous block' })).toBeNull();
  });

  it('FR-026: the scripts table filters, and a script links to a search for it', async () => {
    open('#/scripts');
    const filter = await screen.findByRole('searchbox', { name: 'Filter scripts' });
    fireEvent.change(filter, { target: { value: 'adlam' } });
    const table = screen.getByRole('table', { name: 'Scripts' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    expect(within(rows[0] ?? table).getByRole('link', { name: 'Adlm' })).toHaveProperty(
      'hash',
      '#/scripts/Adlm',
    );
    cleanup();
    open('#/scripts/Adlm');
    await screen.findByRole('heading', { level: 1, name: 'Adlam' });
    expect(screen.getByRole('link', { name: 'Search in this script' })).toHaveProperty(
      'hash',
      '#/chars?q=sc%3DAdlm',
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('link', { name: 'Search in this script' })).toHaveProperty(
      'hash',
      '#/chars?q=scx%3DAdlm',
    );
  });

  it('FR-026: search results copy as text, skipping lone surrogates', async () => {
    expect(charsText([0x41, 0xd800, 0x1f600, 0xdfff])).toBe('A😀');
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    open('#/chars?q=blk%3DBasic_Latin%20%26%20gc%3DNd');
    fireEvent.click(await screen.findByRole('button', { name: 'Copy characters' }));
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('0123456789');
    });
  });
});
