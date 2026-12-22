// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The appearance dialog (FR-017, FR-018): theme, text font and code font. A change applies at
 * once and is saved in this browser; nothing leaves the device.
 */

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { t } from '../i18n/index.js';
import {
  DEFAULT_APPEARANCE,
  currentAppearance,
  setAppearance,
  subscribeAppearance,
  type Appearance,
  type Theme,
} from '../lib/appearance.js';
import {
  MAX_FONT_NAME,
  cleanFontName,
  fontStack,
  fontsOf,
  type FontKind,
  type FontSetting,
} from '../lib/fonts.js';
import styles from './Appearance.module.css';

const THEMES: readonly Theme[] = ['system', 'light', 'dark'];
const INSTALLED = '__installed__';

function FontPicker({
  kind,
  value,
  onChange,
}: {
  readonly kind: FontKind;
  readonly value: FontSetting;
  readonly onChange: (v: FontSetting) => void;
}): ReactNode {
  const id = useId();
  const [name, setName] = useState(value.source === 'installed' ? value.name : '');
  const invalid =
    value.source === 'installed' && name.trim() !== '' && cleanFontName(name) === null;
  const label = t(kind === 'text' ? 'appearance.textFont' : 'appearance.monoFont');
  const preview = fontStack(kind, value);
  return (
    <div className={styles.field}>
      <label htmlFor={`${id}-select`}>{label}</label>
      <select
        id={`${id}-select`}
        value={value.source === 'curated' ? value.id : INSTALLED}
        onChange={(e) => {
          const v = e.target.value;
          if (v !== INSTALLED) onChange({ source: 'curated', id: v });
          else onChange({ source: 'installed', name });
        }}
      >
        {fontsOf(kind).map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
        <option value={INSTALLED}>{t('appearance.installed')}</option>
      </select>
      {value.source === 'installed' && (
        <>
          <label htmlFor={`${id}-name`} className={styles.sub}>
            {t('appearance.installedName')}
          </label>
          <input
            id={`${id}-name`}
            type="text"
            value={name}
            maxLength={MAX_FONT_NAME}
            spellCheck={false}
            autoComplete="off"
            placeholder={kind === 'text' ? 'Ubuntu Sans' : 'Ubuntu Mono'}
            aria-invalid={invalid || undefined}
            aria-describedby={`${id}-hint`}
            onChange={(e) => {
              setName(e.target.value);
              onChange({ source: 'installed', name: e.target.value });
            }}
          />
          <p id={`${id}-hint`} className={styles.hint}>
            {t(invalid ? 'appearance.installedInvalid' : 'appearance.installedHint')}
          </p>
        </>
      )}
      <p
        className={styles.preview}
        // The preview shows the chosen stack; CSSOM writes pass the CSP, attributes would not.
        ref={(el) => {
          el?.style.setProperty('font-family', preview);
        }}
        dir="auto"
      >
        {t(kind === 'text' ? 'appearance.textSample' : 'appearance.monoSample')}
      </p>
    </div>
  );
}

/** The live appearance; re-renders when any control changes it. */
export const useAppearance = (): Appearance =>
  useSyncExternalStore(subscribeAppearance, currentAppearance);

export function AppearanceDialog({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}): ReactNode {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const appearance = useAppearance();
  // Remount the font pickers after a reset, so their typed names clear too.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const d = dialog.current;
    if (d === null) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  const update = (next: Appearance) => {
    void setAppearance(next);
  };

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
    >
      <div className={styles.body}>
        <h2 id={`${id}-title`} className={styles.title}>
          {t('appearance.title')}
        </h2>
        <fieldset className={styles.themes}>
          <legend>{t('appearance.theme')}</legend>
          {THEMES.map((theme) => (
            <label key={theme} className={styles.theme}>
              <input
                type="radio"
                name={`${id}-theme`}
                value={theme}
                checked={appearance.theme === theme}
                onChange={() => {
                  update({ ...appearance, theme });
                }}
              />
              {t(`appearance.theme.${theme}`)}
            </label>
          ))}
        </fieldset>
        <FontPicker
          key={`text-${generation}`}
          kind="text"
          value={appearance.text}
          onChange={(text) => {
            update({ ...appearance, text });
          }}
        />
        <FontPicker
          key={`mono-${generation}`}
          kind="mono"
          value={appearance.mono}
          onChange={(mono) => {
            update({ ...appearance, mono });
          }}
        />
        <p className={styles.hint}>{t('appearance.privacy')}</p>
        <div className={styles.foot}>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              update(DEFAULT_APPEARANCE);
              setGeneration((g) => g + 1);
            }}
          >
            {t('appearance.reset')}
          </button>
          <span className={styles.spacer} />
          <button type="button" className={styles.primary} onClick={onClose}>
            {t('appearance.close')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
