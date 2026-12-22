// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The page header (FR-019): brand, main navigation, a character finder, the theme button and
 * the appearance settings. Below 1180 px the nav folds behind a menu button; on phones the
 * finder folds in with it, so the closed header stays one row (NFR-043).
 */

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { t, type MessageKey } from '../i18n/index.js';
import { nextTheme, setAppearance, type Theme } from '../lib/appearance.js';
import { quickFindHref } from '../lib/quick-find.js';
import { useAppearance } from './Appearance.js';
import { Brand } from './Brand.js';
import { useRoute } from './router.js';
import styles from './Header.module.css';
import {
  CloseIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  SearchIcon,
  SlidersIcon,
  SunIcon,
} from '../components/icons.js';

/** Each link: its href, its label, and the route sections it is current for. */
export const NAV: readonly (readonly [string, MessageKey, readonly string[]])[] = [
  ['#/', 'nav.workbench', ['']],
  ['#/chars', 'nav.chars', ['chars', 'char']],
  ['#/blocks', 'nav.blocks', ['blocks']],
  ['#/scripts', 'nav.scripts', ['scripts']],
  ['#/regex', 'nav.regex', ['regex']],
  ['#/playground', 'nav.playground', ['playground']],
  ['#/recipes', 'nav.recipes', ['recipes']],
  ['#/docs', 'nav.docs', ['docs']],
  ['#/about', 'nav.about', ['about']],
];

const THEME_ICON: Readonly<Record<Theme, () => ReactNode>> = {
  system: MonitorIcon,
  light: SunIcon,
  dark: MoonIcon,
};

/** True when a key press belongs to a field, so `/` types a slash there. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

function QuickFind({ id }: { readonly id: string }): ReactNode {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  // `/` jumps to the finder from anywhere outside a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      const el = input.current;
      if (el?.offsetParent == null) return;
      e.preventDefault();
      el.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <form
      id={id}
      role="search"
      aria-label={t('find.label')}
      className={styles.find}
      onSubmit={(e) => {
        e.preventDefault();
        const href = quickFindHref(query);
        if (href === null) return;
        window.location.hash = href;
        setQuery('');
        input.current?.blur();
      }}
    >
      <SearchIcon />
      <input
        ref={input}
        type="search"
        aria-label={t('find.label')}
        placeholder={t('find.placeholder')}
        value={query}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(e) => {
          setQuery(e.target.value);
        }}
      />
      <kbd aria-hidden="true" className={styles.key}>
        /
      </kbd>
    </form>
  );
}

function ThemeButton(): ReactNode {
  const appearance = useAppearance();
  const { theme } = appearance;
  const next = nextTheme(theme);
  const ThemeIcon = THEME_ICON[theme];
  return (
    <button
      type="button"
      className={styles.icon}
      aria-label={t('theme.button', { theme: t(`appearance.theme.${theme}`) })}
      title={t('theme.next', { theme: t(`appearance.theme.${next}`) })}
      onClick={() => {
        void setAppearance({ ...appearance, theme: next });
      }}
    >
      <ThemeIcon />
    </button>
  );
}

export function Header({
  section,
  onAppearance,
}: {
  readonly section: string;
  readonly onAppearance: () => void;
}): ReactNode {
  const navId = useId();
  const findId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const route = useRoute();

  // The menu closes on every navigation, and on Escape.
  useEffect(() => {
    setMenuOpen(false);
  }, [route]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className={styles.header} data-open={menuOpen || undefined}>
      <Brand />
      <button
        type="button"
        className={`${styles.icon} ${styles.menu}`}
        aria-label={t('nav.menu')}
        aria-expanded={menuOpen}
        aria-controls={`${navId} ${findId}`}
        onClick={() => {
          setMenuOpen((open) => !open);
        }}
      >
        {menuOpen ? <CloseIcon /> : <MenuIcon />}
      </button>
      <nav id={navId} aria-label={t('nav.main')} className={styles.nav}>
        {NAV.map(([href, key, sections]) => (
          <a
            key={href}
            href={href}
            aria-current={sections.includes(section) ? 'page' : undefined}
            onClick={() => {
              // A link to the page already shown changes no route, so close the menu here too.
              setMenuOpen(false);
            }}
          >
            {t(key)}
          </a>
        ))}
      </nav>
      <QuickFind id={findId} />
      <div className={styles.tools}>
        <ThemeButton />
        <button
          type="button"
          className={styles.icon}
          aria-label={t('appearance.open')}
          title={t('appearance.open')}
          aria-haspopup="dialog"
          onClick={onAppearance}
        >
          <SlidersIcon />
        </button>
      </div>
    </header>
  );
}
