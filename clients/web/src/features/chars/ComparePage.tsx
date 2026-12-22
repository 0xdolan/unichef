// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Characters side by side (`#/compare/U+0041,U+0391`): every field and escape in one table,
 * up to COMPARE_MAX characters, added and removed in place, rows that differ marked (FR-025).
 */

import { useState, type ReactNode } from 'react';

import { Breadcrumbs } from '../../components/Breadcrumbs.js';
import { Button } from '../../components/Button.js';
import { CopyButton, ShareButton } from '../../components/copy.js';
import { Field, inputClass } from '../../components/Field.js';
import { CloseIcon, PlusIcon } from '../../components/icons.js';
import { t } from '../../i18n/index.js';
import { codePointOf } from '../../lib/quick-find.js';
import { charHref, cpLabel } from '../../lib/ucd.js';
import type { CharDetail } from '../../worker/ucd-protocol.js';
import { Value, parseCodePoint } from './CharPage.js';
import { fieldLabel, fieldOf, glyphOf, grouped } from './char-view.js';
import styles from './CharPage.module.css';
import { useLookups } from './lookup.js';

/** How many characters a comparison holds. */
export const COMPARE_MAX = 5;

/** The example on an empty page: Latin, Greek and Cyrillic capital A look alike. */
const EXAMPLE = [0x41, 0x391, 0x410];

/** `U+0041,U+0391` → the code points, repeats and anything not a code point dropped. */
export function parseCompare(param: string): {
  cps: readonly number[];
  skipped: readonly string[];
} {
  const cps: number[] = [];
  const skipped: string[] = [];
  for (const part of param.split(',')) {
    if (part === '') continue;
    const cp = parseCodePoint(part);
    if (cp === null) skipped.push(part);
    else if (!cps.includes(cp)) cps.push(cp);
  }
  return { cps: cps.slice(0, COMPARE_MAX), skipped };
}

export const compareHref = (cps: readonly number[]): string =>
  `#/compare/${cps.map(cpLabel).join(',')}`;

interface Row {
  readonly field: string;
  readonly label: string;
  readonly values: readonly string[];
}

/** One table section per property group, then the escapes. */
function sections(
  details: readonly CharDetail[],
): readonly { title: string; rows: readonly Row[] }[] {
  const first = details[0];
  if (first === undefined) return [];
  const value = (d: CharDetail, field: string) => fieldOf(d, field);
  const groups = grouped(first.fields).map((group) => ({
    title: t(group.title),
    rows: group.rows.map(([field]) => ({
      field,
      label: fieldLabel(field),
      values: details.map((d) => value(d, field)),
    })),
  }));
  const escapes = {
    title: t('char.escapes'),
    rows: first.escapes.map(([format]) => ({
      field: format,
      label: format,
      values: details.map((d) => d.escapes.find(([f]) => f === format)?.[1] ?? ''),
    })),
  };
  return [...groups, escapes];
}

const differs = (row: Row): boolean => new Set(row.values).size > 1;

/** The table as tab-separated text, one row per field, for a spreadsheet. */
export function compareText(details: readonly CharDetail[]): string {
  const head = [t('compare.property'), ...details.map((d) => cpLabel(d.cp))];
  const body = sections(details).flatMap((s) => s.rows.map((r) => [r.label, ...r.values]));
  return [head, ...body].map((cells) => cells.join('\t')).join('\n');
}

function AddForm({ cps }: { readonly cps: readonly number[] }): ReactNode {
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const full = cps.length >= COMPARE_MAX;
  return (
    <form
      className={styles.addForm}
      onSubmit={(e) => {
        e.preventDefault();
        const cp = codePointOf(query);
        if (cp === null) {
          setError(t('compare.notChar', { query: query.trim() }));
          return;
        }
        if (cps.includes(cp)) {
          setError(t('compare.already', { cp: cpLabel(cp) }));
          return;
        }
        setError(null);
        setQuery('');
        window.location.hash = compareHref([...cps, cp]);
      }}
    >
      <Field
        label={t('compare.add')}
        hint={full ? t('compare.full', { max: COMPARE_MAX }) : t('compare.addHint')}
        error={error}
      >
        {(control) => (
          <input
            {...control}
            className={inputClass}
            value={query}
            disabled={full}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setQuery(e.target.value);
              setError(null);
            }}
          />
        )}
      </Field>
      <Button type="submit" variant="primary" disabled={full || query === ''}>
        <PlusIcon /> {t('compare.addButton')}
      </Button>
    </form>
  );
}

function Table({
  details,
  onlyDiffs,
}: {
  readonly details: readonly CharDetail[];
  readonly onlyDiffs: boolean;
}): ReactNode {
  const cps = details.map((d) => d.cp);
  return (
    // A focusable scroller, so a keyboard can scroll a table wider than a phone.
    <div className={styles.scroller} tabIndex={0} role="region" aria-label={t('compare.table')}>
      <table className={styles.compare}>
        <thead>
          <tr>
            <th scope="col" className={styles.corner}>
              {t('compare.property')}
            </th>
            {details.map((d) => {
              const { glyph, standIn } = glyphOf(d);
              const cp = cpLabel(d.cp);
              return (
                <th key={d.cp} scope="col">
                  <div className={styles.colHead}>
                    <span
                      className={styles.smallGlyph}
                      data-stand-in={standIn || undefined}
                      aria-hidden="true"
                    >
                      {glyph}
                    </span>
                    <a href={charHref(d.cp)} className={styles.cp}>
                      {cp}
                    </a>
                    <Button
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={t('compare.remove', { cp })}
                      onClick={() => {
                        window.location.hash = compareHref(cps.filter((c) => c !== d.cp));
                      }}
                    >
                      <CloseIcon />
                    </Button>
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        {sections(details).map((section) => {
          const rows = section.rows.filter((r) => !onlyDiffs || differs(r));
          if (rows.length === 0) return null;
          return (
            <tbody key={section.title}>
              <tr className={styles.groupRow}>
                <th scope="colgroup" colSpan={details.length + 1}>
                  <span className={styles.groupLabel}>{section.title}</span>
                </th>
              </tr>
              {rows.map((row) => (
                <tr
                  key={row.field}
                  data-differs={(details.length > 1 && differs(row)) || undefined}
                >
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, i) => (
                    <td key={cps[i]}>
                      <Value field={row.field} value={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

export function ComparePage({ param }: { readonly param: string }): ReactNode {
  const { cps, skipped } = parseCompare(param);
  const lookup = useLookups(cps.map((cp) => ({ kind: 'char', cp }) as const));
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const details = lookup.state === 'done' ? lookup.value : [];

  return (
    <main id="main" className={styles.page}>
      <Breadcrumbs
        items={[{ label: t('chars.title'), href: '#/chars' }, { label: t('compare.title') }]}
      />
      <header className={styles.pageHead}>
        <h1 className={styles.name}>{t('compare.title')}</h1>
        <p className={styles.muted}>{t('compare.lead', { max: COMPARE_MAX })}</p>
      </header>

      <div className={styles.toolbar}>
        <AddForm cps={cps} />
        {cps.length > 0 && (
          <div className={styles.actions}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={onlyDiffs}
                onChange={(e) => {
                  setOnlyDiffs(e.target.checked);
                }}
              />
              {t('compare.onlyDiffs')}
            </label>
            <CopyButton
              disabled={details.length === 0}
              text={() => compareText(details)}
              label={t('compare.copy')}
              copiedLabel={t('ui.copied')}
            />
            <ShareButton url={window.location.href} title={t('compare.title')} />
            <Button
              variant="ghost"
              onClick={() => {
                window.location.hash = '#/compare';
              }}
            >
              {t('compare.clear')}
            </Button>
          </div>
        )}
      </div>

      {skipped.length > 0 && (
        <p className={styles.muted} role="status">
          {t('compare.skipped', { items: skipped.join(', ') })}
        </p>
      )}

      {cps.length === 0 ? (
        <p className={styles.empty}>
          {t('compare.empty')} <a href={compareHref(EXAMPLE)}>{t('compare.example')}</a>
        </p>
      ) : lookup.state === 'error' ? (
        <p role="alert">{lookup.error.message}</p>
      ) : lookup.state === 'loading' ? (
        <p className={styles.muted}>{t('chars.searching')}</p>
      ) : (
        <Table details={details} onlyDiffs={onlyDiffs} />
      )}
    </main>
  );
}
