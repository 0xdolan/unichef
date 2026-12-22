// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * A virtualised grid of characters: only the rows in view are rendered and described, so
 * a block of 65,534 code points or a search with 10,000 results scrolls smoothly. Cells
 * come in three sizes, remembered in the browser, and stretch to fill each row (FR-026).
 */

import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { cx } from '../../components/Button.js';
import { t, type MessageKey } from '../../i18n/index.js';
import { charHref, cpLabel, useUcd, type UcdService } from '../../lib/ucd.js';
import type { CharCell } from '../../worker/ucd-protocol.js';
import styles from './Chars.module.css';

const OVERSCAN = 4;

export type GridSize = 's' | 'm' | 'l';

/** Each size's smallest cell width and its row height, in px. */
export const SIZES: Readonly<Record<GridSize, { cell: number; row: number; label: MessageKey }>> = {
  s: { cell: 56, row: 64, label: 'grid.small' },
  m: { cell: 76, row: 84, label: 'grid.medium' },
  l: { cell: 112, row: 124, label: 'grid.large' },
};

const SIZE_KEYS: readonly GridSize[] = ['s', 'm', 'l'];
const SIZE_KEY = 'unichef.grid-size';

function savedSize(): GridSize {
  try {
    const saved = localStorage.getItem(SIZE_KEY);
    return saved === 's' || saved === 'l' ? saved : 'm';
  } catch {
    return 'm';
  }
}

/** The grid size, shared by every grid and saved for the next visit. */
export function useGridSize(): readonly [GridSize, (size: GridSize) => void] {
  const [size, setSize] = useState(savedSize);
  return [
    size,
    (next) => {
      setSize(next);
      try {
        localStorage.setItem(SIZE_KEY, next);
      } catch {
        // Storage is off (private mode): the choice lasts for this page.
      }
    },
  ];
}

function SizeControl({
  size,
  onChange,
}: {
  readonly size: GridSize;
  readonly onChange: (size: GridSize) => void;
}): ReactNode {
  return (
    <div className={styles.sizes} role="group" aria-label={t('grid.size')}>
      {SIZE_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={size === key}
          className={styles.sizeButton}
          onClick={() => {
            onChange(key);
          }}
        >
          {t(SIZES[key].label)}
        </button>
      ))}
    </div>
  );
}

/** A cell's glyph; a character with no visible form shows its name (`⟨NULL⟩`) in small type. */
function Glyph({ glyph }: { readonly glyph: string }): ReactNode {
  const standIn = glyph.startsWith('⟨') && glyph.endsWith('⟩');
  return (
    <span className={standIn ? styles.standIn : styles.glyph} dir="auto" aria-hidden="true">
      {standIn ? glyph.slice(1, -1) : glyph}
    </span>
  );
}

/** Cells already described, shared by every grid: the UCD never changes in a session. */
const cache = new Map<number, CharCell>();

/** Describes the code points not in the cache yet, re-rendering when they arrive. */
function useCells(ucd: UcdService, codePoints: readonly number[]): void {
  const [, setVersion] = useState(0);
  const missing = codePoints.filter((cp) => !cache.has(cp));
  const key = missing.join(',');
  useEffect(() => {
    if (key === '') return;
    let live = true;
    ucd.call({ kind: 'cells', codePoints: key.split(',').map(Number) }).then(
      (cells) => {
        for (const cell of cells) cache.set(cell.cp, cell);
        if (live) setVersion((v) => v + 1);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [ucd, key]);
}

export function CharGrid({
  codePoints,
  label,
  toolbar,
}: {
  readonly codePoints: readonly number[];
  /** Accessible name of the grid, e.g. the block's name. */
  readonly label: string;
  /** Shown above the grid, before the size buttons: a count, a filter. */
  readonly toolbar?: ReactNode;
}): ReactNode {
  const ucd = useUcd();
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useGridSize();
  const { cell: cellWidth, row: rowHeight } = SIZES[size];
  const [width, setWidth] = useState(SIZES.m.cell * 8);
  const columns = Math.max(1, Math.floor(width / cellWidth));
  const rows = Math.ceil(codePoints.length / columns);

  const virtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    overscan: OVERSCAN,
    onChange: (instance) => {
      const measured = instance.scrollRect?.width;
      if (measured !== undefined && measured > 0) setWidth(measured);
    },
  });
  const items = virtualizer.getVirtualItems();
  const first = (items[0]?.index ?? 0) * columns;
  const last = ((items.at(-1)?.index ?? -1) + 1) * columns;
  useCells(ucd, codePoints.slice(first, last));
  // A new size changes every row's height.
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rowHeight]);

  return (
    <section className={styles.gridBox} aria-label={label}>
      <div className={styles.gridBar}>
        <div className={styles.gridInfo}>{toolbar}</div>
        <SizeControl size={size} onChange={setSize} />
      </div>
      <div ref={scroller} className={cx(styles.scroller, styles[`size-${size}`])}>
        <div
          role="list"
          aria-label={label}
          className={styles.grid}
          style={{ height: virtualizer.getTotalSize() }}
        >
          {items.map((row) => (
            <div
              key={row.key}
              role="none"
              className={styles.row}
              style={{
                height: rowHeight,
                transform: `translateY(${String(row.start)}px)`,
              }}
            >
              {codePoints.slice(row.index * columns, (row.index + 1) * columns).map((cp, i) => {
                const cell = cache.get(cp);
                const label = cpLabel(cp);
                return (
                  <div
                    key={cp}
                    role="listitem"
                    aria-setsize={codePoints.length}
                    aria-posinset={row.index * columns + i + 1}
                    className={styles.cell}
                    style={{ width: `${String(100 / columns)}%` }}
                    data-gc={cell?.gc}
                  >
                    {/* The name is hidden text, not an aria-label, so it starts with the visible code point (WCAG 2.5.3). */}
                    <a href={charHref(cp)} title={cell?.name}>
                      <Glyph glyph={cell?.glyph ?? ''} />
                      <span className="visually-hidden">U+</span>
                      <span className={styles.cp}>{label.slice(2)}</span>
                      {cell !== undefined && (
                        <>
                          {' '}
                          <span className="visually-hidden">{cell.name}</span>
                        </>
                      )}
                    </a>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {codePoints.length === 0 && <p className={styles.empty}>{t('chars.none')}</p>}
      </div>
    </section>
  );
}
