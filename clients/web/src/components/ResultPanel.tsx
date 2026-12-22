// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * A result with its actions (FR-022): a title, an optional meta line (type, size, time), the
 * result itself, and Copy, Use as input and Share where they apply.
 */
import { useId, type ReactNode } from 'react';

import { t } from '../i18n/index.js';
import { Button } from './Button.js';
import { CopyButton, ShareButton, type CopySource } from './copy.js';
import styles from './ResultPanel.module.css';

export function ResultPanel({
  title,
  meta,
  copy,
  onUse,
  share,
  actions,
  children,
}: {
  readonly title: ReactNode;
  readonly meta?: ReactNode;
  /** What Copy writes; no Copy button when left out. */
  readonly copy?: CopySource;
  /** Feeds the result back as the next input; no button when left out. */
  readonly onUse?: () => void;
  /** The link Share sends; no Share button when left out. */
  readonly share?: CopySource;
  /** Any other buttons, placed before the standard ones. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}): ReactNode {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.head}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        {meta !== undefined && <span className={styles.meta}>{meta}</span>}
        <div className={styles.actions}>
          {actions}
          {onUse !== undefined && (
            <Button size="sm" onClick={onUse}>
              {t('ui.useAsInput')}
            </Button>
          )}
          {copy !== undefined && <CopyButton size="sm" text={copy} />}
          {share !== undefined && <ShareButton size="sm" url={share} />}
        </div>
      </div>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
