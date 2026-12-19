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
