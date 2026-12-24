// SPDX-License-Identifier: GPL-3.0-or-later
/** The docs table of contents (FR-028) and the About page (FR-029). */
import { expect, test } from '@playwright/test';

test('FR-028: the contents follow the reader and fold on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./#/docs/reference/ops/to-base64');
  const toc = page.getByRole('navigation', { name: 'On this page' });
  await expect(toc).toBeVisible();
  const links = toc.getByRole('link');
  const last = links.last();
  const name = (await last.textContent()) ?? '';
  await page.getByRole('heading', { name, exact: true }).scrollIntoViewIfNeeded();
  await expect(toc.locator('[aria-current="location"]')).toHaveCount(1);
  await links.first().click();
  await expect(links.first()).toHaveAttribute('aria-current', 'location');
  await expect(page).toHaveURL(/\?s=/);
  // A shared section link opens at that section.
  await page.goto(`./#/docs/reference/ops/to-base64?s=how-it-works`);
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 800 });
  const folded = page.getByRole('navigation', { name: 'On this page' });
  await expect(folded.getByRole('link').first()).toBeHidden();
  await folded.getByText('On this page').click();
  await expect(folded.getByRole('link').first()).toBeVisible();
});

test('FR-029: About filters its package list and copies the versions', async ({ page }) => {
  await page.goto('./#/about');
  const status = page.getByRole('status').filter({ hasText: 'packages' });
  const all = (await status.textContent()) ?? '';
  await page.getByRole('searchbox', { name: 'Filter packages' }).fill('react');
  await expect(status).not.toHaveText(all);
  await expect(page.locator('summary').first()).toContainText('react');
  await expect(page.getByRole('button', { name: 'Copy versions' })).toBeVisible();
});
