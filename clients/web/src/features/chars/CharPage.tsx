// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * One character (`#/char/U+0645`): a large glyph, every §4.6 field in groups, aliases and
 * escapes (FR-005), with copy for each form, back, previous, home and next, and arrow keys
 * (FR-024).
 */

import { useEffect, type ReactNode } from 'react';

import { Breadcrumbs } from '../../components/Breadcrumbs.js';
import { buttonClass, Button } from '../../components/Button.js';
import { CopyButton, ShareButton } from '../../components/copy.js';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BackIcon,
  CompareIcon,
  GridIcon,
} from '../../components/icons.js';
import { t } from '../../i18n/index.js';
import { modified, typing } from '../../lib/keys.js';
import { charHref, cpLabel } from '../../lib/ucd.js';
import type { CharDetail } from '../../worker/ucd-protocol.js';
import { fieldLabel, fieldOf, glyphOf, grouped, items, MAX_CODE_POINT } from './char-view.js';
import styles from './CharPage.module.css';
import { blockSlug, useLookup } from './lookup.js';

/** `U+0645` → 0x645; anything else, or past U+10FFFF, is null. */
export function parseCodePoint(param: string): number | null {
  const match = /^U\+([0-9A-F]{1,6})$/i.exec(param);
  if (match === null) return null;
  const cp = parseInt(match[1] ?? '', 16);
  return cp <= MAX_CODE_POINT ? cp : null;
}

/** A field's value, with blocks and scripts as links and lists as chips. */
export function Value({
  field,
  value,
}: {
  readonly field: string;
  readonly value: string;
}): ReactNode {
  if (value === '') return <span className={styles.muted}>—</span>;
  if (field === 'block') return <a href={`#/blocks/${blockSlug(value)}`}>{value}</a>;
  if (field === 'script' || field === 'scx')
    return (
      <span className={styles.chips}>
        {items(value).map((sc) => (
          <a key={sc} href={`#/scripts/${sc}`}>
            {sc}
          </a>
        ))}
      </span>
    );
  if (field === 'flags')
    return (
      <span className={styles.chips}>
        {items(value).map((flag) => (
          <span key={flag} className={styles.chip}>
            {flag}
          </span>
        ))}
      </span>
    );
  return value;
}

/** ← and → step to the neighbouring character from anywhere outside a field. */
function useArrowKeys(cp: number | null): void {
  useEffect(() => {
    if (cp === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (modified(e) || e.shiftKey || typing(e.target)) return;
      const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      const to = cp + step;
      if (step === 0 || to < 0 || to > MAX_CODE_POINT) return;
      e.preventDefault();
      window.location.hash = charHref(to);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [cp]);
}

function Pager({ cp }: { readonly cp: number }): ReactNode {
  const look = buttonClass({ size: 'sm' });
  return (
    <nav className={styles.pager} aria-label={t('char.pager')}>
      {window.history.length > 1 && (
        <Button
          size="sm"
          variant="ghost"
          className={styles.back}
          onClick={() => {
            window.history.back();
          }}
        >
          <BackIcon /> {t('char.back')}
        </Button>
      )}
      {cp > 0 && (
        <a className={look} href={charHref(cp - 1)} rel="prev">
          <ArrowLeftIcon /> {t('char.prev')} <span className={styles.cp}>{cpLabel(cp - 1)}</span>
        </a>
      )}
      <a className={look} href="#/chars">
        <GridIcon /> {t('char.home')}
      </a>
      {cp < MAX_CODE_POINT && (
        <a className={look} href={charHref(cp + 1)} rel="next">
          {t('char.next')} <span className={styles.cp}>{cpLabel(cp + 1)}</span> <ArrowRightIcon />
        </a>
      )}
      <span className={styles.keys} aria-hidden="true">
        {t('char.keys')}
      </span>
    </nav>
  );
}

function Hero({ detail }: { readonly detail: CharDetail }): ReactNode {
  const { glyph, standIn } = glyphOf(detail);
  const name = fieldOf(detail, 'name');
  const block = fieldOf(detail, 'block');
  const cp = cpLabel(detail.cp);
  return (
    <section className={styles.hero} aria-labelledby="char-title">
      <div className={styles.glyph} data-stand-in={standIn || undefined} aria-hidden="true">
        {glyph}
      </div>
      <div className={styles.heroText}>
        <p className={styles.cpBig} aria-hidden="true">
          {cp}
        </p>
        <h1 id="char-title" className={styles.name}>
          <span className="visually-hidden">{cp}</span> {name}
        </h1>
        <p className={styles.facts}>
          <span className={styles.chip}>{fieldOf(detail, 'gc')}</span>
          {block !== '' && <a href={`#/blocks/${blockSlug(block)}`}>{block}</a>}
          <span>{t('char.since', { age: fieldOf(detail, 'age') })}</span>
        </p>
        {standIn && <p className={styles.muted}>{t('char.standIn')}</p>}
        <div className={styles.actions}>
          <CopyButton
            variant="primary"
            text={detail.text}
            label={t('char.copyChar')}
            copiedLabel={t('ui.copied')}
          />
          <CopyButton text={cp} label={t('char.copyCp', { cp })} copiedLabel={t('ui.copied')} />
          <CopyButton text={name} label={t('char.copyName')} copiedLabel={t('ui.copied')} />
          <ShareButton url={window.location.href} title={`${cp} ${name}`} />
          <a className={buttonClass({ variant: 'ghost' })} href={`#/compare/${cp}`}>
            <CompareIcon /> {t('char.compare')}
          </a>
        </div>
      </div>
    </section>
  );
}

function Rows({
  rows,
  copyLabel,
  value,
}: {
  readonly rows: readonly (readonly [string, string])[];
  readonly copyLabel: (field: string) => string;
  readonly value: (field: string, value: string) => ReactNode;
}): ReactNode {
  return (
    <dl className={styles.rows}>
      {rows.map(([field, text]) => (
        <div key={`${field}:${text}`} className={styles.row}>
          <dt>{fieldLabel(field)}</dt>
          <dd>
            <span className={styles.value}>{value(field, text)}</span>
            {text !== '' && (
              <CopyButton
                size="sm"
                variant="ghost"
                iconOnly
                text={text}
                aria-label={copyLabel(field)}
                copiedLabel={t('ui.copied')}
              />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Card({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <section className={styles.card} aria-labelledby={id}>
      <h2 id={id} className={styles.cardTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function CharPage({ param }: { readonly param: string }): ReactNode {
  const cp = parseCodePoint(param);
  const lookup = useLookup(cp === null ? null : { kind: 'char', cp });
  useArrowKeys(cp);

  if (cp === null || lookup?.state === 'error') {
    return (
      <main id="main" className={styles.page}>
        <Breadcrumbs items={[{ label: t('chars.title'), href: '#/chars' }, { label: param }]} />
        <p>{t('char.invalid', { param })}</p>
        <a href="#/chars">{t('chars.title')}</a>
      </main>
    );
  }
  if (lookup?.state !== 'done') {
    return (
      <main id="main" className={styles.page}>
        <p className={styles.muted}>{t('chars.searching')}</p>
      </main>
    );
  }

  const detail = lookup.value;
  const block = fieldOf(detail, 'block');
  return (
    <main id="main" className={styles.page}>
      <div className={styles.top}>
        <Breadcrumbs
          items={[
            { label: t('chars.title'), href: '#/chars' },
            ...(block === '' ? [] : [{ label: block, href: `#/blocks/${blockSlug(block)}` }]),
            { label: cpLabel(cp) },
          ]}
        />
        <Pager cp={cp} />
      </div>
      <Hero detail={detail} />
      <div className={styles.cards}>
        {grouped(detail.fields).map((group) => (
          <Card key={group.id} id={`group-${group.id}`} title={t(group.title)}>
            <Rows
              rows={group.rows}
              copyLabel={(field) => t('char.copyField', { field: fieldLabel(field) })}
              value={(field, text) => <Value field={field} value={text} />}
            />
          </Card>
        ))}
        {detail.aliases.length > 0 && (
          <Card id="char-aliases" title={t('char.aliases')}>
            <Rows
              rows={detail.aliases.map(({ alias, type }) => [type, alias] as const)}
              copyLabel={(type) => t('char.copyAlias', { type })}
              value={(_, alias) => alias}
            />
          </Card>
        )}
        <Card id="char-escapes" title={t('char.escapes')}>
          <Rows
            rows={detail.escapes}
            copyLabel={(format) => t('char.copy', { format })}
            value={(_, text) => <code>{text}</code>}
          />
        </Card>
      </div>
    </main>
  );
}
