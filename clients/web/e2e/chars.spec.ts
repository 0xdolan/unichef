// SPDX-License-Identifier: GPL-3.0-or-later
/** Character lookup, queries and lists (FR-005, FR-006, FR-024 to FR-026). */
import { expect, test } from '@playwright/test';

test('FR-005: look up U+0645 by code point and by a loose name', async ({ page }) => {
  await page.goto('./#/char/U+0645');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ARABIC LETTER MEEM');
  await expect(page.getByText('Arabic', { exact: true }).first()).toBeVisible();

  await page.goto('./#/chars');
  await page.getByRole('main').getByRole('searchbox').fill('arabic_letter-meem');
  await page.getByRole('link', { name: 'U+0645', exact: true }).click();
  await expect(page).toHaveURL(/#\/char\/U\+0645$/);
});

test('FR-006: a query returns the same characters as the Python core', async ({ page }) => {
  await page.goto(`./#/chars?q=${encodeURIComponent('name~/ARROW$/ & gc=Sm & age<=6.0')}`);
  // 73 is what `unichef search` returns for this query on the pinned UCD.
  await expect(page.getByText(/^73 characters · \d+ ms$/)).toBeVisible();
});

test('FR-024: arrow keys and the pager step between characters', async ({ page }) => {
  await page.goto('./#/char/U+0041');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('LATIN CAPITAL LETTER A');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#\/char\/U\+0042$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('LATIN CAPITAL LETTER B');
  const pager = page.getByRole('navigation', { name: 'Character navigation' });
  await pager.getByRole('link', { name: 'Previous U+0041' }).click();
  await expect(page).toHaveURL(/#\/char\/U\+0041$/);
  await pager.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/#\/char\/U\+0042$/);
});

test('FR-025: compare adds a character and marks the rows that differ', async ({ page }) => {
  await page.goto('./#/char/U+0041');
  await page.getByRole('link', { name: 'Compare' }).click();
  await expect(page).toHaveURL(/#\/compare\/U\+0041$/);
  await page.getByRole('textbox', { name: 'Add a character' }).fill('Α');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).toHaveURL(/#\/compare\/U\+0041,U\+0391$/);
  const script = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Script', exact: true }) });
  await expect(script).toHaveAttribute('data-differs', 'true');
  await page.getByRole('button', { name: 'Remove U+0041' }).click();
  await expect(page).toHaveURL(/#\/compare\/U\+0391$/);
});

test('FR-026: a block steps to the next one and the grid keeps its cell size', async ({ page }) => {
  await page.goto('./#/blocks/Basic_Latin');
  await page
    .getByRole('group', { name: 'Cell size' })
    .getByRole('button', { name: 'Large' })
    .click();
  await page
    .getByRole('navigation', { name: 'Block navigation' })
    .getByRole('link', { name: 'Next block' })
    .click();
  await expect(page).toHaveURL(/#\/blocks\/Latin-1_Supplement$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Latin-1 Supplement');
  await expect(
    page.getByRole('group', { name: 'Cell size' }).getByRole('button', { name: 'Large' }),
  ).toHaveAttribute('aria-pressed', 'true');
  const box = await page.getByRole('list', { name: 'Latin-1 Supplement' }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThan(300);
});
