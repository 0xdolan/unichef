// SPDX-License-Identifier: GPL-3.0-or-later
/** PRD §7.6: the addons.mozilla.org screenshots follow firefox/store/screenshots.json. */
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { amoJwt, syncPreviews, type Screenshot } from '../build/amo-previews.ts';
import type { Fetch } from '../build/cws.ts';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const CREDS = { issuer: 'user:1:2', secret: 'not-a-real-secret' };
const SHOTS: Screenshot[] = [
  { caption: 'One', image: new Uint8Array([1]) },
  { caption: 'Two', image: new Uint8Array([2]) },
];

interface Call {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

function fakeApi(replies: readonly [number, unknown][]): { fetch: Fetch; calls: Call[] } {
  const calls: Call[] = [];
  const queue = [...replies];
  const fetch: Fetch = (url, init) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (next === undefined) throw new Error(`unexpected call: ${url}`);
    const text = next[1] === null ? null : JSON.stringify(next[1]);
    return Promise.resolve(new Response(text, { status: next[0] }));
  };
  return { fetch, calls };
}

const detail = (captions: (string | null)[]): unknown => ({
  previews: captions.map((c, i) => ({
    id: 100 + i,
    caption: c === null ? null : { 'en-US': c },
    position: i,
  })),
});

const run = (fetch: Fetch, force = false): Promise<boolean> =>
  syncPreviews({
    credentials: CREDS,
    addon: 'unichef@0xdolan.github.io',
    screenshots: SHOTS,
    force,
    fetch,
    now: () => 1_000,
    log: () => undefined,
  });

describe('amoJwt', () => {
  it('signs iss, jti, iat and a 60 s exp with HS256', () => {
    const token = amoJwt(CREDS, 1_000, 'nonce');
    const [header = '', claims = '', signature = ''] = token.split('.');
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'HS256',
      typ: 'JWT',
    });
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({
      iss: 'user:1:2',
      jti: 'nonce',
      iat: 1_000,
      exp: 1_060,
    });
    const expected = createHmac('sha256', CREDS.secret).update(`${header}.${claims}`).digest();
    expect(signature).toBe(expected.toString('base64url'));
  });

  it('uses a fresh jti each time', () => {
    expect(amoJwt(CREDS, 1)).not.toBe(amoJwt(CREDS, 1));
  });
});

describe('syncPreviews', () => {
  it('changes nothing when the captions already match', async () => {
    const api = fakeApi([[200, detail(['One', 'Two'])]]);
    expect(await run(api.fetch)).toBe(false);
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0]?.url).toBe(
      'https://addons.mozilla.org/api/v5/addons/addon/unichef%400xdolan.github.io/',
    );
    expect(new Headers(api.calls[0]?.init?.headers).get('Authorization')).toMatch(/^JWT \S+$/);
  });

  it('replaces the set when it differs: delete, upload each image, then caption it', async () => {
    const api = fakeApi([
      [200, detail(['Old'])],
      [204, null],
      [201, { id: 7 }],
      [200, {}],
      [201, { id: 8 }],
      [200, {}],
    ]);
    expect(await run(api.fetch)).toBe(true);
    const base = 'https://addons.mozilla.org/api/v5/addons/addon/unichef%400xdolan.github.io';
    expect(api.calls.map((c) => `${c.init?.method ?? 'GET'} ${c.url.replace(base, '')}`)).toEqual([
      'GET /',
      'DELETE /previews/100/',
      'POST /previews/',
      'PATCH /previews/7/',
      'POST /previews/',
      'PATCH /previews/8/',
    ]);
    const form = api.calls[2]?.init?.body as FormData;
    expect(form.get('image')).toBeInstanceOf(Blob);
    expect(form.get('position')).toBe('0');
    expect(JSON.parse(api.calls[5]?.init?.body as string)).toEqual({
      caption: { 'en-US': 'Two' },
      position: 1,
    });
  });

  it('uploads again with force', async () => {
    const api = fakeApi([
      [200, detail(['One', 'Two'])],
      [204, null],
      [204, null],
      [201, { id: 1 }],
      [200, {}],
      [201, { id: 2 }],
      [200, {}],
    ]);
    expect(await run(api.fetch, true)).toBe(true);
    expect(api.calls).toHaveLength(7);
  });

  it('stops on an HTTP error, such as an add-on that does not exist yet', async () => {
    await expect(run(fakeApi([[404, { detail: 'Not found.' }]]).fetch)).rejects.toThrow(
      /add-on detail: HTTP 404/,
    );
    await expect(
      run(
        fakeApi([
          [200, detail([])],
          [400, { image: ['bad'] }],
        ]).fetch,
      ),
    ).rejects.toThrow(/upload screenshot 1: HTTP 400/);
  });
});

describe('firefox/store/screenshots.json', () => {
  const store = JSON.parse(
    readFileSync(`${ROOT}clients/extensions/firefox/store/screenshots.json`, 'utf8'),
  ) as { size: number[]; directory: string; screenshots: { file: string; caption: string }[] };

  it('lists 1280×800 images that exist, each with a caption', () => {
    expect(store.size).toEqual([1280, 800]);
    expect(store.screenshots.length).toBeGreaterThan(0);
    for (const s of store.screenshots) {
      const path = `${ROOT}${store.directory}/${s.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(s.caption.trim()).not.toBe('');
      // Git LFS checkouts without the objects hold pointer files; check real PNGs only.
      const png = readFileSync(path);
      if (png.subarray(1, 4).toString() === 'PNG') {
        expect([png.readUInt32BE(16), png.readUInt32BE(20)], s.file).toEqual([1280, 800]);
      }
    }
  });
});

describe('firefox/store/amo-metadata.json', () => {
  // AMO rejects values outside its own lists (the 1.0.0 submission failed on the SPDX
  // "GPL-3.0-or-later", which AMO lacks). From addons-server constants/licenses.py and
  // https://addons.mozilla.org/api/v5/addons/{categories,tags}/.
  const LICENSES = [
    'MPL-2.0',
    'Apache-2.0',
    'GPL-2.0-only',
    'GPL-3.0-only',
    'LGPL-2.1-only',
    'LGPL-3.0-only',
    'AGPL-3.0-only',
    'MIT',
    'ISC',
    'BSD-2-Clause',
    'MPL-1.1',
  ];
  const CATEGORIES = [
    'alerts-updates',
    'appearance',
    'bookmarks',
    'download-management',
    'feeds-news-blogging',
    'games-entertainment',
    'language-support',
    'other',
    'photos-music-videos',
    'privacy-security',
    'search-tools',
    'shopping',
    'social-communication',
    'tabs',
    'web-development',
  ];
  const TAGS = ['privacy', 'security', 'search', 'translate', 'dark mode', 'word counter'];
  const meta = JSON.parse(
    readFileSync(`${ROOT}clients/extensions/firefox/store/amo-metadata.json`, 'utf8'),
  ) as {
    slug: string;
    categories: { firefox: string[] };
    tags: string[];
    summary: Record<string, string>;
    version: { license: string };
  };

  it('uses only values AMO accepts, and the slug the store-publish URL names', () => {
    expect(LICENSES).toContain(meta.version.license);
    for (const c of meta.categories.firefox) expect(CATEGORIES).toContain(c);
    expect(meta.categories.firefox.length).toBeLessThanOrEqual(2);
    for (const t of meta.tags) expect(TAGS).toContain(t);
    expect(meta.slug).toBe('unichef');
    const workflow = readFileSync(`${ROOT}.github/workflows/extensions.yml`, 'utf8');
    expect(workflow).toContain(`addons.mozilla.org/firefox/addon/${meta.slug}/`);
    // AMO caps the summary at 250 characters.
    expect(meta.summary['en-US']?.length).toBeLessThanOrEqual(250);
  });
});
