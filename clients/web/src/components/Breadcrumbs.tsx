// SPDX-License-Identifier: GPL-3.0-or-later
/** Where a page sits (FR-022): links up the trail, the current page last and unlinked. */
import type { ReactNode } from 'react';

import { t } from '../i18n/index.js';
import styles from './Breadcrumbs.module.css';
import { ChevronIcon } from './icons.js';

export interface Crumb {
  readonly label: ReactNode;
  /** Left out for the current page. */
  readonly href?: string;
}

export function Breadcrumbs({ items }: { readonly items: readonly Crumb[] }): ReactNode {
  return (
    <nav aria-label={t('nav.breadcrumb')} className={styles.crumbs}>
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            {i > 0 && <ChevronIcon />}
            {item.href === undefined ? (
              <span aria-current="page">{item.label}</span>
            ) : (
              <a href={item.href}>{item.label}</a>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
