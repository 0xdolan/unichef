// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Keeps the addons.mozilla.org screenshots in step with firefox/store/screenshots.json
 * (PRD §7.6). `web-ext sign` sends the listing text but has no way to send screenshots, so
 * this uses the AMO API v5 with the same JWT credentials:
 *
 *     AMO_JWT_ISSUER=… AMO_JWT_SECRET=… node build/amo-previews.ts [--force]
 *
 * When the listing's captions already match, in order, it changes nothing. Otherwise (or
 * with --force, after the images change) it deletes the listing's screenshots and uploads the
 * set again. The add-on must exist: the first `web-ext sign` run creates it.
 */

import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import type { Fetch } from './cws.ts';

const API = 'https://addons.mozilla.org/api/v5/addons/addon';
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const STORE = `${ROOT}clients/extensions/firefox/store/screenshots.json`;
const OVERLAY = `${ROOT}clients/extensions/common/overlays/firefox.json`;

export interface Credentials {
  readonly issuer: string;
  readonly secret: string;
}

export interface Screenshot {
  readonly caption: string;
  readonly image: Uint8Array<ArrayBuffer>;
}

const b64url = (data: string | Buffer): string => Buffer.from(data).toString('base64url');

/** The token AMO wants on each request: HS256, a fresh jti, at most 5 minutes to live. */
export function amoJwt(c: Credentials, nowSeconds: number, jti: string = randomUUID()): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({ iss: c.issuer, jti, iat: nowSeconds, exp: nowSeconds + 60 }),
  );
  const signature = createHmac('sha256', c.secret).update(`${header}.${claims}`).digest();
  return `${header}.${claims}.${b64url(signature)}`;
}

interface Preview {
  readonly id: number;
  readonly caption: string | null;
  readonly position: number;
}

async function body(res: Response, what: string): Promise<unknown> {
  const text = await res.text();
  if (!res.ok) throw new Error(`${what}: HTTP ${String(res.status)} ${text}`);
  if (text === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${what}: the response is not JSON: ${text}`);
  }
}

function previewsOf(detail: unknown): Preview[] {
  const list = (detail as { previews?: unknown } | null)?.previews;
  if (!Array.isArray(list)) throw new Error('add-on detail: no previews list.');
  return list
    .map((p: { id?: unknown; caption?: unknown; position?: unknown }, i): Preview => {
      if (typeof p.id !== 'number') throw new Error('add-on detail: a preview has no id.');
      const caption = (p.caption as Record<string, unknown> | null | undefined)?.['en-US'];
      return {
        id: p.id,
        caption: typeof caption === 'string' ? caption : null,
        position: typeof p.position === 'number' ? p.position : i,
      };
    })
    .sort((a, b) => a.position - b.position);
}

export interface SyncOptions {
  readonly credentials: Credentials;
  readonly addon: string;
  readonly screenshots: readonly Screenshot[];
  readonly force?: boolean;
  readonly fetch?: Fetch;
  readonly now?: () => number;
  readonly log?: (line: string) => void;
}

/** Returns true when it changed the listing's screenshots. */
export async function syncPreviews(o: SyncOptions): Promise<boolean> {
  const http = o.fetch ?? fetch;
  const now = o.now ?? (() => Math.floor(Date.now() / 1000));
  const log = o.log ?? ((line: string) => process.stdout.write(`${line}\n`));
  const auth = (): Record<string, string> => ({
    Authorization: `JWT ${amoJwt(o.credentials, now())}`,
  });
  const addon = `${API}/${encodeURIComponent(o.addon)}`;

  const existing = previewsOf(
    await body(await http(`${addon}/`, { headers: auth() }), 'add-on detail'),
  );
  const same =
    existing.length === o.screenshots.length &&
    existing.every((p, i) => p.caption === o.screenshots[i]?.caption);
  if (same && o.force !== true) {
    log(`screenshots: ${String(existing.length)} already up to date`);
    return false;
  }

  for (const p of existing) {
    await body(
      await http(`${addon}/previews/${String(p.id)}/`, { method: 'DELETE', headers: auth() }),
      `delete screenshot ${String(p.id)}`,
    );
  }
  for (const [position, s] of o.screenshots.entries()) {
    const form = new FormData();
    form.set(
      'image',
      new Blob([s.image], { type: 'image/png' }),
      `screenshot-${String(position)}.png`,
    );
    form.set('position', String(position));
    const created = await body(
      await http(`${addon}/previews/`, { method: 'POST', headers: auth(), body: form }),
      `upload screenshot ${String(position + 1)}`,
    );
    const id = (created as { id?: unknown } | null)?.id;
    if (typeof id !== 'number')
      throw new Error(`upload screenshot ${String(position + 1)}: no id returned.`);
    // The caption is a translated field, which AMO accepts only as JSON, not with the image.
    await body(
      await http(`${addon}/previews/${String(id)}/`, {
        method: 'PATCH',
        headers: { ...auth(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: { 'en-US': s.caption }, position }),
      }),
      `caption screenshot ${String(position + 1)}`,
    );
  }
  log(`screenshots: replaced ${String(existing.length)} with ${String(o.screenshots.length)}`);
  return true;
}

function need(name: string): string {
  const v = process.env[name];
  if (v === undefined || v.trim() === '') throw new Error(`${name} is not set.`);
  return v.trim();
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { force: { type: 'boolean', default: false } } });
  const store = JSON.parse(readFileSync(STORE, 'utf8')) as {
    directory: string;
    screenshots: { file: string; caption: string }[];
  };
  const overlay = JSON.parse(readFileSync(OVERLAY, 'utf8')) as {
    browser_specific_settings: { gecko: { id: string } };
  };
  await syncPreviews({
    credentials: { issuer: need('AMO_JWT_ISSUER'), secret: need('AMO_JWT_SECRET') },
    addon: overlay.browser_specific_settings.gecko.id,
    screenshots: store.screenshots.map((s) => ({
      caption: s.caption,
      image: readFileSync(`${ROOT}${store.directory}/${s.file}`),
    })),
    force: values.force,
  });
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((exc: unknown) => {
    process.stderr.write(`amo-previews: ${exc instanceof Error ? exc.message : String(exc)}\n`);
    process.exit(1);
  });
}
