import { expect, it } from 'vitest';
import { footprintCenterInWorld } from './coordinates';

it('maps the footprint center from centimeters to XZ in meters', () => {
  expect(footprintCenterInWorld(100, 200, 300, 120)).toEqual([2.5, 0, 2.6]);
});
