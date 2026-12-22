// SPDX-License-Identifier: GPL-3.0-or-later
/** The compare page against in-process lookups (FR-025). */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { App } from '../src/app/App.js';
import { COMPARE_MAX, compareHref, parseCompare } from '../src/features/chars/ComparePage.js';
import { UcdContext } from '../src/lib/ucd.js';
import { inProcessUcd, useDiskData } from './ucd-data.js';

beforeAll(() => {
  useDiskData();
});
afterEach(() => {
  cleanup();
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

const table = () => screen.findByRole('table');

describe('compare characters', () => {
  it('parses the route, dropping repeats and what is not a code point (FR-025)', () => {
    expect(parseCompare('U+0041,U+0391,U+0041,nope,')).toEqual({
      cps: [0x41, 0x391],
      skipped: ['nope'],
    });
    expect(parseCompare('U+1,U+2,U+3,U+4,U+5,U+6').cps).toHaveLength(COMPARE_MAX);
    expect(COMPARE_MAX).toBe(5);
    expect(compareHref([0x41, 0x1f600])).toBe('#/compare/U+0041,U+1F600');
  });

  it('shows characters side by side and marks the rows that differ (FR-025)', async () => {
    open('#/compare/U+0041,U+0391');
    const grid = await table();
    const head = Array.from(grid.querySelectorAll('thead th'));
    expect(head.map((h) => h.textContent)).toEqual(['Property', 'AU+0041', 'ΑU+0391']);
    const row = (name: string) => within(grid).getByRole('rowheader', { name }).closest('tr');
    expect(row('Script')?.hasAttribute('data-differs')).toBe(true);
    expect(row('Age')?.hasAttribute('data-differs')).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Only rows that differ' }));
    expect(within(grid).queryByRole('rowheader', { name: 'Age' })).toBeNull();
    expect(within(grid).getByRole('rowheader', { name: 'Script' })).toBeTruthy();
  });

  it('adds and removes characters, up to the limit (FR-025)', async () => {
    open('#/compare/U+0041');
    await table();
    const input = screen.getByRole('textbox', { name: 'Add a character' });
    fireEvent.change(input, { target: { value: 'Α' } });
    fireEvent.submit(input);
    expect(window.location.hash).toBe('#/compare/U+0041,U+0391');
    fireEvent.change(input, { target: { value: 'U+0041' } });
    fireEvent.submit(input);
    expect(await screen.findByText('U+0041 is already in the comparison.')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'two words' } });
    fireEvent.submit(input);
    expect(screen.getByText('“two words” is not a character or a code point.')).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: 'Remove U+0041' }));
    expect(window.location.hash).toBe('#/compare/U+0391');

    cleanup();
    open('#/compare/U+0041,U+0042,U+0043,U+0044,U+0045');
    await table();
    expect(screen.getByRole('textbox', { name: 'Add a character' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByText(/holds 5 characters/)).toBeTruthy();
  });

  it('copies the comparison as a table, and offers an example when empty (FR-025)', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    open('#/compare/U+0041,U+0042');
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Copy as table' }));
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalled();
    });
    const [text] = writeText.mock.calls[0] as unknown as [string];
    expect(text.split('\n')[0]).toBe('Property\tU+0041\tU+0042');
    expect(text).toContain('Name\tLATIN CAPITAL LETTER A\tLATIN CAPITAL LETTER B');

    cleanup();
    open('#/compare');
    expect(screen.getByRole('link', { name: 'Try A, Α and А.' })).toHaveProperty(
      'hash',
      '#/compare/U+0041,U+0391,U+0410',
    );
  });
});
