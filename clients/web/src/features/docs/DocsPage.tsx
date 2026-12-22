// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The docs reader (FR-014): `#/docs` is the table of contents (docs/README.md) and
 * `#/docs/<path>` any guide or reference page. The breadcrumb and the previous and next
 * links are part of each page, so following them stays inside the app. Pages with sections get
 * a table of contents that follows the reading position, beside the text on wide screens and
 * folded above it on narrow ones; code blocks copy (FR-028).
 */

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { pages } from 'virtual:docs';

import { routeQuery, useHash } from '../../app/router.js';
import { CopyButton } from '../../components/copy.js';
import { t } from '../../i18n/index.js';
import { useMediaQuery } from '../../lib/media.js';
import styles from './Docs.module.css';
import { sections, type Section } from './toc.js';
import type { Block, DocPage, Inline } from './tree.js';

/** Wide enough for the contents beside the text. */
export const WIDE = '(width >= 1100px)';
/** A heading counts as current once its top is this close to the top of the view. */
const READ_LINE = 120;

const headingId = (section: string): string => `doc-${section}`;
const sectionHref = (key: string, section: string): string =>
  `#/docs${key === '' ? '' : `/${key}`}?s=${encodeURIComponent(section)}`;

type Loaded =
  | { readonly key: string; readonly page: DocPage }
  | { readonly key: string; readonly failed: true };

function Inlines({ nodes }: { readonly nodes: readonly Inline[] }): ReactNode {
  return nodes.map((node, i) => {
    switch (node.t) {
      case 'text':
        return <Fragment key={i}>{node.v}</Fragment>;
      case 'code':
        return (
          <code key={i} className={styles.code}>
            {node.v}
          </code>
        );
      case 'strong':
        return (
          <strong key={i}>
            <Inlines nodes={node.c} />
          </strong>
        );
      case 'em':
        return (
          <em key={i}>
            <Inlines nodes={node.c} />
          </em>
        );
      case 'del':
        return (
          <del key={i}>
            <Inlines nodes={node.c} />
          </del>
        );
      case 'link':
        return (
          <a key={i} href={node.href} rel={node.href.startsWith('#') ? undefined : 'noreferrer'}>
            <Inlines nodes={node.c} />
          </a>
        );
      case 'br':
        return <br key={i} />;
    }
  });
}

function Blocks({
  blocks,
  headingRef,
  ids,
}: {
  readonly blocks: readonly Block[];
  readonly headingRef?: Ref<HTMLHeadingElement>;
  /** Ids of the top-level headings in the contents, by block index. */
  readonly ids?: ReadonlyMap<number, string>;
}): ReactNode {
  return blocks.map((block, i) => {
    switch (block.t) {
      case 'h': {
        const Tag = `h${block.level}` as const;
        const first = block.level === 1 && headingRef !== undefined;
        const id = ids?.get(i);
        return (
          <Tag
            key={i}
            ref={first ? headingRef : undefined}
            id={id === undefined ? undefined : headingId(id)}
            tabIndex={first || id !== undefined ? -1 : undefined}
          >
            <Inlines nodes={block.c} />
          </Tag>
        );
      }
      case 'p':
        return (
          <p key={i}>
            <Inlines nodes={block.c} />
          </p>
        );
      case 'text':
        return <Inlines key={i} nodes={block.c} />;
      case 'list': {
        const items = block.items.map((item, j) => (
          <li key={j}>
            <Blocks blocks={item} />
          </li>
        ));
        return block.ordered ? (
          <ol key={i} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={i}>{items}</ul>
        );
      }
      case 'pre':
        return (
          <div key={i} className={styles.preWrap}>
            <pre className={styles.pre} data-lang={block.lang || undefined}>
              <code>{block.v}</code>
            </pre>
            <CopyButton
              size="sm"
              iconOnly
              variant="ghost"
              className={styles.preCopy}
              text={block.v}
              label={t('docs.copyCode')}
            />
          </div>
        );
      case 'table':
        return (
          // A wide table scrolls on its own; the page never scrolls sideways.
          <div key={i} className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {block.head.map((cell, j) => (
                    <th key={j} scope="col" data-align={block.align[j] ?? undefined}>
                      <Inlines nodes={cell} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, j) => (
                      <td key={j} data-align={block.align[j] ?? undefined}>
                        <Inlines nodes={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'quote':
        return (
          <blockquote key={i} className={styles.quote}>
            <Blocks blocks={block.c} />
          </blockquote>
        );
      case 'hr':
        return <hr key={i} className={styles.rule} />;
    }
  });
}

/** The section being read: the last heading above the read line, else the first. */
function useActiveSection(
  list: readonly Section[],
  main: RefObject<HTMLElement | null>,
): readonly [string | null, (id: string) => void] {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (list.length === 0) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let current = list[0]?.id ?? null;
        for (const section of list) {
          const top = document.getElementById(headingId(section.id))?.getBoundingClientRect().top;
          if (top !== undefined && top <= READ_LINE) current = section.id;
        }
        setActive(current);
      });
    };
    update();
    // Wide screens scroll the page column; narrow ones scroll the window.
    const scroller = main.current;
    scroller?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      scroller?.removeEventListener('scroll', update);
      window.removeEventListener('scroll', update);
    };
  }, [list, main]);
  return [active, setActive];
}

function goTo(id: string, smooth: boolean): void {
  const heading = document.getElementById(headingId(id));
  if (heading === null) return;
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // jsdom has no scrollIntoView.
  if ('scrollIntoView' in heading)
    heading.scrollIntoView({ block: 'start', behavior: smooth && !reduced ? 'smooth' : 'auto' });
  heading.focus({ preventScroll: true });
}

function Contents({
  list,
  pageKey,
  active,
  onGo,
}: {
  readonly list: readonly Section[];
  readonly pageKey: string;
  readonly active: string | null;
  readonly onGo: (id: string) => void;
}): ReactNode {
  return (
    <ol className={styles.tocList}>
      {list.map((section) => (
        <li key={section.id} data-level={section.level}>
          <a
            href={sectionHref(pageKey, section.id)}
            aria-current={section.id === active ? 'location' : undefined}
            onClick={(e: MouseEvent<HTMLAnchorElement>) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              window.history.replaceState(null, '', sectionHref(pageKey, section.id));
              onGo(section.id);
            }}
          >
            {section.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

function Toc({
  list,
  pageKey,
  active,
  onGo,
}: {
  readonly list: readonly Section[];
  readonly pageKey: string;
  readonly active: string | null;
  readonly onGo: (id: string) => void;
}): ReactNode {
  const wide = useMediaQuery(WIDE);
  const [open, setOpen] = useState(false);
  const contents = (
    <Contents
      list={list}
      pageKey={pageKey}
      active={active}
      onGo={(id) => {
        setOpen(false);
        onGo(id);
      }}
    />
  );
  if (wide)
    return (
      <nav className={styles.toc} aria-labelledby="doc-toc">
        <h2 id="doc-toc" className={styles.tocTitle}>
          {t('docs.toc')}
        </h2>
        {contents}
      </nav>
    );
  return (
    <nav className={styles.tocFolded} aria-label={t('docs.toc')}>
      <details
        open={open}
        onToggle={(e) => {
          setOpen(e.currentTarget.open);
        }}
      >
        <summary>{t('docs.toc')}</summary>
        {contents}
      </details>
    </nav>
  );
}

export function DocsPage({ param }: { readonly param: string }): ReactNode {
  const key = param.replace(/^\/+|\/+$/g, '');
  const load = Object.hasOwn(pages, key) ? pages[key] : undefined;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const main = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shownBefore = useRef(false);

  useEffect(() => {
    if (load === undefined) return;
    let live = true;
    load().then(
      (m) => {
        if (live) setLoaded({ key, page: m.default as DocPage });
      },
      () => {
        if (live) setLoaded({ key, failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [key, load]);

  const current = loaded?.key === key ? loaded : null;
  const page = current !== null && 'page' in current ? current.page : null;
  const list = useMemo(() => (page === null ? [] : sections(page.blocks)), [page]);
  const ids = useMemo(() => new Map(list.map((s) => [s.index, s.id])), [list]);
  const [active, setActive] = useActiveSection(list, main);
  const go = (id: string) => {
    setActive(id);
    goTo(id, true);
  };
  const wanted = routeQuery(useHash()).get('s');

  useEffect(() => {
    if (page === null) return;
    const before = document.title;
    if (page.title) document.title = `${page.title} · UniChef`;
    if (main.current) main.current.scrollTop = 0;
    // Moving between pages announces the new one; the first page keeps the focus where it is.
    if (shownBefore.current) heading.current?.focus({ preventScroll: true });
    shownBefore.current = true;
    return () => {
      document.title = before;
    };
  }, [page]);

  // A shared link to a section (`?s=how-it-works`) opens there.
  useEffect(() => {
    if (page !== null && wanted !== null) goTo(wanted, false);
  }, [page, wanted]);

  let body: ReactNode;
  if (load === undefined || (current !== null && 'failed' in current)) {
    body = (
      <>
        <p>{load === undefined ? t('docs.notFound') : t('docs.failed')}</p>
        <a href="#/docs">{t('docs.contents')}</a>
      </>
    );
  } else if (page === null) {
    body = <p className={styles.muted}>{t('nav.loading')}</p>;
  } else {
    body = <Blocks blocks={page.blocks} headingRef={heading} ids={ids} />;
  }
  const toc = list.length >= 2;
  return (
    <main id="main" ref={main} className={styles.page}>
      <div className={toc ? styles.withToc : styles.single}>
        {toc && <Toc list={list} pageKey={key} active={active} onGo={go} />}
        <article className={styles.article}>{body}</article>
      </div>
    </main>
  );
}
