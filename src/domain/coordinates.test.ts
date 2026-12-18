import { describe, expect, it } from 'vitest';
import { cmToMeters, footprintCenter } from './coordinates';
describe('world coordinates', () => {
  it('converts centimeters to meters', () => expect(cmToMeters(120)).toBe(1.2));
  it('maps footprint center onto XZ', () =>
    expect(footprintCenter(100, 200, 300, 120)).toEqual([2.5, 0, 2.6]));
});
