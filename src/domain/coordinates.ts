export function footprintCenterCm(
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
): [number, number] {
  return [xCm + widthCm / 2, yCm + depthCm / 2];
}
