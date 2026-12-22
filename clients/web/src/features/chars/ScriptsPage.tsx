// SPDX-License-Identifier: GPL-3.0-or-later
/** ISO 15924 scripts (`#/scripts`) and one script's characters (`#/scripts/Arab`) (FR-026). */

import { useId, useState, type ReactNode } from 'react';

import { buttonClass } from '../../components/Button.js';
import { DataTable, type Column } from '../../components/DataTable.js';
import { SearchIcon } from '../../components/icons.js';
import { Page, PageHead } from '../../components/Page.js';
import { t } from '../../i18n/index.js';
import type { ScriptInfo } from '../../worker/ucd-protocol.js';
import { CharGrid } from './CharGrid.js';
import styles from './Chars.module.css';
import { useLookup } from './lookup.js';

const scriptName = (name: string): string => name.replace(/_/g, ' ');

const COLUMNS: readonly Column<ScriptInfo>[] = [
  {
    id: 'code',
    header: t('scripts.code'),
    value: (s) => s.code,
    cell: (s) => <a href={`#/scripts/${s.code}`}>{s.code}</a>,
    mono: true,
    nowrap: true,
  },
  { id: 'name', header: t('scripts.name'), value: (s) => scriptName(s.name) },
  {
    id: 'count',
    header: t('scripts.chars'),
    value: (s) => s.count,
    cell: (s) => s.count.toLocaleString(),
    searchable: false,
    align: 'end',
    nowrap: true,
  },
];

function ScriptList({ scripts }: { readonly scripts: readonly ScriptInfo[] }): ReactNode {
  return (
    <DataTable
      rows={scripts}
      columns={COLUMNS}
      rowKey={(s) => s.code}
      label={t('scripts.title')}
      searchLabel={t('scripts.filter')}
      countLabel={(shown, total) => t('scripts.count', { shown, total })}
    />
  );
}

function Script({ code }: { readonly code: string }): ReactNode {
  const id = useId();
  const [extensions, setExtensions] = useState(false);
  const lookup = useLookup({ kind: 'script', code, extensions });
  const crumbs = [{ label: t('scripts.title'), href: '#/scripts' }, { label: code }];
  if (lookup?.state === 'error')
    return (
      <PageHead title={code} crumbs={crumbs}>
        <p>{t('scripts.unknown', { name: code })}</p>
      </PageHead>
    );
  const value = lookup?.state === 'done' ? lookup.value : null;
  const query = `${extensions ? 'scx' : 'sc'}=${code}`;
  return (
    <>
      <PageHead
        title={value === null ? code : scriptName(value.name)}
        crumbs={crumbs}
        aside={
          <a
            className={buttonClass({ size: 'sm' })}
            href={`#/chars?q=${encodeURIComponent(query)}`}
          >
            <SearchIcon /> {t('scripts.search')}
          </a>
        }
      >
        <p className={styles.facts}>
          <span className={styles.chip}>{code}</span>
          <span role="status" data-status>
            {value === null
              ? t('chars.searching')
              : t('scripts.countChars', { count: value.codePoints.length.toLocaleString() })}
          </span>
        </p>
        <label className={styles.check} htmlFor={`${id}-scx`}>
          <input
            id={`${id}-scx`}
            type="checkbox"
            checked={extensions}
            onChange={(e) => {
              setExtensions(e.target.checked);
            }}
          />
          {t('scripts.extensions')}
        </label>
      </PageHead>
      {value !== null && <CharGrid codePoints={value.codePoints} label={value.name} />}
    </>
  );
}

export function ScriptsPage({ param }: { readonly param: string }): ReactNode {
  const lookup = useLookup(param === '' ? { kind: 'scripts' } : null);
  if (param !== '')
    return (
      <Page className={styles.gridPage}>
        <Script key={param} code={param} />
      </Page>
    );
  return (
    <Page>
      <PageHead title={t('scripts.title')} lead={t('scripts.lead')} />
      {lookup?.state === 'error' && <p className={styles.error}>{lookup.error.message}</p>}
      {lookup?.state === 'loading' && <p className={styles.muted}>{t('chars.searching')}</p>}
      {lookup?.state === 'done' && <ScriptList scripts={lookup.value} />}
    </Page>
  );
}
