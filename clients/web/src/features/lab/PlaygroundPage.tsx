// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Generated operation demos (`#/playground`, `#/playground/<op-id>`). Each page is built
 * from the op's metadata: description, types, the schema-driven argument form and its
 * examples (FR-030). No op needs page code of its own. Inputs sit beside the output on wide
 * screens, and the index can be filtered (FR-027).
 */

import {
  DEFAULT_LIMITS,
  allOperationInfo,
  hasOperationInfo,
  getOperationInfo,
  type OperationInfo,
} from '@unichef/core';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import { buttonClass, cx } from '../../components/Button.js';
import { normalise } from '../../components/DataTable.js';
import { Field } from '../../components/Field.js';
import { Page, PageHead } from '../../components/Page.js';
import { ResultPanel } from '../../components/ResultPanel.js';
import { t } from '../../i18n/index.js';
import { BAKE_MS, createBakeWorker } from '../../lib/baker.js';
import { dishText } from '../../lib/format.js';
import {
  newStep,
  recipeDoc,
  redactSecrets,
  stepsFromDoc,
  type StepModel,
} from '../../state/recipe.js';
import { useApp } from '../../state/store.js';
import { BakeClient, type WorkerLike } from '../../worker/client.js';
import { ArgField } from '../args/ArgField.js';
import styles from './Tools.module.css';
import { useWorkbenchHref } from './links.js';

export const RUN_MS = 300;
const LABEL_CHARS = 32;

/** One line of at most `LABEL_CHARS` code points, for an example button. */
export function clip(text: string): string {
  const chars = Array.from(text.replace(/\s+/g, ' '));
  return chars.length > LABEL_CHARS
    ? `${chars.slice(0, LABEL_CHARS - 1).join('')}…`
    : chars.join('');
}

/** Starting input when an op has no examples. */
export function sampleInput(op: OperationInfo): string {
  return op.inputType === 'json' ? '{"sub": "demo", "name": "Zoë"}' : 'Héllo, wörld! 👋';
}

type Output =
  | { readonly state: 'running' }
  | { readonly state: 'done'; readonly text: string; readonly ms: number }
  | { readonly state: 'error'; readonly code: string; readonly message: string };

/** Bakes the one-step recipe in a worker of its own whenever it or the input changes. */
function usePlaygroundBake(
  step: StepModel,
  input: string,
  create: () => WorkerLike,
): Output | null {
  const [output, setOutput] = useState<Output | null>(null);
  const [client, setClient] = useState<BakeClient | null>(null);

  useEffect(() => {
    const c = new BakeClient(create, {
      onMessage: (message) => {
        if (message.kind === 'done')
          setOutput({ state: 'done', text: dishText(message.output), ms: message.ms });
        else if (message.kind === 'error') setOutput({ state: 'error', ...message.error });
      },
      onRestart: (_id, error) => {
        setOutput({ state: 'error', ...error });
      },
    });
    setClient(c);
    return () => {
      c.dispose();
    };
  }, [create]);

  useEffect(() => {
    if (client === null) return;
    const timer = setTimeout(() => {
      setOutput({ state: 'running' });
      client.bake(
        recipeDoc([step]),
        { type: 'string', value: input },
        { snapshots: false, limits: DEFAULT_LIMITS },
        BAKE_MS,
      );
    }, RUN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [client, step, input]);

  return output;
}

function Demo({
  op,
  create,
}: {
  readonly op: OperationInfo;
  readonly create: () => WorkerLike;
}): ReactNode {
  const id = useId();
  const [step, setStep] = useState(() => newStep(op.id));
  const [input, setInput] = useState(() => op.examples[0]?.input ?? sampleInput(op));
  const output = usePlaygroundBake(step, input, create);
  // The link is shareable, so keys and IVs stay out of it unless the user opted in (SEC-007).
  const shareSecrets = useApp((s) => s.shareSecrets);
  const doc = useMemo(
    () => recipeDoc(shareSecrets ? [step] : redactSecrets([step])),
    [step, shareSecrets],
  );
  const href = useWorkbenchHref(doc, input);

  const done = output?.state === 'done' ? output.text : null;
  const crumbs = [{ label: t('playground.title'), href: '#/playground' }, { label: op.name }];

  return (
    <>
      <PageHead
        title={op.name}
        lead={op.description}
        crumbs={crumbs}
        aside={
          href !== null && (
            <a className={buttonClass({ size: 'sm', variant: 'primary' })} href={href}>
              {t('playground.open')}
            </a>
          )
        }
      >
        <ul className={styles.chips} aria-label={t('playground.about')}>
          <li className={cx(styles.chip, styles.mono)} title={t('playground.id')}>
            {op.id}
          </li>
          <li className={styles.chip} title={t('playground.category')}>
            {op.category}
          </li>
          <li className={cx(styles.chip, styles.mono)} title={t('playground.types')}>
            {op.inputType} → {op.outputType}
          </li>
        </ul>
      </PageHead>

      <div className={styles.layout}>
        <section className={styles.card} aria-labelledby={`${id}-inputs`}>
          <h2 id={`${id}-inputs`} className={styles.cardTitle}>
            {t('input.title')}
          </h2>
          {op.examples.length > 0 && (
            <div>
              <h3 className="visually-hidden">{t('playground.examples')}</h3>
              <ul className={styles.chips} aria-label={t('playground.examples')}>
                {op.examples.map((example, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      className={styles.example}
                      title={`${example.input} → ${example.output}`}
                      onClick={() => {
                        const [loaded] = stepsFromDoc({
                          version: 1,
                          steps: [{ op: op.id, args: example.args }],
                        });
                        if (loaded !== undefined) setStep(loaded);
                        setInput(example.input);
                      }}
                    >
                      {clip(example.input)} → {clip(example.output)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {op.args.length > 0 && (
            <fieldset className={cx(styles.flags, styles.args)}>
              <legend>{t('playground.args')}</legend>
              {op.args.map((spec) => (
                <ArgField
                  key={spec.name}
                  id={`${id}-${spec.name}`}
                  spec={spec}
                  value={step.args[spec.name]}
                  onChange={(value) => {
                    setStep((s) => ({ ...s, args: { ...s.args, [spec.name]: value } }));
                  }}
                  renderSteps={() => <p className={styles.muted}>{t('playground.nested')}</p>}
                />
              ))}
            </fieldset>
          )}

          <Field label={t('playground.text')}>
            {(props) => (
              <textarea
                {...props}
                className={cx(props.className, styles.mono)}
                rows={6}
                spellCheck={false}
                dir="auto"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                }}
              />
            )}
          </Field>
        </section>

        <ResultPanel
          title={t('output.title')}
          {...(done === null
            ? {}
            : {
                copy: done,
                onUse: () => {
                  setInput(done);
                },
              })}
          {...(href === null ? {} : { share: () => new URL(href, window.location.href).href })}
        >
          <div role="status" data-status className={styles.status}>
            {output?.state === 'running' && <p className={styles.muted}>{t('bake.baking')}</p>}
            {output?.state === 'done' && (
              <p className={styles.muted}>{t('bake.done', { ms: Math.round(output.ms) })}</p>
            )}
            {output?.state === 'error' && (
              <p className={styles.error}>
                <span className={styles.mono}>{output.code}</span> {output.message}
              </p>
            )}
          </div>
          <pre className={styles.text} dir="auto">
            {done ?? ''}
          </pre>
        </ResultPanel>
      </div>
    </>
  );
}

function Index(): ReactNode {
  const [query, setQuery] = useState('');
  const all = allOperationInfo();
  const needle = normalise(query);
  const shown = all.filter(
    (op) =>
      needle === '' ||
      [op.id, op.name, op.category, op.description].some((v) => normalise(v).includes(needle)),
  );
  const groups = new Map<string, OperationInfo[]>();
  for (const op of shown) {
    const group = groups.get(op.category);
    if (group === undefined) groups.set(op.category, [op]);
    else group.push(op);
  }
  return (
    <>
      <PageHead title={t('playground.title')} lead={t('playground.intro')}>
        <Field label={t('playground.filter')}>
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
          {t('playground.count', {
            shown: shown.length.toLocaleString(),
            total: all.length.toLocaleString(),
          })}
        </p>
      </PageHead>
      {shown.length === 0 && <p className={styles.muted}>{t('playground.none')}</p>}
      <div className={styles.categories}>
        {[...groups].map(([category, ops]) => (
          <section key={category} className={styles.card} aria-label={category}>
            <div className={styles.categoryHead}>
              <h2 className={styles.cardTitle}>{category}</h2>
              <span className={styles.chip}>{ops.length}</span>
            </div>
            <ul className={styles.ops}>
              {ops.map((op) => (
                <li key={op.id}>
                  <a href={`#/playground/${op.id}`} title={op.description}>
                    {op.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export function PlaygroundPage({
  param,
  createWorker = createBakeWorker,
}: {
  readonly param: string;
  readonly createWorker?: () => WorkerLike;
}): ReactNode {
  const op = param !== '' && hasOperationInfo(param) ? getOperationInfo(param) : null;
  if (op !== null)
    return (
      <Page>
        <Demo key={op.id} op={op} create={createWorker} />
      </Page>
    );
  return (
    <Page>
      {param !== '' && <p className={styles.error}>{t('playground.unknown', { id: param })}</p>}
      <Index />
    </Page>
  );
}
