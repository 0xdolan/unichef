// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The footer under every page: the credit line (FR-011), then the docs, source, downloads,
 * licence, privacy notice, site and version (FR-019).
 */
import { VERSION } from '@unichef/core';
import type { ReactNode } from 'react';

import constants from '../../../../project.constants.json';
import { t, type MessageKey } from '../i18n/index.js';
import styles from './App.module.css';

const AUTHOR = new URL(constants.REPO_URL).pathname.split('/')[1] ?? '';

export const FOOTER_LINKS = {
  author: `https://github.com/${AUTHOR}`,
  docs: '#/docs',
  source: constants.REPO_URL,
  downloads: `${constants.REPO_URL}/releases/latest`,
  licence: `${constants.REPO_URL}/blob/main/LICENSE`,
  privacy: `${constants.REPO_URL}/blob/main/PRIVACY.md`,
  site: constants.PAGES_URL,
  version: `${constants.REPO_URL}/releases/tag/v${VERSION}`,
} as const;

const LINKS: readonly (readonly [keyof typeof FOOTER_LINKS, MessageKey])[] = [
  ['docs', 'footer.docs'],
  ['source', 'footer.source'],
  ['downloads', 'footer.downloads'],
  ['licence', 'footer.licence'],
  ['privacy', 'footer.privacy'],
  ['site', 'footer.site'],
];

/** Links that leave the app; the in-app docs link stays a plain hash link. */
const external = (href: string): string | undefined =>
  href.startsWith('#') ? undefined : 'noreferrer';

export function Footer(): ReactNode {
  return (
    <footer className={styles.footer}>
      <p className={styles.credit}>
        {t('footer.madeWith')}{' '}
        <svg className={styles.heart} viewBox="0 0 16 16" role="img" aria-label={t('footer.love')}>
          <path d="M8 14.5 1.6 8.3A3.9 3.9 0 0 1 8 3.4a3.9 3.9 0 0 1 6.4 4.9Z" />
        </svg>{' '}
        {t('footer.by')}{' '}
        <a href={FOOTER_LINKS.author} rel="noreferrer">
          {AUTHOR}
        </a>
      </p>
      <nav aria-label={t('footer.label')} className={styles.footerLinks}>
        {LINKS.map(([key, label]) => (
          <a key={key} href={FOOTER_LINKS[key]} rel={external(FOOTER_LINKS[key])}>
            {t(label)}
          </a>
        ))}
        <a href={FOOTER_LINKS.version} rel="noreferrer" className={styles.version}>
          v{VERSION}
        </a>
      </nav>
    </footer>
  );
}
