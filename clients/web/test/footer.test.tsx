// SPDX-License-Identifier: GPL-3.0-or-later
/** The footer under every page. */

import { cleanup, render, screen, within } from '@testing-library/react';
import { VERSION } from '@unichef/core';
import { afterEach, describe, expect, it } from 'vitest';

import constants from '../../../project.constants.json';
import { Footer } from '../src/app/Footer.js';

afterEach(cleanup);

const href = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Site links' }))
    .getByRole('link', { name })
    .getAttribute('href');

describe('Footer', () => {
  it('FR-011: credits the author and links source, docs, site and the version', () => {
    render(<Footer />);
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByText(/^Made with/).textContent).toBe('Made with  by 0xdolan');
    expect(footer.getByRole('img', { name: 'love' })).toBeTruthy();
    expect(footer.getByRole('link', { name: '0xdolan' }).getAttribute('href')).toBe(
      'https://github.com/0xdolan',
    );
    expect(href('Source')).toBe(constants.REPO_URL);
    expect(href('Docs')).toBe('#/docs');
    expect(href('Site')).toBe(constants.PAGES_URL);
    expect(href(`v${VERSION}`)).toBe(`${constants.REPO_URL}/releases/tag/v${VERSION}`);
  });

  it('FR-019: links the downloads, licence and privacy notice, and only off-site links drop the referrer', () => {
    render(<Footer />);
    expect(href('Downloads')).toBe(`${constants.REPO_URL}/releases/latest`);
    expect(href('Licence')).toBe(`${constants.REPO_URL}/blob/main/LICENSE`);
    expect(href('Privacy')).toBe(`${constants.REPO_URL}/blob/main/PRIVACY.md`);
    const links = within(screen.getByRole('navigation', { name: 'Site links' })).getAllByRole(
      'link',
    );
    expect(links.map((a) => a.textContent)).toEqual([
      'Docs',
      'Source',
      'Downloads',
      'Licence',
      'Privacy',
      'Site',
      `v${VERSION}`,
    ]);
    for (const a of links) {
      expect(a.getAttribute('rel')).toBe(
        a.getAttribute('href')?.startsWith('#') ? null : 'noreferrer',
      );
    }
  });
});
