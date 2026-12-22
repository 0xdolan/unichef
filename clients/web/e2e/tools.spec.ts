// SPDX-License-Identifier: GPL-3.0-or-later
/** The regex lab and the playground: inputs beside results, copy, reuse and share (FR-027). */
import { expect, test } from '@playwright/test';

test('FR-027: regex flags toggle as pills and the inputs sit beside the results', async ({
  page,
}) => {
  await page.goto(`./#/regex?p=${encodeURIComponent('café')}&f=`);
  await page.getByRole('textbox', { name: 'Test text' }).fill('café CAFÉ Café');
  const status = page.getByRole('region', { name: 'Matches' }).locator('[data-status]').first();
  await expect(status).toContainText(/^1 matches/);
  await page.getByRole('checkbox', { name: /Ignore case/ }).click();
  await expect(status).toContainText(/^3 matches/);
  await expect(page).toHaveURL(/f=i$/);
  const inputs = await page.getByRole('region', { name: 'Pattern and text' }).boundingBox();
  const results = await page.getByRole('region', { name: 'Matches' }).boundingBox();
  expect(results?.x ?? 0).toBeGreaterThan((inputs?.x ?? 0) + (inputs?.width ?? 0) - 1);
});

test('FR-027: a playground output feeds back as the next input', async ({ page }) => {
  await page.goto('./#/playground/sha1');
  const input = page.getByRole('textbox', { name: 'Input text' });
  await input.fill('abc');
  const output = page.getByRole('region', { name: 'Output' });
  await expect(output.locator('pre')).toHaveText('a9993e364706816aba3e25717850c26c9cd0d89d');
  await output.getByRole('button', { name: 'Use as input' }).click();
  await expect(input).toHaveValue('a9993e364706816aba3e25717850c26c9cd0d89d');
  await expect(output.locator('pre')).not.toHaveText('a9993e364706816aba3e25717850c26c9cd0d89d');
  await expect(page.getByRole('link', { name: 'Open in the workbench' })).toHaveAttribute(
    'href',
    /^#\/\?r=/,
  );
});
