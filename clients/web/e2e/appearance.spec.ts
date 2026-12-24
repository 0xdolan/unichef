// SPDX-License-Identifier: GPL-3.0-or-later
/** Theme and fonts in a real browser: applied, saved, self-hosted and accessible (FR-017, FR-018). */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('FR-017, FR-018: the appearance dialog switches theme and fonts, and they survive a reload', async ({
  page,
}) => {
  const fontHosts = new Set<string>();
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fontHosts.add(new URL(r.url()).origin);
  });

  await page.goto('./#/');
  // The defaults are Manrope and Source Code Pro.
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily))
    .toMatch(/^"?Manrope Variable"?,/);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('16px "Manrope Variable"'))).toBe(true);

  await page.getByRole('button', { name: 'Appearance' }).click();
  const dialog = page.getByRole('dialog', { name: 'Appearance' });
  await expect(dialog).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .include('dialog')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

  await dialog.getByRole('radio', { name: 'Light' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await dialog.getByRole('combobox', { name: 'Text font' }).selectOption('Inter');
  await dialog.getByRole('combobox', { name: 'Code font' }).selectOption('JetBrains Mono');
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('16px "Inter Variable"')))
    .toBe(true);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily))
    .toMatch(/^"?Inter Variable"?,/);
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--font-mono'),
      ),
    )
    .toMatch(/^"JetBrains Mono Variable"/);

  // SEC-002: every font came from UniChef's own origin.
  const origin = new URL(page.url()).origin;
  expect([...fontHosts]).toEqual([origin]);
});
