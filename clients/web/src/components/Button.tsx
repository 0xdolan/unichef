// SPDX-License-Identifier: GPL-3.0-or-later
/** Buttons in four styles and two sizes (FR-022). `buttonClass` styles a link the same way. */
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonLook {
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  /** A square button that holds only an icon; it then needs an `aria-label`. */
  readonly iconOnly?: boolean | undefined;
}

export const cx = (...names: readonly (string | false | null | undefined)[]): string =>
  names.filter(Boolean).join(' ');

export function buttonClass({
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
}: ButtonLook = {}): string {
  return cx(styles.button, styles[variant], styles[size], iconOnly && styles.iconOnly);
}

export interface ButtonProps extends ButtonLook, ButtonHTMLAttributes<HTMLButtonElement> {
  readonly ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant,
  size,
  iconOnly,
  className,
  type = 'button',
  ...rest
}: ButtonProps): ReactNode {
  return (
    <button
      type={type}
      className={cx(buttonClass({ variant, size, iconOnly }), className)}
      {...rest}
    />
  );
}
