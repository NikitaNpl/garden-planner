import { test, expect } from '@playwright/test';
test('scene shell and camera controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Мой сад' })).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: '+90°', exact: true }).click();
  await page.getByRole('button', { name: 'Сброс камеры' }).click();
  expect(errors).toEqual([]);
});
