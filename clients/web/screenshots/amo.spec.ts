// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The addons.mozilla.org screenshots (PRD §7.6): 1280×800, the size AMO recommends. Each one
 * puts the extension panel, captured at 400×720 from the built extension (`make build-ext`),
 * beside a headline. The listing text and captions are in
 * clients/extensions/firefox/store/screenshots.json; the firefox job of extensions.yml uploads
 * them. Firefox's sidebar shows the same `extension.html#/panel` page as the Chrome side
 * panel, and Playwright can load an unpacked extension only into Chromium.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chromium, expect, test, type Page, type Worker } from '@playwright/test';

import { ROOT } from './paths';

interface Shot {
  readonly file: string;
  readonly shot: 'inspect' | 'recipe' | 'characters';
  readonly theme: 'dark' | 'light';
  readonly headline: string;
  readonly body: string;
}

const EXT_DIR = fileURLToPath(new URL('../../extensions/common/dist/chrome', import.meta.url));
const STORE = JSON.parse(
  readFileSync(`${ROOT}clients/extensions/firefox/store/screenshots.json`, 'utf8'),
) as { size: [number, number]; directory: string; screenshots: Shot[] };
const TOKENS = readFileSync(`${ROOT}clients/web/src/styles/tokens.css`, 'utf8');
const MARK = {
  dark: readFileSync(`${ROOT}assets/branding/source/unichef-mark.svg`, 'utf8'),
  light: readFileSync(`${ROOT}assets/branding/source/unichef-mark-light.svg`, 'utf8'),
};
/** Renders as "Payexe.png now": the right-to-left override turns the real extension around. */
const TRICK = 'Pay\u202Egnp.exe\u202C now\u200B — café';

const DRIVE: Record<Shot['shot'], (page: Page, worker: Worker) => Promise<void>> = {
  async inspect(page, worker) {
    await worker.evaluate(
      (text) => chrome.storage.session.set({ selection: { text, sourceUrl: null } }),
      TRICK,
    );
    await expect(page.getByText(/^Invisible characters: [1-9]/)).toBeVisible();
  },
  async recipe(page) {
    await page
      .getByRole('navigation', { name: 'Panel sections' })
      .getByRole('link', { name: 'Recipe' })
      .click();
    const search = page.getByRole('searchbox', { name: 'Search operations' });
    await search.fill('base64');
    await page.getByRole('button', { name: 'Add From Base64 to the recipe' }).click();
    await search.fill('to hex');
    await page.getByRole('button', { name: 'Add To Hex to the recipe' }).click();
    await page.getByRole('textbox', { name: 'Input', exact: true }).fill('Y2Fmw6kg4pyT');
    const output = page.getByRole('textbox', { name: 'Output', exact: true });
    await expect(output).toHaveValue('63 61 66 c3 a9 20 e2 9c 93');
    await output.scrollIntoViewIfNeeded();
  },
  async characters(page) {
    await page
      .getByRole('navigation', { name: 'Panel sections' })
      .getByRole('link', { name: 'Characters' })
      .click();
    await page.getByRole('searchbox').first().fill('scx=Arab & gc=Nd');
    await expect(page.getByText(/^\d+ characters/)).toBeVisible();
  },
};

const escape = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${String(c.charCodeAt(0))};`);

/** The selection and the "Inspect with UniChef" menu item, drawn as page content. */
const menu = (mark: string): string => `
  <div class="page">
    <p>Your invoice is attached. Open <mark>${escape(TRICK)}</mark> to pay.</p>
    <div class="menu" role="presentation">
      <div>Copy</div>
      <div>Search the web</div>
      <div class="on"><span class="ico">${mark}</span>Inspect with UniChef</div>
    </div>
  </div>`;

function compose(s: Shot, panel: Buffer): string {
  const mark = MARK[s.theme];
  return `<!doctype html><html data-theme="${s.theme}"><head><style>${TOKENS}
    * { box-sizing: border-box; margin: 0; }
    body { width: 1280px; height: 800px; overflow: hidden; background: var(--bg);
      color: var(--text); font-family: var(--font-ui); display: flex; align-items: center;
      gap: 64px; padding: 0 64px 0 80px; }
    .copy { flex: 1; display: flex; flex-direction: column; gap: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; font-size: 24px; font-weight: 700; }
    .brand svg { width: 44px; height: 44px; }
    h1 { font-size: 46px; line-height: 1.12; letter-spacing: -0.01em; }
    .body { font-size: 22px; line-height: 1.5; color: var(--muted); max-width: 30em; }
    .foot { font-size: 16px; color: var(--muted); }
    .page { position: relative; margin-top: 8px; padding: 20px 22px 92px; border-radius: 10px;
      background: var(--surface); border: 1px solid var(--border); font-size: 18px; }
    mark { background: color-mix(in srgb, var(--primary) 45%, transparent); color: var(--text);
      padding: 2px 0; }
    .menu { position: absolute; left: 180px; top: 58px; width: 280px; padding: 6px;
      border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border);
      box-shadow: 0 12px 32px rgb(0 0 0 / 0.35); font-size: 15px; }
    .menu div { padding: 6px 10px; border-radius: 5px; display: flex; gap: 8px;
      align-items: center; }
    .menu .on { background: var(--primary); color: var(--on-primary); font-weight: 600; }
    .ico svg { width: 16px; height: 16px; display: block; }
    .panel { flex: none; width: 402px; border: 1px solid var(--border); border-radius: 10px;
      overflow: hidden; box-shadow: 0 24px 64px rgb(0 0 0 / 0.4); background: var(--surface); }
    .bar { height: 34px; display: flex; align-items: center; gap: 8px; padding: 0 12px;
      font-size: 14px; font-weight: 600; border-bottom: 1px solid var(--border); }
    .bar svg { width: 16px; height: 16px; }
    .panel img { display: block; width: 400px; height: 720px; }
  </style></head><body>
    <div class="copy">
      <div class="brand">${mark}UniChef</div>
      <h1>${escape(s.headline)}</h1>
      <p class="body">${escape(s.body)}</p>
      ${s.shot === 'inspect' && s.theme === 'dark' ? menu(mark) : ''}
      <p class="foot">Free and open source · GPL-3.0-or-later · github.com/0xdolan/unichef</p>
    </div>
    <div class="panel">
      <div class="bar">${mark}UniChef</div>
      <img alt="" src="data:image/png;base64,${panel.toString('base64')}">
    </div>
  </body></html>`;
}

for (const s of STORE.screenshots) {
  test(`amo ${s.file}`, async ({ browser }) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`],
      colorScheme: s.theme,
      viewport: { width: 400, height: 720 },
    });
    let panel: Buffer;
    try {
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
      const page = await context.newPage();
      await page.goto(`chrome-extension://${new URL(worker.url()).host}/extension.html#/panel`);
      await DRIVE[s.shot](page, worker);
      panel = await page.screenshot({ animations: 'disabled' });
    } finally {
      await context.close();
    }
    const [width, height] = STORE.size;
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      colorScheme: s.theme,
    });
    await page.setContent(compose(s, panel), { waitUntil: 'load' });
    await page.screenshot({ path: `${ROOT}${STORE.directory}/${s.file}`, animations: 'disabled' });
    await page.close();
  });
}
