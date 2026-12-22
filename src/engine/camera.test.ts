import { OrthographicCamera } from 'three';
import { OrbitControls } from 'three-stdlib';
import { expect, it } from 'vitest';

import { CameraController } from './CameraController';
import {
  cameraConfig,
  clampZoom,
  fitZoom,
  normalizeAzimuth,
  radians,
  shortestTurn,
  turnStep,
} from './cameraMath';

it.each([
  [-720, 0],
  [-45, 315],
  [360, 0],
  [765, 45],
])('normalizes %s degrees', (angle, expected) => {
  expect(normalizeAzimuth(angle)).toBe(expected);
});

it('crosses north on the shortest absolute turn and keeps the sign of a relative turn', () => {
  expect(shortestTurn(350, 10)).toBe(20);
  expect(shortestTurn(10, 350)).toBe(-20);

  for (const remaining of [-360, -90, 90, 360]) {
    const step = turnStep(remaining, 1 / 60);
    expect(step / remaining).toBeGreaterThan(0);
    expect(step / remaining).toBeLessThan(1);
  }

  expect(turnStep(-0.001, 1 / 60)).toBe(-0.001);
});

it('bounds zoom and rejects nonfinite inputs', () => {
  expect(clampZoom(-5, 2, 180)).toBe(2);
  expect(clampZoom(7, 2, 180)).toBe(7);
  expect(clampZoom(200, 2, 180)).toBe(180);
  expect(() => clampZoom(NaN, 2, 180)).toThrow();
  expect(() => clampZoom(Infinity, 2, 180)).toThrow();
});

it.each([
  [50, 4, 320, 750, 13, 25],
  [3, 40, 1200, 320, 77, 70],
  [25, 10, 360, 600, 135, 35],
])('fits every projected corner of %s × %s into %s × %s', (w, d, width, height, a, e) => {
  const zoom = fitZoom(w, d, { width, height }, a, e);
  let extent = 0;

  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2])
      for (const y of [0, w >= 10 && d >= 10 ? 2.2 : -0.7]) {
        const px = x * Math.cos(radians(a)) - z * Math.sin(radians(a));
        const py =
          y * Math.cos(radians(e)) -
          (x * Math.sin(radians(a)) + z * Math.cos(radians(a))) * Math.sin(radians(e));

        extent = Math.max(
          extent,
          (2 * Math.abs(px) * zoom) / width,
          (2 * Math.abs(py) * zoom) / height,
        );
      }

  expect(extent).toBeCloseTo(1 / cameraConfig.padding, 8);
});

it('accumulates signed turns across north and replaces an unfinished turn with rotateTo', () => {
  const camera = new OrthographicCamera(),
    orbit = new OrbitControls(camera);
  const rig = new CameraController(camera, orbit, 10, 10, () => ({ width: 800, height: 500 }));
  rig.reset();
  for (let i = 0; i < 4; i++) rig.rotateBy(-90);
  let travelled = 0,
    last = rig.getState().azimuthDeg;

  for (let i = 0; i < 120; i++) {
    rig.update(1 / 60);
    const angle = rig.getState().azimuthDeg;
    travelled += shortestTurn(last, angle);
    last = angle;
  }

  expect(travelled).toBeCloseTo(-360);
  rig.rotateBy(90);
  rig.update(1 / 60);
  rig.rotateTo(350);
  for (let i = 0; i < 120; i++) rig.update(1 / 60);
  expect(rig.getState().azimuthDeg).toBeCloseTo(350);
  rig.setZoom(-2);
  expect(rig.getState().zoom).toBe(orbit.minZoom);
});
