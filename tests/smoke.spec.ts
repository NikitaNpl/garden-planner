import { test, expect, type Locator } from '@playwright/test';

async function settledFrame(canvas: Locator) {
  let previous: Buffer | undefined;
  await expect
    .poll(
      async () => {
        const current = await canvas.screenshot();
        const settled = previous?.equals(current) ?? false;
        previous = current;
        return settled;
      },
      { intervals: [150] },
    )
    .toBe(true);
  return previous!;
}

test('renders the garden and restores the camera after interaction', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Мой сад' })).toBeVisible();
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const initial = await settledFrame(canvas);
  const changedFrom = (frame: Buffer) =>
    expect
      .poll(async () => (await canvas.screenshot()).equals(frame))
      .toBe(false);
  const reset = page.getByRole('button', { name: 'Сброс камеры' });

  await page.getByRole('button', { name: '+90°', exact: true }).click();
  await changedFrom(initial);
  const turned = await settledFrame(canvas);

  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: viewport.height + 100 });
  await settledFrame(canvas);
  await page.setViewportSize(viewport);
  expect((await settledFrame(canvas)).equals(turned)).toBe(true);

  await page.getByRole('button', { name: '−90°', exact: true }).click();
  expect((await settledFrame(canvas)).equals(initial)).toBe(true);

  const bounds = (await canvas.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 4 });
  await page.mouse.up();
  await changedFrom(initial);
  const orbited = await settledFrame(canvas);

  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 150, y + 30, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await changedFrom(orbited);
  const panned = await settledFrame(canvas);

  await page.mouse.wheel(0, -180);
  await changedFrom(panned);
  await reset.click();
  expect((await settledFrame(canvas)).equals(initial)).toBe(true);

  // Reset during the inertia of a fresh drag.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y);
  await page.mouse.up();
  await reset.press('Enter');
  // Compare camera frames with the hover marker outside the canvas.
  await page.mouse.move(0, 0);
  expect((await settledFrame(canvas)).equals(initial)).toBe(true);
  expect(errors).toEqual([]);
});
