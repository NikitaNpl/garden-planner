import { describe, expect, it } from 'vitest';

import { footprintCenterCm } from './coordinates';

describe('footprint center in centimeters', () => {
  it('finds the center relative to the footprint origin', () => {
    expect(footprintCenterCm(100, 200, 300, 120)).toEqual([250, 260]);
  });

  it('preserves a half-centimeter center for odd dimensions', () => {
    expect(footprintCenterCm(100, 200, 301, 121)).toEqual([250.5, 260.5]);
  });
});
