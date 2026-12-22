// SPDX-License-Identifier: GPL-3.0-or-later
/** Unicode blocks (`#/blocks`) and one block's characters (`#/blocks/Basic_Latin`). */

import { useMemo, type ReactNode } from 'react';

import { Breadcrumbs } from '../../components/Breadcrumbs.js';
import { DataTable, type Column } from '../../components/DataTable.js';
import { t } from '../../i18n/index.js';
import type { BlockInfo } from '../../worker/ucd-protocol.js';
import { CharGrid } from './CharGrid.js';
import styles from './Chars.module.css';
import { blockSlug, hexRange, looseName, useLookup } from './lookup.js';

const PLANES: Readonly<Record<number, string>> = {
  0: 'BMP',
  1: 'SMP',
  2: 'SIP',
  3: 'TIP',
  14: 'SSP',
  15: 'SPUA-A',
  16: 'SPUA-B',
};

/** `Plane 1 (SMP)`: the plane a block starts in. */
export const planeLabel = (start: number): string => {
  const n = start >> 16;
  const name = PLANES[n];
  return t('blocks.planeOf', { n, name: name === undefined ? '' : ` (${name})` });
};

const COLUMNS: readonly Column<BlockInfo>[] = [
  {
    id: 'range',
    header: t('blocks.range'),
    value: (b) => hexRange(b.start, b.end),
    sortValue: (b) => b.start,
    mono: true,
  },
  {
    id: 'name',
    header: t('blocks.name'),
    value: (b) => b.name,
    cell: (b) => <a href={`#/blocks/${blockSlug(b.name)}`}>{b.name}</a>,
  },
  {
    id: 'plane',
    header: t('blocks.plane'),
    value: (b) => planeLabel(b.start),
    sortValue: (b) => b.start >> 16,
    filter: 'select',
    searchable: false,
    nowrap: true,
  },
  {
    id: 'assigned',
    header: t('blocks.assigned'),
    value: (b) => b.assigned,
    cell: (b) => `${b.assigned.toLocaleString()} / ${(b.end - b.start + 1).toLocaleString()}`,
    align: 'end',
    searchable: false,
    nowrap: true,
  },
];

function BlockList({ blocks }: { readonly blocks: readonly BlockInfo[] }): ReactNode {
  return (
    <DataTable
      rows={blocks}
      columns={COLUMNS}
      rowKey={(b) => b.start}
      label={t('blocks.title')}
      searchLabel={t('blocks.filter')}
      countLabel={(shown, total) =>
        t('blocks.count', { shown: shown.toLocaleString(), total: total.toLocaleString() })
      }
    />
  );
}

function Block({ block }: { readonly block: BlockInfo }): ReactNode {
  const codePoints = useMemo(
    () => Array.from({ length: block.end - block.start + 1 }, (_, i) => block.start + i),
    [block],
  );
  return (
    <>
      <p className={styles.muted}>
        <span className={styles.cpText}>{hexRange(block.start, block.end)}</span> ·{' '}
        {t('blocks.assignedOf', {
          assigned: block.assigned.toLocaleString(),
          size: codePoints.length.toLocaleString(),
        })}
      </p>
      <CharGrid codePoints={codePoints} label={block.name} />
    </>
  );
}

export function BlocksPage({ param }: { readonly param: string }): ReactNode {
  const lookup = useLookup({ kind: 'blocks' });
  const blocks = lookup?.state === 'done' ? lookup.value : null;
  const block = param === '' ? null : blocks?.find((b) => looseName(b.name) === looseName(param));

  return (
    <main id="main" className={styles.page}>
      {param !== '' && (
        <Breadcrumbs
          items={[{ label: t('blocks.title'), href: '#/blocks' }, { label: block?.name ?? param }]}
        />
      )}
      <h1 className={styles.title}>{block?.name ?? t('blocks.title')}</h1>
      {lookup?.state === 'error' && <p className={styles.error}>{lookup.error.message}</p>}
      {blocks === null && lookup?.state !== 'error' && (
        <p className={styles.muted}>{t('chars.searching')}</p>
      )}
      {blocks !== null && param === '' && <BlockList blocks={blocks} />}
      {blocks !== null && param !== '' && block === undefined && (
        <p>{t('blocks.unknown', { name: param })}</p>
      )}
      {block !== null && block !== undefined && <Block block={block} />}
    </main>
  );
}
