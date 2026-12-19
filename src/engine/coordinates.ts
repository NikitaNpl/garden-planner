import type { GardenPoint } from '../domain/space';
import { footprintCenterCm } from '../domain/coordinates';

export function cmToMeters(cm: number): number {
  return cm / 100;
}

export function footprintCenterInWorld(
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
): [number, number, number] {
  const [centerXCm, centerYCm] = footprintCenterCm(xCm, yCm, widthCm, depthCm);
  return [cmToMeters(centerXCm), 0, cmToMeters(centerYCm)];
}

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}
export function gardenToWorld(p: GardenPoint): WorldPoint {
  if (![p.xCm, p.yCm].every(Number.isSafeInteger))
    throw new RangeError('Expected integer centimeters');
  return { x: cmToMeters(p.xCm), y: 0, z: cmToMeters(p.yCm) };
}
function floorCm(meters: number) {
  const cm = meters * 100,
    nearest = Math.round(cm);
  return Math.abs(cm - nearest) <= Number.EPSILON * Math.abs(cm) * 2
    ? nearest
    : Math.floor(cm);
}
export function worldToGarden(p: WorldPoint): GardenPoint {
  const xCm = floorCm(p.x),
    yCm = floorCm(p.z);
  if (!Number.isFinite(p.y) || ![xCm, yCm].every(Number.isSafeInteger))
    throw new RangeError('Invalid world point');
  return { xCm, yCm };
}
