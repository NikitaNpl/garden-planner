import { expect, type Locator, test } from '@playwright/test';

type CameraState = {
  position: [number, number, number];
  target: [number, number, number];
  zoom: number;
};

async function readCamera(canvas: Locator, frameCount: number) {
  return canvas.evaluate(async (element, count) => {
    const source = element as HTMLCanvasElement & {
      readGardenCamera?: () => CameraState | null;
    };
    const frames: CameraState[] = [];

    for (let frame = 0; frame < count; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const state = source.readGardenCamera?.();
      if (!state) return [];
      frames.push(state);
    }

    return frames;
  }, frameCount);
}

async function expectCamera(canvas: Locator, expected: CameraState, label: string, precision = 5) {
  // Sampling consecutive frames catches residual damping after reset.
  await expect
    .poll(
      async () => {
        const frames = await readCamera(canvas, 8);

        return frames.map((frame) => ({
          position: frame.position.map((value, i) => value - expected.position[i]),
          target: frame.target.map((value, i) => value - expected.target[i]),
          zoom: frame.zoom - expected.zoom,
        }));
      },
      { message: label },
    )
    .toEqual(
      Array.from({ length: 8 }, () => ({
        position: Array.from({ length: 3 }, () => expect.closeTo(0, precision)),
        target: Array.from({ length: 3 }, () => expect.closeTo(0, precision)),
        zoom: expect.closeTo(0, precision),
      })),
    );
}

async function expectGardenPixels(canvas: Locator) {
  await expect
    .poll(
      async () => {
        const png = await canvas.screenshot();

        return canvas.page().evaluate(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          const sample = new OffscreenCanvas(96, 96);
          const context = sample.getContext('2d')!;
          context.drawImage(bitmap, 0, 0, 96, 96);
          bitmap.close();
          const pixels = context.getImageData(0, 0, 96, 96).data;
          let grass = 0,
            soil = 0;

          for (let i = 0; i < pixels.length; i += 4) {
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            if (g > r + 10 && g > b + 35) grass++;
            if (r > g + 15 && g > b + 10) soil++;
          }

          return { grass, soil, hasTerrain: grass > 100 && soil > 10 };
        }, png.toString('base64'));
      },
      { message: 'Canvas contains rendered grass and soil pixels' },
    )
    .toMatchObject({ hasTerrain: true });
}

test('renders the garden and restores the camera after interaction', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let phase = 'initial render';
  const canvas = page.locator('canvas');

  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Мой сад' })).toBeVisible();
    await expect(canvas).toBeVisible();
    await expectGardenPixels(canvas);
    const viewport = page.viewportSize()!;
    const expectedZoom = (height: number) =>
      Math.min(680, Math.max(320, height * 0.65)) / 17 - 2 / 17;
    const initial: CameraState = {
      position: [15, 10, 15],
      target: [5, 0, 5],
      zoom: expectedZoom(viewport.height),
    };
    await expectCamera(canvas, initial, phase);
    const reset = page.getByRole('button', { name: 'Сброс камеры' });

    phase = '+90° rotation';
    await page.getByRole('button', { name: '+90°', exact: true }).click();
    const turned: CameraState = { ...initial, position: [15, 10, -5] };
    await expectCamera(canvas, turned, phase);

    phase = 'resize without replaying the orbit command';
    const resized = { ...viewport, height: viewport.height + 100 };
    await page.setViewportSize(resized);
    await expectCamera(canvas, { ...turned, zoom: expectedZoom(resized.height) }, phase);
    await page.setViewportSize(viewport);
    await expectCamera(canvas, turned, 'original viewport without replaying the orbit command');

    phase = '−90° rotation';
    await page.getByRole('button', { name: '−90°', exact: true }).click();
    await expectCamera(canvas, initial, phase);

    phase = 'left drag orbit';
    const bounds = (await canvas.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 4 });
    await page.mouse.up();
    const azimuth = Math.PI / 4 - (2 * Math.PI * 100) / Math.round(bounds.height);
    const radius = Math.hypot(10, 10);
    const orbited: CameraState = {
      ...initial,
      position: [5 + radius * Math.sin(azimuth), 10, 5 + radius * Math.cos(azimuth)],
    };
    // OrbitControls approaches the drag result asymptotically.
    await expectCamera(canvas, orbited, phase, 2);

    phase = 'right drag pan';
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(x + 150, y + 30, { steps: 4 });
    await page.mouse.up({ button: 'right' });
    const shift: CameraState['target'] = [
      (-50 * Math.cos(azimuth) - (30 * Math.sin(azimuth)) / Math.sqrt(3)) / initial.zoom,
      (30 * Math.sqrt(2 / 3)) / initial.zoom,
      (50 * Math.sin(azimuth) - (30 * Math.cos(azimuth)) / Math.sqrt(3)) / initial.zoom,
    ];
    const translate = (vector: CameraState['target']): CameraState['target'] => [
      vector[0] + shift[0],
      vector[1] + shift[1],
      vector[2] + shift[2],
    ];
    const panned: CameraState = {
      ...orbited,
      position: translate(orbited.position),
      target: translate(orbited.target),
    };
    await expectCamera(canvas, panned, phase, 2);

    phase = 'wheel zoom';
    await page.mouse.wheel(0, -180);
    await expectCamera(canvas, { ...panned, zoom: initial.zoom / 0.95 }, phase, 2);
    phase = 'reset after orbit, pan and zoom';
    await reset.click();
    await expectCamera(canvas, initial, phase);

    phase = 'reset during drag inertia';
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 100, y);
    await page.mouse.up();
    const [beforeReset] = await readCamera(canvas, 1);
    expect(Math.abs(beforeReset.position[0] - initial.position[0])).toBeGreaterThan(0.1);
    await reset.press('Enter');
    await page.mouse.move(0, 0);
    await expectCamera(canvas, initial, phase);
    await expectGardenPixels(canvas);
    expect(errors).toEqual([]);
  } catch (error) {
    const camera = await readCamera(canvas, 1).catch(() => []);

    await testInfo.attach('camera-diagnostics', {
      body: JSON.stringify({ phase, camera, viewport: page.viewportSize(), errors }, null, 2),
      contentType: 'application/json',
    });

    throw error;
  }
});
