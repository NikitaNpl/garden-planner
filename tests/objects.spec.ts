import { expect, type Page, test } from '@playwright/test';

import type { CameraState } from '@/engine/CameraController';

test.use({ viewport: { width: 1100, height: 840 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/');

  await page.waitForFunction(() => {
    const c = document.querySelector('canvas');

    return c && 'readGardenCamera' in c;
  });
});

const count = (p: Page) => p.getByLabel('Количество объектов');
const pos = (p: Page) => p.getByLabel('Позиция объекта');
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });

async function screen(page: Page, xCm: number, yCm: number, up = 0) {
  const canvas = page.locator('canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const state = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement & { readGardenCamera(): CameraState }).readGardenCamera(),
  );
  const a = (state.azimuthDeg * Math.PI) / 180,
    e = (state.elevationDeg * Math.PI) / 180;
  const dx = xCm / 100 - state.target[0],
    dz = yCm / 100 - state.target[2];

  return {
    x: box.x + box.width / 2 + state.zoom * (dx * Math.cos(a) - dz * Math.sin(a)),
    y:
      box.y +
      box.height / 2 +
      state.zoom *
        ((dx * Math.sin(a) + dz * Math.cos(a)) * Math.sin(e) -
          (up - state.target[1]) * Math.cos(e)),
  };
}

async function clickPlot(page: Page, x: number, y: number, up = 0) {
  const p = await screen(page, x, y, up);
  await page.mouse.click(p.x, p.y);
}

test('validates ghost, edits the placed bed and restores deletion', async ({ page }) => {
  await button(page, 'Грядка').click();
  await clickPlot(page, 970, 970);
  await expect(page.getByRole('status').filter({ hasText: 'За границей участка' })).toBeVisible();
  await clickPlot(page, 120, 120);
  await expect(page.getByText('Пересечение с объектом', { exact: true })).toBeVisible();
  await expect(count(page)).toHaveText('5');
  const p = await screen(page, 425, 175);
  await page.mouse.move(p.x, p.y);
  await expect(pos(page)).toHaveText('400, 150');
  await expect(button(page, 'Подтвердить')).toBeEnabled();
  await page.mouse.click(p.x, p.y);
  await expect(count(page)).toHaveText('6');
  await button(page, 'Объект +90°').click();
  await expect(page.getByText('Пересечение с объектом', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Угол объекта')).toHaveText('0°');
  await page.getByLabel('Ширина, см').fill('111');
  await page.getByLabel('Длина, см').fill('101');
  await button(page, 'Применить размеры').click();
  await button(page, 'Объект −90°').click();
  await expect(page.getByLabel('Угол объекта')).toHaveText('270°');
  await expect(pos(page)).toHaveText('405, 145');
  await button(page, 'Переместить').click();
  await clickPlot(page, 825, 825);
  await expect(pos(page)).toHaveText('800, 800');
  await clickPlot(page, 415, 215); // Clear selection and pick the rendered bed again.
  await clickPlot(page, 850, 850, 0.32);
  await expect(pos(page)).toHaveText('800, 800');
  await button(page, 'Переместить').click();
  const from = await screen(page, 850, 850, 0.32),
    to = await screen(page, 902, 851, 0.32);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(pos(page)).toHaveText('850, 800');
  await expect(page.getByLabel('Азимут')).toHaveText('45');
  await button(page, 'Удалить объект').click();
  await expect(count(page)).toHaveText('5');
  await button(page, 'Отменить действие').click();
  await expect(count(page)).toHaveText('6');
  await button(page, 'Повторить действие').click();
  await expect(count(page)).toHaveText('5');
});

test('places at the same logical coordinates across eight compass bearings and a free bearing', async ({
  page,
}) => {
  test.setTimeout(90000);
  const angles = [45, 90, 135, 180, 225, 270, 315, 0, 23];

  for (const [i, angle] of angles.entries()) {
    if (i) {
      const c = page.locator('canvas');
      await c.scrollIntoViewIfNeeded();
      const box = (await c.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - (box.height * (angle === 23 ? 23 : 45)) / 360, y, { steps: 4 });
      await page.mouse.up();
      await expect(page.getByLabel('Азимут')).toHaveText(String(angle));
      await expect(pos(page)).toHaveText('400, 200');
      await button(page, 'Удалить объект').click();
    }

    await button(page, 'Дорожка').click();
    await button(page, 'Объект +90°').click();
    await clickPlot(page, 425, 225);
    await expect(count(page)).toHaveText('6');
    await expect(pos(page)).toHaveText('400, 200');
    await expect(page.getByLabel('Угол объекта')).toHaveText('90°');
  }
});

test('camera gestures preserve a draft and touch requires explicit confirmation', async ({
  page,
}) => {
  await button(page, 'Дерево').click();
  await page.getByLabel('Шаг привязки').selectOption('10');
  const p = await screen(page, 425, 225);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 42, p.y, { steps: 4 });
  await page.mouse.up();
  await expect(count(page)).toHaveText('5');
  const session = await page.context().newCDPSession(page);
  const x = Math.round(p.x),
    y = Math.round(p.y);

  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: x - 25, y, id: 1 },
      { x: x + 25, y, id: 2 },
    ],
  });

  await session.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: x - 45, y: y + 15, id: 1 },
      { x: x + 45, y: y + 15, id: 2 },
    ],
  });

  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(count(page)).toHaveText('5');
  await button(page, 'Отмена').click();
  await expect(page.getByLabel('Свойства объекта')).toHaveCount(0);
  await button(page, 'Сброс камеры').click();
  await button(page, 'Дерево').click();
  const dest = await screen(page, 425, 225);
  await page.touchscreen.tap(dest.x, dest.y);
  await expect(pos(page)).toHaveText('420, 220');
  await expect(count(page)).toHaveText('5');
  await button(page, 'Подтвердить').click();
  await expect(count(page)).toHaveText('6');
  await page.getByRole('combobox', { name: 'Режим' }).selectOption('view');
  await expect(button(page, 'Дерево')).toBeDisabled();
  await expect(button(page, 'Удалить объект')).toHaveCount(0);
});

test('cancelling a captured touch drag preserves the demo object and camera', async ({ page }) => {
  const origin = await screen(page, 700, 400, 1.66);
  await page.touchscreen.tap(origin.x, origin.y);
  await expect(page.getByRole('heading', { name: 'Теплица' })).toBeVisible();
  await button(page, 'Переместить').click();
  const p = await screen(page, 700, 400, 1.66);
  const cdp = await page.context().newCDPSession(page);

  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: p.x, y: p.y }],
  });

  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: p.x + 52, y: p.y + 20 }],
  });

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(pos(page)).toHaveText('550, 50');
  await expect(button(page, 'Переместить')).toBeVisible();
  await expect(page.getByLabel('Азимут')).toHaveText('45');
  await expect(button(page, 'Отменить действие')).toBeDisabled();
});
