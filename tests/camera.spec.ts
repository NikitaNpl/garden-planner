import { expect, type Page, test } from '@playwright/test';

import type { CameraState } from '@/engine/CameraController';

function state(page: Page) {
  return page
    .locator('canvas')
    .evaluate((el) =>
      (el as HTMLCanvasElement & { readGardenCamera(): CameraState }).readGardenCamera(),
    );
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');

  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');

    return canvas && 'readGardenCamera' in canvas;
  });
});

test('queues toolbar turns, interrupts on pointer down and fits the current view on resize', async ({
  page,
}) => {
  const right = page.getByRole('button', { name: '+90°', exact: true });
  await expect.poll(() => state(page).then((s) => s.azimuthDeg)).toBeCloseTo(45);

  await right.evaluate((el) => {
    for (let i = 0; i < 5; i++) (el as HTMLButtonElement).click();
  });

  await expect(page.getByLabel('Азимут')).toHaveText('135');
  const box = (await page.locator('canvas').boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await right.evaluate((el) => (el as HTMLButtonElement).click());
  await page.mouse.down();
  const stopped = await state(page);
  expect(stopped.azimuthDeg).toBeLessThan(224);
  await page.mouse.up();
  await page.mouse.wheel(0, -120);
  await expect.poll(() => state(page).then((s) => s.zoom)).toBeGreaterThan(stopped.zoom);
  expect((await state(page)).azimuthDeg).toBeCloseTo(stopped.azimuthDeg, 5);

  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 60, y + 20, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => state(page).then((s) => s.target)).not.toEqual([5, 0, 5]);
  await page.getByRole('button', { name: 'Вписать участок' }).click();
  const fit = await state(page);
  expect(fit.target).toEqual([5, 0, 5]);
  expect(fit.azimuthDeg).toBeCloseTo(stopped.azimuthDeg, 4);
  expect(fit.zoom).toBeGreaterThan(stopped.zoom);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(() => state(page).then((s) => s.zoom)).toBeLessThan(fit.zoom);
  const mobile = (await page.locator('canvas').boundingBox())!;
  const a = (fit.azimuthDeg * Math.PI) / 180;
  const span = 10 * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
  expect((await state(page)).zoom * span).toBeCloseTo(mobile.width / 1.12, 3);
});

test.describe('touch input', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('view gates selection, pinch pans and zooms, cancellation releases the next tap', async ({
    page,
  }) => {
    await expect.poll(() => state(page).then((s) => s.azimuthDeg)).toBeCloseTo(45);
    const mode = page.getByRole('combobox', { name: 'Режим' });
    await mode.selectOption('view');
    const box = (await page.locator('canvas').boundingBox())!;
    const x = Math.floor(box.x + box.width / 2),
      y = Math.floor(box.y + box.height / 2);
    const selection = page.getByLabel('Выбор', { exact: true });
    await page.touchscreen.tap(x, y);
    await expect(selection).toHaveText('—');
    await mode.selectOption('edit');
    const session = await page.context().newCDPSession(page);
    const before = await state(page);

    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: x - 30, y, id: 1 },
        { x: x + 30, y, id: 2 },
      ],
    });

    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: x - 50, y: y + 15, id: 1 },
        { x: x + 60, y: y + 15, id: 2 },
      ],
    });

    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => state(page).then((s) => s.zoom)).toBeGreaterThan(before.zoom);
    await expect.poll(() => state(page).then((s) => s.target)).not.toEqual(before.target);
    await expect(selection).toHaveText('—');
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(selection).toHaveText('—');
    await page.touchscreen.tap(x, y);
    await expect(selection).toHaveText(/\d+, \d+/);
  });
});

test('keeps an edge cell reachable after a large pan and restores tilt', async ({ page }) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + box.height / 4, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => state(page).then((s) => s.elevationDeg)).toBeCloseTo(70);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + box.width * 0.45, y, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await page.mouse.move(x, y);
  await expect(page.getByLabel('Наведение', { exact: true })).toHaveText('0, 19');
  await expect(page.getByLabel('Выбор', { exact: true })).toHaveText('—');
  await page.mouse.click(x, y);
  await expect(page.getByLabel('Выбор', { exact: true })).toHaveText('0, 19');
  await page.getByRole('button', { name: 'Сброс камеры' }).click();
  await expect.poll(() => state(page).then((s) => s.elevationDeg)).toBeCloseTo(35.264, 3);
  expect((await state(page)).target).toEqual([5, 0, 5]);
});
