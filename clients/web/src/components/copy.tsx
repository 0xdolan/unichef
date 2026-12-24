// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Copy and Share (FR-022). Copy writes to the clipboard and says so for a moment; Share opens
 * the system share sheet where there is one, and copies the link otherwise.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { CheckIcon, CopyIcon, ShareIcon } from './icons.js';
import { t } from '../i18n/index.js';
import { Button, type ButtonLook } from './Button.js';

export type CopyState = 'idle' | 'copied' | 'failed';
/** Text, or a function that makes it when the button is pressed (a share link, say). */
export type CopySource = string | (() => string | Promise<string>);

type Done = Promise<void>;
type Copy = (source: CopySource) => Done;

const RESET_MS = 1500;

/** `[state, copy]`: `copy(source)` writes it to the clipboard; the state resets after a moment. */
export function useCopy(): readonly [CopyState, Copy] {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  const copy = useCallback(async (source: CopySource) => {
    let next: CopyState = 'copied';
    try {
      const text = typeof source === 'function' ? await source() : source;
      await navigator.clipboard.writeText(text);
    } catch {
      next = 'failed';
    }
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setState('idle');
    }, RESET_MS);
  }, []);
  return [state, copy] as const;
}

interface CopyButtonProps extends ButtonLook {
  readonly text: CopySource;
  /** The visible label; "Copy" when left out. */
  readonly label?: string;
  /** Shown after a copy; "Copied" when left out. */
  readonly copiedLabel?: string;
  /** The accessible name, when the visible label alone is too short to say what is copied. */
  readonly 'aria-label'?: string;
  readonly disabled?: boolean;
  readonly className?: string | undefined;
}

export function CopyButton({
  text,
  label = t('ui.copy'),
  copiedLabel = t('ui.copied'),
  'aria-label': ariaLabel,
  iconOnly,
  ...look
}: CopyButtonProps): ReactNode {
  const [state, copy] = useCopy();
  const shown = state === 'copied' ? copiedLabel : state === 'failed' ? t('ui.copyFailed') : label;
  return (
    <>
      <Button
        {...look}
        iconOnly={iconOnly}
        aria-label={ariaLabel ?? (iconOnly === true ? label : undefined)}
        title={iconOnly === true ? label : undefined}
        data-state={state}
        onClick={() => void copy(text)}
      >
        {state === 'copied' ? <CheckIcon /> : <CopyIcon />}
        {iconOnly !== true && shown}
      </Button>
      <span role="status" className="visually-hidden">
        {state === 'idle' ? '' : shown}
      </span>
    </>
  );
}

interface ShareButtonProps extends ButtonLook {
  /** The link to share; the current page when left out. */
  readonly url?: CopySource;
  readonly title?: string;
  readonly disabled?: boolean;
  readonly className?: string | undefined;
}

export function ShareButton({ url, title, iconOnly, ...look }: ShareButtonProps): ReactNode {
  const [state, copy] = useCopy();
  const label = t('ui.share');
  const share = async () => {
    const href =
      url === undefined ? window.location.href : typeof url === 'function' ? await url() : url;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: title ?? document.title, url: href });
        return;
      } catch (e) {
        // The user closed the sheet: nothing to do. Any other failure falls back to copying.
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    await copy(href);
  };
  const shown =
    state === 'copied' ? t('ui.linkCopied') : state === 'failed' ? t('ui.copyFailed') : label;
  return (
    <>
      <Button
        {...look}
        iconOnly={iconOnly}
        aria-label={iconOnly === true ? label : undefined}
        title={iconOnly === true ? label : undefined}
        onClick={() => void share()}
      >
        {state === 'copied' ? <CheckIcon /> : <ShareIcon />}
        {iconOnly !== true && shown}
      </Button>
      <span role="status" className="visually-hidden">
        {state === 'idle' ? '' : shown}
      </span>
    </>
  );
}
