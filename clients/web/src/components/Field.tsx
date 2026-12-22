// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * A labelled form field (FR-022): label, control, then a hint or an error that the control
 * points at with `aria-describedby`. The control is passed as a function of its props.
 */
import { useId, type ReactNode } from 'react';

import { cx } from './Button.js';
import styles from './Field.module.css';

export interface ControlProps {
  readonly id: string;
  readonly className: string | undefined;
  readonly 'aria-describedby'?: string | undefined;
  readonly 'aria-invalid'?: true | undefined;
}

/** The shared look of text inputs, selects and text areas. */
export const inputClass = styles.input;

export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  readonly label: ReactNode;
  readonly hint?: ReactNode;
  /** Replaces the hint and marks the control invalid while set. */
  readonly error?: ReactNode;
  readonly className?: string | undefined;
  readonly children: (props: ControlProps) => ReactNode;
}): ReactNode {
  const id = useId();
  const invalid = error !== undefined && error !== null && error !== false;
  const note = invalid ? error : hint;
  const noteId = note === undefined || note === null ? undefined : `${id}-note`;
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({
        id,
        className: styles.input,
        'aria-describedby': noteId,
        'aria-invalid': invalid ? true : undefined,
      })}
      {noteId !== undefined && (
        <p id={noteId} className={invalid ? styles.error : styles.hint}>
          {note}
        </p>
      )}
    </div>
  );
}
