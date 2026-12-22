// SPDX-License-Identifier: GPL-3.0-or-later
/** Shared components (FR-022) and the data table (FR-023). */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Breadcrumbs } from '../src/components/Breadcrumbs.js';
import { Button } from '../src/components/Button.js';
import { CopyButton, ShareButton } from '../src/components/copy.js';
import {
  DataTable,
  compareValues,
  normalise,
  visibleRows,
  type Column,
} from '../src/components/DataTable.js';
import { Field } from '../src/components/Field.js';
import { ResultPanel } from '../src/components/ResultPanel.js';

const writeText = vi.fn<(text: string) => Promise<void>>();

function stubClipboard(): void {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'share');
});

describe('shared components (FR-022)', () => {
  it('FR-022 buttons default to type=button and carry their variant', () => {
    render(
      <Button variant="primary" size="sm">
        Go
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toMatch(/primary/);
  });

  it('FR-022 copy writes the text, says so, then resets', async () => {
    stubClipboard();
    vi.useFakeTimers();
    render(<CopyButton text={() => 'U+0041'} aria-label="Copy the code point" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy the code point' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith('U+0041');
    expect(screen.getByRole('status').textContent).toBe('Copied');
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('FR-022 copy says when the clipboard refuses', async () => {
    stubClipboard();
    writeText.mockRejectedValue(new Error('denied'));
    render(<CopyButton text="x" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
      await Promise.resolve();
    });
    expect(screen.getByRole('status').textContent).toBe('Could not copy');
  });

  it('FR-022 share uses the system sheet, else copies the link', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<ShareButton url="https://example.test/#/char/U+0041" title="A" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share' }));
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledWith({ title: 'A', url: 'https://example.test/#/char/U+0041' });
    cleanup();

    Reflect.deleteProperty(navigator, 'share');
    stubClipboard();
    render(<ShareButton url="https://example.test/" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith('https://example.test/');
    expect(screen.getByRole('status').textContent).toBe('Link copied');
  });

  it('FR-022 fields tie their label and hint, or error, to the control', () => {
    const note = (input: HTMLElement): string | undefined =>
      document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent;
    const { rerender } = render(
      <Field label="Pattern" hint="A regular expression">
        {(props) => <input {...props} />}
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Pattern' });
    expect(note(input)).toBe('A regular expression');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    rerender(
      <Field label="Pattern" hint="A regular expression" error="Unclosed group">
        {(props) => <input {...props} />}
      </Field>,
    );
    expect(note(input)).toBe('Unclosed group');
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('FR-022 breadcrumbs link each level and mark the current page', () => {
    render(
      <Breadcrumbs items={[{ label: 'Blocks', href: '#/blocks' }, { label: 'Basic Latin' }]} />,
    );
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(nav).getByRole('link', { name: 'Blocks' }).getAttribute('href')).toBe('#/blocks');
    expect(within(nav).getByText('Basic Latin').getAttribute('aria-current')).toBe('page');
  });

  it('FR-022 a result panel offers copy and use as input', async () => {
    stubClipboard();
    const onUse = vi.fn();
    render(
      <ResultPanel title="Result" copy="abc" onUse={onUse}>
        <output>abc</output>
      </ResultPanel>,
    );
    const panel = screen.getByRole('region', { name: 'Result' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Use as input' }));
    expect(onUse).toHaveBeenCalledOnce();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Copy' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith('abc');
  });
});

interface Row {
  readonly name: string;
  readonly kind: string;
  readonly n: number;
}

const ROWS: readonly Row[] = [
  { name: 'Greek and Coptic', kind: 'letter', n: 135 },
  { name: 'Basic Latin', kind: 'letter', n: 128 },
  { name: 'Arrows', kind: 'symbol', n: 112 },
  { name: 'Item 10', kind: 'symbol', n: 9 },
  { name: 'Item 9', kind: 'symbol', n: 10 },
];

const COLUMNS: readonly Column<Row>[] = [
  { id: 'name', header: 'Name', value: (r) => r.name },
  { id: 'kind', header: 'Kind', value: (r) => r.kind, filter: 'select' },
  { id: 'n', header: 'Count', value: (r) => r.n, align: 'end', searchable: false },
];

const names = (): string[] =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((tr) => tr.querySelector('td')?.textContent ?? '');

describe('data table (FR-023)', () => {
  it('FR-023 searches loosely and sorts numbers inside text naturally', () => {
    expect(normalise('Greek_and-Coptic')).toBe(normalise('greek and coptic'));
    expect(compareValues('Item 9', 'Item 10')).toBeLessThan(0);
    expect(compareValues(9, 10)).toBeLessThan(0);
    const sorted = visibleRows(ROWS, COLUMNS, '', {}, { id: 'name', dir: 'asc' });
    expect(sorted.map((r) => r.name)).toEqual([
      'Arrows',
      'Basic Latin',
      'Greek and Coptic',
      'Item 9',
      'Item 10',
    ]);
  });

  it('FR-023 filters by search and column, counts, sorts and clears', () => {
    render(<DataTable rows={ROWS} columns={COLUMNS} rowKey={(r) => r.name} label="Blocks" />);
    const table = screen.getByRole('table', { name: 'Blocks' });
    expect(within(table).getAllByRole('row')).toHaveLength(ROWS.length + 1);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'greek-and' } });
    expect(names()).toEqual(['Greek and Coptic']);
    expect(screen.getByText('1 of 5')).toBeTruthy();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by Kind' }), {
      target: { value: 'symbol' },
    });
    expect(names()).toHaveLength(3);

    const count = screen.getByRole('columnheader', { name: /Count/ });
    fireEvent.click(within(count).getByRole('button'));
    expect(count.getAttribute('aria-sort')).toBe('ascending');
    expect(names()).toEqual(['Item 10', 'Item 9', 'Arrows']);
    fireEvent.click(within(count).getByRole('button'));
    expect(count.getAttribute('aria-sort')).toBe('descending');

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(names()).toHaveLength(5);
  });

  it('FR-023 stripes rows and says when nothing matches', () => {
    render(<DataTable rows={ROWS} columns={COLUMNS} rowKey={(r) => r.name} label="Blocks" />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.dataset.odd)).toEqual([
      undefined,
      'true',
      undefined,
      'true',
      undefined,
    ]);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    expect(screen.getByText('Nothing matches.')).toBeTruthy();
  });
});
