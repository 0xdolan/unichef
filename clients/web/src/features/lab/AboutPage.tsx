// SPDX-License-Identifier: GPL-3.0-or-later
/** About (`#/about`): versions, UniChef's licence, data notices and every shipped package (FR-029). */

import { VERSION } from '@unichef/core';
import { UCD_VERSION } from '@unichef/core/unicode/index.js';
import { useMemo, useState, type ReactNode } from 'react';
import licences from 'virtual:licenses';

import constants from '../../../../../project.constants.json';

import { Button, buttonClass } from '../../components/Button.js';
import { CopyButton } from '../../components/copy.js';
import { Field } from '../../components/Field.js';
import { Page, PageHead } from '../../components/Page.js';
import { normalise } from '../../components/DataTable.js';
import { t } from '../../i18n/index.js';
import { useApp } from '../../state/store.js';
import styles from './About.module.css';

/** Data the app ships, as listed in THIRD_PARTY_NOTICES.md. */
export const DATA_NOTICES = [
  {
    name: `Unicode Character Database ${UCD_VERSION} and UTS #39 data`,
    copyright: 'Copyright © 1991-2026 Unicode, Inc.',
    license: 'Unicode License v3',
    url: 'https://www.unicode.org/license.txt',
  },
  {
    name: 'WHATWG HTML named character references',
    copyright: 'Copyright © WHATWG (Apple, Google, Mozilla, Microsoft)',
    license: 'CC BY 4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
] as const;

const REPO = constants.REPO_URL;
const GPL = 'https://www.gnu.org/licenses/gpl-3.0.html';

/** The packages whose name or licence contains every word of the query. */
export function filterPackages<T extends { name: string; license: string }>(
  packages: readonly T[],
  query: string,
): readonly T[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return packages;
  return packages.filter((pkg) => {
    const hay = normalise(`${pkg.name} ${pkg.license}`);
    return words.every((word) => hay.includes(word));
  });
}

export function AboutPage(): ReactNode {
  const openTour = useApp((s) => s.setTourOpen);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterPackages(licences, query), [query]);
  const versions = `UniChef ${VERSION}, Unicode ${UCD_VERSION}`;
  return (
    <Page>
      <PageHead
        title={t('about.title')}
        lead={t('about.intro')}
        aside={
          <>
            <Button
              variant="primary"
              onClick={() => {
                openTour(true);
              }}
            >
              {t('about.tour')}
            </Button>
            <a className={buttonClass({ variant: 'secondary' })} href={REPO} rel="noreferrer">
              {t('about.source')}
            </a>
          </>
        }
      />

      <section className={styles.section} aria-labelledby="about-facts">
        <div className={styles.sectionHead}>
          <h2 id="about-facts" className={styles.subtitle}>
            {t('about.facts')}
          </h2>
          <CopyButton text={versions} label={t('about.copyVersions')} />
        </div>
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>{t('about.version')}</dt>
            <dd className={styles.value}>{VERSION}</dd>
          </div>
          <div className={styles.fact}>
            <dt>{t('about.ucd')}</dt>
            <dd className={styles.value}>{UCD_VERSION}</dd>
          </div>
          <div className={styles.fact}>
            <dt>{t('about.licence')}</dt>
            <dd>
              <a href={GPL} rel="noreferrer">
                GPL-3.0-or-later
              </a>
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>{t('about.source')}</dt>
            <dd className={styles.wrap}>
              <a href={REPO} rel="noreferrer">
                {REPO.replace(/^https:\/\//, '')}
              </a>
            </dd>
          </div>
        </dl>
        <p className={styles.muted}>{t('about.offline')}</p>
      </section>

      <section className={styles.section} aria-labelledby="about-data">
        <h2 id="about-data" className={styles.subtitle}>
          {t('about.data')}
        </h2>
        <ul className={styles.notices}>
          {DATA_NOTICES.map((notice) => (
            <li key={notice.name} className={styles.notice}>
              <strong>{notice.name}</strong>
              <span className={styles.muted}>{notice.copyright}</span>
              <a href={notice.url} rel="noreferrer">
                {notice.license}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="about-packages">
        <h2 id="about-packages" className={styles.subtitle}>
          {t('about.packages', { count: licences.length })}
        </h2>
        <div className={styles.filterRow}>
          <Field label={t('about.filter')} className={styles.filter}>
            {(props) => (
              <input
                {...props}
                type="search"
                spellCheck={false}
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
              />
            )}
          </Field>
          <p className={styles.muted} role="status">
            {t('about.shown', { shown: shown.length, total: licences.length })}
          </p>
        </div>
        <ul className={styles.packages}>
          {shown.map((pkg) => (
            <li key={`${pkg.name}@${pkg.version}`}>
              <details className={styles.package}>
                <summary>
                  <span className={styles.pkgName}>{pkg.name}</span>
                  <span className={styles.pkgVersion}>{pkg.version}</span>
                  <span className={styles.badge}>{pkg.license}</span>
                </summary>
                <pre className={styles.licenceText}>
                  {pkg.text === '' ? t('about.noText') : pkg.text}
                </pre>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
