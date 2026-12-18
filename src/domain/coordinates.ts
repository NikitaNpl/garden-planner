export const GARDEN_SIZE_CM = 1000;
export const GRID_CM = 50;
export function cmToMeters(cm: number): number {
  return cm / 100;
}
export function footprintCenter(
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
): [number, number, number] {
  return [cmToMeters(xCm + widthCm / 2), 0, cmToMeters(yCm + depthCm / 2)];
}
