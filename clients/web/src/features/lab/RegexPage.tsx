// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Regex lab (`#/regex?p=…&f=…`): a portable-profile pattern (PRD §4.9) run against test
 * text in a worker, with highlighted matches, the translated pattern and the timeout. The
 * inputs sit beside the results on wide screens (FR-027).
 */

import { DEFAULT_LIMITS } from '@unichef/core';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { routeQuery, useHash } from '../../app/router.js';
import { CopyButton, ShareButton } from '../../components/copy.js';
import { DataTable, type Column } from '../../components/DataTable.js';
import { Field } from '../../components/Field.js';
import { cx } from '../../components/Button.js';
import { Page, PageHead } from '../../components/Page.js';
import { ResultPanel } from '../../components/ResultPanel.js';
import { t } from '../../i18n/index.js';
import { visible } from '../../lib/format.js';
import { RegexClient, UcdError, type RegexService } from '../../lib/ucd.js';
import type { RegexMatch, RegexRun } from '../../worker/ucd-protocol.js';
import styles from './Tools.module.css';

export const RUN_MS = 300;
export const FLAGS = ['i', 'm', 's', 'x'] as const;
/** Longer translations are cut in the viewer; `\p{…}` classes expand to thousands of ranges. */
export const MAX_SHOWN_JS = 20_000;
const MIN_TIMEOUT = 10;
const MAX_TIMEOUT = 60_000;

const DEFAULT_TEXT = 'Café · CAFÉ · café · ٣٤٥ · 🦄 unicorn';

/** Makes the page's regex service; tests supply one that runs in-process. */
export const RegexContext = createContext<() => RegexService>(() => new RegexClient());

type Result =
  | { readonly state: 'running' }
  | { readonly state: 'done'; readonly run: RegexRun; readonly text: string }
  | { readonly state: 'error'; readonly error: UcdError };

function regexHref(pattern: string, flags: string): string {
  const params = new URLSearchParams({ p: pattern });
  if (flags !== '') params.set('f', flags);
  return `#/regex?${params.toString()}`;
}

/** The test text cut into plain and matched pieces. */
function Highlight({ text, run }: { readonly text: string; readonly run: RegexRun }): ReactNode {
  const pieces: ReactNode[] = [];
  let at = 0;
  run.matches.forEach(({ at: [start, end] }, i) => {
    if (start > at) pieces.push(text.slice(at, start));
    pieces.push(
      <mark key={i} className={styles.match} data-empty={start === end || undefined}>
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  });
  pieces.push(text.slice(at));
  return (
    <pre className={styles.text} dir="auto">
      {pieces}
    </pre>
  );
}

interface Row {
  readonly n: number;
  readonly match: RegexMatch;
}

/** The matched text of each match, one per line, for copying. */
export const matchesText = (text: string, run: RegexRun): string =>
  run.matches.map((m) => text.slice(m.at[0], m.at[1])).join('\n');

function MatchTable({ text, run }: { readonly text: string; readonly run: RegexRun }): ReactNode {
  const columns = useMemo((): readonly Column<Row>[] => {
    const names = new Map(run.named.map(([name, index]) => [index, name]));
    const shown = (value: string): string => (value === '' ? '∅' : visible(value));
    return [
      { id: 'n', header: '#', value: (r) => r.n, align: 'end', searchable: false },
      {
        id: 'span',
        header: t('regex.span'),
        value: (r) => `${String(r.match.cp[0])}–${String(r.match.cp[1])}`,
        sortValue: (r) => r.match.cp[0],
        mono: true,
        nowrap: true,
        searchable: false,
      },
      {
        id: 'match',
        header: t('regex.match'),
        value: (r) => shown(text.slice(r.match.at[0], r.match.at[1])),
        mono: true,
      },
      ...Array.from({ length: run.groups }, (_, g): Column<Row> => ({
        id: `g${String(g + 1)}`,
        header: names.get(g + 1) ?? String(g + 1),
        value: (r) => {
          const value = r.match.groups[g];
          return value === null || value === undefined ? '—' : shown(value);
        },
        mono: true,
      })),
    ];
  }, [text, run]);
  const rows = useMemo(() => run.matches.map((match, i) => ({ n: i + 1, match })), [run]);
  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.n}
      label={t('regex.matches')}
      searchLabel={t('regex.filter')}
    />
  );
}

export function RegexPage(): ReactNode {
  const id = useId();
  const query = routeQuery(useHash());
  const [pattern, setPattern] = useState(query.get('p') ?? '\\p{L}+');
  const [flags, setFlags] = useState(query.get('f') ?? 'i');
  const [text, setText] = useState(DEFAULT_TEXT);
  const [timeoutMs, setTimeoutMs] = useState(DEFAULT_LIMITS.regexTimeoutMs);
  const [result, setResult] = useState<Result | null>(null);

  const create = useContext(RegexContext);
  const service = useRef<RegexService | null>(null);
  useEffect(() => {
    const s = create();
    service.current = s;
    return () => {
      s.dispose();
      service.current = null;
    };
  }, [create]);

  useEffect(() => {
    const timer = setTimeout(() => {
      window.history.replaceState(null, '', regexHref(pattern, flags));
      if (pattern === '') {
        setResult(null);
        return;
      }
      setResult({ state: 'running' });
      service.current?.run({ kind: 'regex', pattern, flags, text, timeoutMs }).then(
        (run) => {
          // Spans index the text that ran, which may have changed since.
          setResult({ state: 'done', run, text });
        },
        (exc: unknown) => {
          if (exc instanceof UcdError && exc.code === 'E_CANCELLED') return;
          const error =
            exc instanceof UcdError
              ? exc
              : new UcdError({ code: 'E_INTERNAL', message: String(exc), path: [] });
          setResult({ state: 'error', error });
        },
      );
    }, RUN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [pattern, flags, text, timeoutMs]);

  const toggleFlag = (flag: string) => {
    setFlags((current) =>
      FLAGS.filter((f) => (f === flag ? !current.includes(f) : current.includes(f))).join(''),
    );
  };

  return (
    <Page>
      <PageHead
        title={t('regex.title')}
        lead={t('regex.intro')}
        aside={<ShareButton size="sm" />}
      />
      <div className={styles.layout}>
        <section className={styles.card} aria-labelledby={`${id}-inputs`}>
          <h2 id={`${id}-inputs`} className={styles.cardTitle}>
            {t('regex.inputs')}
          </h2>
          <Field label={t('regex.pattern')}>
            {(props) => (
              <input
                {...props}
                className={cx(props.className, styles.mono)}
                spellCheck={false}
                autoComplete="off"
                value={pattern}
                onChange={(e) => {
                  setPattern(e.target.value);
                }}
              />
            )}
          </Field>
          <div className={styles.row}>
            <fieldset className={cx(styles.flags, styles.grow)}>
              <legend>{t('regex.flags')}</legend>
              {FLAGS.map((flag) => (
                <label key={flag} className={styles.flag} title={t(`regex.flag.${flag}`)}>
                  <input
                    type="checkbox"
                    checked={flags.includes(flag)}
                    onChange={() => {
                      toggleFlag(flag);
                    }}
                  />
                  {flag}
                  <span className="visually-hidden"> {t(`regex.flag.${flag}`)}</span>
                </label>
              ))}
            </fieldset>
            <Field label={t('regex.timeout')} className={styles.narrow}>
              {(props) => (
                <input
                  {...props}
                  type="number"
                  inputMode="numeric"
                  min={MIN_TIMEOUT}
                  max={MAX_TIMEOUT}
                  step={100}
                  value={timeoutMs}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    if (Number.isFinite(value))
                      setTimeoutMs(Math.min(MAX_TIMEOUT, Math.max(MIN_TIMEOUT, Math.round(value))));
                  }}
                />
              )}
            </Field>
          </div>
          <Field label={t('regex.text')}>
            {(props) => (
              <textarea
                {...props}
                className={cx(props.className, styles.mono)}
                rows={6}
                spellCheck={false}
                dir="auto"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                }}
              />
            )}
          </Field>
        </section>
        <div className={styles.results}>
          <ResultPanel
            title={t('regex.highlighted')}
            {...(result?.state === 'done' && result.run.matches.length > 0
              ? { copy: matchesText(result.text, result.run) }
              : {})}
          >
            <div className={styles.status} role="status" data-status>
              {result === null && <p className={styles.muted}>{t('regex.empty')}</p>}
              {result?.state === 'running' && <p className={styles.muted}>{t('regex.running')}</p>}
              {result?.state === 'error' && (
                <p className={styles.error}>
                  <span className={styles.mono}>{result.error.code}</span> {result.error.message}
                </p>
              )}
              {result?.state === 'done' && (
                <p className={styles.muted}>
                  {t('regex.count', {
                    count: result.run.matches.length.toLocaleString(),
                    ms: Math.round(result.run.ms),
                    timeout: timeoutMs.toLocaleString(),
                  })}
                  {result.run.truncated && ` ${t('regex.truncated')}`}
                </p>
              )}
            </div>
            {result?.state === 'done' && <Highlight text={result.text} run={result.run} />}
          </ResultPanel>
          {result?.state === 'done' && result.run.matches.length > 0 && (
            <MatchTable text={result.text} run={result.run} />
          )}
          {result?.state === 'done' && (
            <details className={styles.details}>
              <summary>
                {t('regex.translated', { length: result.run.js.length.toLocaleString() })}
              </summary>
              <div className={styles.detailsBody}>
                <CopyButton size="sm" text={result.run.js} label={t('regex.copyJs')} />
                <pre className={styles.text}>
                  {result.run.js.length > MAX_SHOWN_JS
                    ? `${result.run.js.slice(0, MAX_SHOWN_JS)}…`
                    : result.run.js}
                </pre>
              </div>
            </details>
          )}
        </div>
      </div>
    </Page>
  );
}
