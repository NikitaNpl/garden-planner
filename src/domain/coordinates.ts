export const GARDEN_SIZE_CM = 1000;
export const GRID_CM = 50;

export function footprintCenterCm(
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
): [number, number] {
  return [xCm + widthCm / 2, yCm + depthCm / 2];
}
