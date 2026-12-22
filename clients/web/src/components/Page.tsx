// SPDX-License-Identifier: GPL-3.0-or-later
/** The page shell (FR-026): one width, padding and heading block for every content page. */
import type { ReactNode } from 'react';

import { Breadcrumbs, type Crumb } from './Breadcrumbs.js';
import { cx } from './Button.js';
import styles from './Page.module.css';

export function Page({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string | undefined;
}): ReactNode {
  return (
    <main id="main" className={cx(styles.page, className)}>
      {children}
    </main>
  );
}

/** Breadcrumbs, the page's h1, a lead line, facts and actions, wrapping on phones. */
export function PageHead({
  title,
  lead,
  crumbs,
  aside,
  children,
}: {
  readonly title: ReactNode;
  readonly lead?: ReactNode;
  readonly crumbs?: readonly Crumb[] | undefined;
  /** Shown beside the title on wide screens, under it on phones: e.g. pager or actions. */
  readonly aside?: ReactNode;
  /** Below the lead: facts, chips or actions. */
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <header className={styles.head}>
      {crumbs !== undefined && <Breadcrumbs items={crumbs} />}
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{title}</h1>
        {aside !== undefined && <div className={styles.aside}>{aside}</div>}
      </div>
      {lead !== undefined && <p className={styles.lead}>{lead}</p>}
      {children}
    </header>
  );
}
