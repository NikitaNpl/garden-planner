import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1100, height: 840 }, hasTouch: true });
test('picks the same off-center cell through one full orbit', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await canvas.boundingBox())?.height).toBe(544);
  const bounds = (await canvas.boundingBox())!;
  const cx = bounds.x + bounds.width / 2,
    cy = bounds.y + bounds.height / 2;
  const zoom = Math.min(bounds.width, bounds.height) / 17;
  // Independent orthographic projection relative to the initial target (5,0,5).
  function screen(x: number, z: number, angle: number) {
    const a = (angle * Math.PI) / 180;
    return {
      x: cx + zoom * (x * Math.cos(a) - z * Math.sin(a)),
      y: cy + (zoom * (x * Math.sin(a) + z * Math.cos(a))) / Math.sqrt(3),
    };
  }
  const selected = page.getByLabel('Выбор', { exact: true }),
    hover = page.getByLabel('Наведение', { exact: true });
  for (const [step, angle] of [
    45, 90, 135, 180, 225, 270, 315, 0, 45,
  ].entries()) {
    if (step > 0) {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - bounds.height / 8, cy, { steps: 5 });
      await page.mouse.up();
      await expect(page.getByLabel('Азимут')).toHaveText(String(angle));
      await expect(selected).toHaveText('11, 6');
    }
    const other = screen(-2.75, 2.25, angle);
    await expect(async () => {
      await page.mouse.move(other.x, other.y);
      await expect(hover).toHaveText('4, 14', { timeout: 500 });
    }).toPass({ timeout: 8000 });
    await page.mouse.click(other.x, other.y);
    await expect(selected).toHaveText('4, 14');
    const target = screen(0.75, -1.75, angle);
    await page.mouse.move(target.x, target.y);
    await expect(hover).toHaveText('11, 6');
    await page.touchscreen.tap(target.x, target.y);
    await expect(selected).toHaveText('11, 6');
  }
  // Four wheel steps around the target, followed by a screen-space pan.
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(cx + 64, cy + 32, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  const other = screen(-2.75, 2.25, 45);
  const x = cx + (other.x - cx) / 0.95 ** 4 + 64,
    y = cy + (other.y - cy) / 0.95 ** 4 + 32;
  await page.mouse.move(x, y);
  await expect(hover).toHaveText('4, 14');
  await page.mouse.click(x, y);
  await expect(selected).toHaveText('4, 14');
  await page.mouse.move(bounds.x + 2, bounds.y + 2);
  await expect(hover).toHaveText('—');
  await page.mouse.click(bounds.x + 2, bounds.y + 2);
  await expect(selected).toHaveText('4, 14');
});
