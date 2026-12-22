// SPDX-License-Identifier: GPL-3.0-or-later
/** Unicode blocks (`#/blocks`) and one block's characters (`#/blocks/Basic_Latin`) (FR-026). */

import { useMemo, type ReactNode } from 'react';

import { buttonClass } from '../../components/Button.js';
import { DataTable, type Column } from '../../components/DataTable.js';
import { ArrowLeftIcon, ArrowRightIcon, SearchIcon } from '../../components/icons.js';
import { Page, PageHead } from '../../components/Page.js';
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

const blockHref = (b: BlockInfo): string => `#/blocks/${blockSlug(b.name)}`;

function Block({
  block,
  prev,
  next,
}: {
  readonly block: BlockInfo;
  readonly prev: BlockInfo | undefined;
  readonly next: BlockInfo | undefined;
}): ReactNode {
  const codePoints = useMemo(
    () => Array.from({ length: block.end - block.start + 1 }, (_, i) => block.start + i),
    [block],
  );
  const pagerLink = buttonClass({ size: 'sm', variant: 'ghost' });
  return (
    <>
      <PageHead
        title={block.name}
        crumbs={[{ label: t('blocks.title'), href: '#/blocks' }, { label: block.name }]}
        aside={
          <nav className={styles.facts} aria-label={t('blocks.pager')}>
            {prev !== undefined && (
              <a className={pagerLink} href={blockHref(prev)} rel="prev" title={prev.name}>
                <ArrowLeftIcon /> {t('blocks.prev')}
              </a>
            )}
            {next !== undefined && (
              <a className={pagerLink} href={blockHref(next)} rel="next" title={next.name}>
                {t('blocks.next')} <ArrowRightIcon />
              </a>
            )}
            <a
              className={buttonClass({ size: 'sm' })}
              href={`#/chars?q=${encodeURIComponent(`blk=${blockSlug(block.name)}`)}`}
            >
              <SearchIcon /> {t('blocks.search')}
            </a>
          </nav>
        }
      >
        <p className={styles.facts}>
          <span className={styles.chip}>{hexRange(block.start, block.end)}</span>
          <span className={styles.chip}>{planeLabel(block.start)}</span>
          <span>
            {t('blocks.assignedOf', {
              assigned: block.assigned.toLocaleString(),
              size: codePoints.length.toLocaleString(),
            })}
          </span>
        </p>
      </PageHead>
      <CharGrid codePoints={codePoints} label={block.name} />
    </>
  );
}

export function BlocksPage({ param }: { readonly param: string }): ReactNode {
  const lookup = useLookup({ kind: 'blocks' });
  const blocks = lookup?.state === 'done' ? lookup.value : null;
  const index =
    param === '' || blocks === null
      ? -1
      : blocks.findIndex((b) => looseName(b.name) === looseName(param));
  const block = blocks?.[index];
  const status = (
    <>
      {lookup?.state === 'error' && <p className={styles.error}>{lookup.error.message}</p>}
      {blocks === null && lookup?.state !== 'error' && (
        <p className={styles.muted}>{t('chars.searching')}</p>
      )}
    </>
  );

  if (param === '')
    return (
      <Page>
        <PageHead title={t('blocks.title')} lead={t('blocks.lead')} />
        {status}
        {blocks !== null && <BlockList blocks={blocks} />}
      </Page>
    );
  if (block === undefined)
    return (
      <Page>
        <PageHead
          title={param}
          crumbs={[{ label: t('blocks.title'), href: '#/blocks' }, { label: param }]}
        />
        {status}
        {blocks !== null && <p>{t('blocks.unknown', { name: param })}</p>}
      </Page>
    );
  return (
    <Page className={styles.gridPage}>
      <Block block={block} prev={blocks?.[index - 1]} next={blocks?.[index + 1]} />
    </Page>
  );
}
