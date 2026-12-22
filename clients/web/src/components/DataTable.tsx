// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The one data table (FR-023): a search over every searchable column, a filter per column
 * that asks for one, sorting from the column headers, alternating and hover row colours and a
 * header that stays in view. Past VIRTUAL_AFTER rows only the rows in view are in the DOM.
 */
import { useVirtualizer } from '@tanstack/react-virtual';
import { useDeferredValue, useId, useMemo, useRef, useState, type ReactNode } from 'react';

import { t } from '../i18n/index.js';
import { Button, cx } from './Button.js';
import styles from './DataTable.module.css';
import { inputClass } from './Field.js';
import { ArrowDownIcon, ArrowUpIcon, SearchIcon, SortIcon } from './icons.js';

export type CellValue = string | number;

export interface Column<T> {
  readonly id: string;
  readonly header: string;
  /** The value that is searched, filtered and sorted on, and shown when `cell` is left out. */
  readonly value: (row: T) => CellValue;
  readonly cell?: (row: T) => ReactNode;
  /** Sorts on this instead of `value`, e.g. a range's start rather than its text. */
  readonly sortValue?: (row: T) => CellValue;
  /** `select` lists the column's distinct values; `text` matches what is typed. */
  readonly filter?: 'select' | 'text';
  readonly sortable?: boolean;
  readonly searchable?: boolean;
  readonly align?: 'start' | 'end';
  /** Code points, ranges and other machine text. */
  readonly mono?: boolean;
  /** Keeps short values on one line; the table scrolls sideways instead. */
  readonly nowrap?: boolean;
}

export type SortDir = 'asc' | 'desc';
export interface Sort {
  readonly id: string;
  readonly dir: SortDir;
}

/** Past this many rows the body is virtualised. */
export const VIRTUAL_AFTER = 500;
const ROW_ESTIMATE = 37;
const OVERSCAN = 12;
/** Rows rendered when there is no layout to measure (a hidden box, or jsdom). */
const INITIAL_ROWS = 50;

/** Case-insensitive; spaces, hyphens and underscores count as the same. */
export const normalise = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim();

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function compareValues(a: CellValue, b: CellValue): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

/** The rows that pass the search and every filter, in sort order. */
export function visibleRows<T>(
  rows: readonly T[],
  columns: readonly Column<T>[],
  query: string,
  filters: Readonly<Record<string, string>>,
  sort: Sort | null,
): readonly T[] {
  const q = normalise(query);
  const searchable = columns.filter((c) => c.searchable !== false);
  const active = columns.filter((c) => (filters[c.id] ?? '') !== '');
  let out = rows.filter(
    (row) =>
      (q === '' || searchable.some((c) => normalise(String(c.value(row))).includes(q))) &&
      active.every((c) => {
        const want = filters[c.id] ?? '';
        const have = String(c.value(row));
        return c.filter === 'select' ? have === want : normalise(have).includes(normalise(want));
      }),
  );
  const column = sort === null ? undefined : columns.find((c) => c.id === sort.id);
  if (column !== undefined && sort !== null) {
    const sign = sort.dir === 'asc' ? 1 : -1;
    out = out
      .map((row, i) => ({ row, i, v: (column.sortValue ?? column.value)(row) }))
      .sort((a, b) => sign * compareValues(a.v, b.v) || a.i - b.i)
      .map((x) => x.row);
  }
  return out;
}

function SortButton({
  column,
  sort,
  onSort,
}: {
  readonly column: Column<unknown>;
  readonly sort: Sort | null;
  readonly onSort: (s: Sort) => void;
}): ReactNode {
  const dir = sort?.id === column.id ? sort.dir : null;
  const Icon = dir === 'asc' ? ArrowUpIcon : dir === 'desc' ? ArrowDownIcon : SortIcon;
  return (
    <button
      type="button"
      className={styles.sort}
      onClick={() => {
        onSort({ id: column.id, dir: dir === 'asc' ? 'desc' : 'asc' });
      }}
    >
      {column.header}
      <Icon />
    </button>
  );
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  label,
  initialSort = null,
  initialQuery = '',
  searchLabel = t('table.search'),
  countLabel,
}: {
  readonly rows: readonly T[];
  readonly columns: readonly Column<T>[];
  readonly rowKey: (row: T) => string | number;
  /** The table's accessible name. */
  readonly label: string;
  readonly initialSort?: Sort | null;
  readonly initialQuery?: string;
  readonly searchLabel?: string;
  /** The status line; "{shown} of {total}" when left out. */
  readonly countLabel?: (shown: number, total: number) => string;
}): ReactNode {
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<Readonly<Record<string, string>>>({});
  const [sort, setSort] = useState<Sort | null>(initialSort);
  // Typing stays responsive on long tables: the filtering catches up a frame later.
  const deferredQuery = useDeferredValue(query);
  const shown = useMemo(
    () => visibleRows(rows, columns, deferredQuery, filters, sort),
    [rows, columns, deferredQuery, filters, sort],
  );
  const choices = useMemo(
    () =>
      Object.fromEntries(
        columns
          .filter((c) => c.filter === 'select')
          .map((c) => [
            c.id,
            [...new Set(rows.map((r) => String(c.value(r))))].sort((a, b) => compareValues(a, b)),
          ]),
      ) as Readonly<Record<string, readonly string[]>>,
    [rows, columns],
  );
  const filtering = query !== '' || Object.values(filters).some((v) => v !== '');

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = shown.length > VIRTUAL_AFTER;
  const virtualizer = useVirtualizer({
    count: virtual ? shown.length : 0,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_ESTIMATE,
    overscan: OVERSCAN,
  });
  const measured = virtualizer.getVirtualItems();
  const items = !virtual
    ? shown.map((_, index) => ({ index, start: 0, end: 0 }))
    : measured.length > 0
      ? measured
      : Array.from({ length: Math.min(INITIAL_ROWS, shown.length) }, (_, index) => ({
          index,
          start: index * ROW_ESTIMATE,
          end: (index + 1) * ROW_ESTIMATE,
        }));
  const before = virtual ? (items[0]?.start ?? 0) : 0;
  const after = virtual ? Math.max(0, virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0)) : 0;

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <SearchIcon />
          <input
            className={inputClass}
            type="search"
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={query}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
        </div>
        {columns
          .filter((c) => c.filter !== undefined)
          .map((c) =>
            c.filter === 'select' ? (
              <select
                key={c.id}
                className={cx(inputClass, styles.filter)}
                aria-label={t('table.filter', { column: c.header })}
                value={filters[c.id] ?? ''}
                onChange={(e) => {
                  setFilters({ ...filters, [c.id]: e.target.value });
                }}
              >
                <option value="">{t('table.all', { column: c.header })}</option>
                {(choices[c.id] ?? []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            ) : (
              <input
                key={c.id}
                className={cx(inputClass, styles.filter)}
                type="search"
                aria-label={t('table.filter', { column: c.header })}
                placeholder={c.header}
                value={filters[c.id] ?? ''}
                onChange={(e) => {
                  setFilters({ ...filters, [c.id]: e.target.value });
                }}
              />
            ),
          )}
        {filtering && (
          <Button
            variant="ghost"
            onClick={() => {
              setQuery('');
              setFilters({});
            }}
          >
            {t('table.clear')}
          </Button>
        )}
        <p className={styles.count} role="status" data-status id={`${id}-count`}>
          {countLabel?.(shown.length, rows.length) ??
            t('table.count', {
              shown: shown.length.toLocaleString(),
              total: rows.length.toLocaleString(),
            })}
        </p>
      </div>
      <div ref={scroller} className={styles.scroller} role="region" tabIndex={0} aria-label={label}>
        <table
          className={styles.table}
          aria-label={label}
          aria-describedby={`${id}-count`}
          aria-rowcount={shown.length + 1}
        >
          <thead>
            <tr aria-rowindex={1}>
              {columns.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  data-align={c.align}
                  aria-sort={
                    sort?.id === c.id
                      ? sort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  {c.sortable === false ? (
                    c.header
                  ) : (
                    <SortButton column={c as Column<unknown>} sort={sort} onSort={setSort} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {before > 0 && (
              <tr aria-hidden="true" className={styles.spacer} style={{ height: before }}>
                <td colSpan={columns.length} />
              </tr>
            )}
            {items.map(({ index }) => {
              const row = shown[index] as T;
              return (
                <tr
                  key={rowKey(row)}
                  aria-rowindex={index + 2}
                  data-index={index}
                  data-odd={index % 2 === 1 || undefined}
                  ref={virtual ? virtualizer.measureElement : undefined}
                >
                  {columns.map((c) => (
                    <td
                      key={c.id}
                      dir="auto"
                      data-align={c.align}
                      data-mono={c.mono === true || undefined}
                      data-nowrap={c.nowrap === true || undefined}
                    >
                      {c.cell?.(row) ?? c.value(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
            {after > 0 && (
              <tr aria-hidden="true" className={styles.spacer} style={{ height: after }}>
                <td colSpan={columns.length} />
              </tr>
            )}
          </tbody>
        </table>
        {shown.length === 0 && <p className={styles.empty}>{t('table.empty')}</p>}
      </div>
    </div>
  );
}
