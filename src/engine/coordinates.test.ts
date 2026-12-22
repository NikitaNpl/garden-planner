import { expect, it } from 'vitest';

import { footprintCenterInWorld } from './coordinates';

it('maps the footprint center from centimeters to XZ in meters', () => {
  expect(footprintCenterInWorld(100, 200, 300, 120)).toEqual([2.5, 0, 2.6]);
});

import { gardenToWorld, worldToGarden } from './coordinates';

it('round trips integer centimeters including binary rounding boundaries', () => {
  for (const xCm of [-29, 0, 29, 150, 999]) {
    const p = { xCm, yCm: 57 };
    const w = gardenToWorld(p);
    expect(w).toEqual({ x: xCm / 100, y: 0, z: 0.57 });
    expect(worldToGarden({ ...w, y: 14 })).toEqual(p);
  }
});

it('floors continuous hits without pulling outside points into the plot', () => {
  expect(worldToGarden({ x: -0.0001, y: 0, z: 9.9999 })).toEqual({
    xCm: -1,
    yCm: 999,
  });

  expect(() => worldToGarden({ x: NaN, y: 0, z: 0 })).toThrow();
  expect(() => gardenToWorld({ xCm: 0.1, yCm: 0 })).toThrow();
});
