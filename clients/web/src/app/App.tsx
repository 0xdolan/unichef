// SPDX-License-Identifier: GPL-3.0-or-later

import { lazy, Suspense, useState, type ReactNode } from 'react';

import { Workbench } from '../features/workbench/Workbench.js';
import { t } from '../i18n/index.js';
import { AppearanceDialog } from './Appearance.js';
import styles from './App.module.css';
import { Footer } from './Footer.js';
import { Header } from './Header.js';
import { Tour } from './Tour.js';
import { UpdateNotice } from './UpdateNotice.js';
import { useRoute } from './router.js';

// The character pages load on first visit, so the workbench's bundle stays small.
const CharsPage = lazy(() =>
  import('../features/chars/CharsPage.js').then((m) => ({ default: m.CharsPage })),
);
const CharPage = lazy(() =>
  import('../features/chars/CharPage.js').then((m) => ({ default: m.CharPage })),
);
const ComparePage = lazy(() =>
  import('../features/chars/ComparePage.js').then((m) => ({ default: m.ComparePage })),
);
const BlocksPage = lazy(() =>
  import('../features/chars/BlocksPage.js').then((m) => ({ default: m.BlocksPage })),
);
const ScriptsPage = lazy(() =>
  import('../features/chars/ScriptsPage.js').then((m) => ({ default: m.ScriptsPage })),
);
const RegexPage = lazy(() =>
  import('../features/lab/RegexPage.js').then((m) => ({ default: m.RegexPage })),
);
const PlaygroundPage = lazy(() =>
  import('../features/lab/PlaygroundPage.js').then((m) => ({ default: m.PlaygroundPage })),
);
const RecipesPage = lazy(() =>
  import('../features/recipes/RecipesPage.js').then((m) => ({ default: m.RecipesPage })),
);
const DocsPage = lazy(() =>
  import('../features/docs/DocsPage.js').then((m) => ({ default: m.DocsPage })),
);
const AboutPage = lazy(() =>
  import('../features/lab/AboutPage.js').then((m) => ({ default: m.AboutPage })),
);

function decode(param: string): string {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

function Page({ section, param }: { readonly section: string; readonly param: string }): ReactNode {
  switch (section) {
    case '':
      return <Workbench />;
    case 'chars':
      return <CharsPage />;
    case 'char':
      return <CharPage param={param} />;
    case 'compare':
      return <ComparePage param={param} />;
    case 'blocks':
      return <BlocksPage param={param} />;
    case 'scripts':
      return <ScriptsPage param={param} />;
    case 'regex':
      return <RegexPage />;
    case 'playground':
      return <PlaygroundPage param={param} />;
    case 'recipes':
      return <RecipesPage />;
    case 'docs':
      return <DocsPage param={param} />;
    case 'about':
      return <AboutPage />;
    default:
      return (
        <main id="main" className={styles.notFound}>
          <p>{t('nav.notFound')}</p>
          <a href="#/">{t('nav.home')}</a>
        </main>
      );
  }
}

export function App(): ReactNode {
  const route = useRoute();
  // `/blocks/Basic_Latin` → section `blocks`, param `Basic_Latin`.
  const [, section = '', ...rest] = route.split('/');
  const param = decode(rest.join('/'));
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  return (
    <div className={styles.app}>
      <a className={styles.skip} href="#main">
        {t('app.skip')}
      </a>
      <Header
        section={section}
        onAppearance={() => {
          setAppearanceOpen(true);
        }}
      />
      <AppearanceDialog
        open={appearanceOpen}
        onClose={() => {
          setAppearanceOpen(false);
        }}
      />
      <Suspense
        fallback={
          <main id="main" className={styles.notFound}>
            <p>{t('nav.loading')}</p>
          </main>
        }
      >
        <Page section={section} param={param} />
      </Suspense>
      <UpdateNotice />
      <Tour />
      <Footer />
    </div>
  );
}
