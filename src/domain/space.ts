import type { SceneObject } from './objects';

export interface GardenPoint {
  xCm: number;
  yCm: number;
}

export interface GridCell {
  column: number;
  row: number;
}

export interface GardenSpace {
  readonly objects: readonly SceneObject[];
  readonly widthCm: number;
  readonly heightCm: number;
  readonly gridSizeCm: number;
  readonly columns: number;
  readonly rows: number;
}

export function createSpace(widthCm: number, heightCm: number, gridSizeCm: number): GardenSpace {
  if (
    ![widthCm, heightCm, gridSizeCm].every((n) => Number.isSafeInteger(n) && n > 0) ||
    widthCm % gridSizeCm ||
    heightCm % gridSizeCm
  )
    throw new RangeError('Dimensions must be positive integer centimeters and contain whole cells');
  const columns = widthCm / gridSizeCm,
    rows = heightCm / gridSizeCm;
  if (!Number.isSafeInteger(columns * rows)) throw new RangeError('Too many cells');

  return Object.freeze({ widthCm, heightCm, gridSizeCm, columns, rows, objects: [] });
}

export const defaultSpace = createSpace(1000, 1000, 50);

export function containsPoint(space: GardenSpace, point: GardenPoint) {
  return (
    Number.isSafeInteger(point.xCm) &&
    Number.isSafeInteger(point.yCm) &&
    point.xCm >= 0 &&
    point.yCm >= 0 &&
    point.xCm < space.widthCm &&
    point.yCm < space.heightCm
  );
}

export function pointToCell(space: GardenSpace, point: GardenPoint): GridCell | null {
  return containsPoint(space, point)
    ? {
        column: Math.floor(point.xCm / space.gridSizeCm),
        row: Math.floor(point.yCm / space.gridSizeCm),
      }
    : null;
}

export function cellOrigin(space: GardenSpace, cell: GridCell): GardenPoint {
  if (
    !Number.isInteger(cell.column) ||
    !Number.isInteger(cell.row) ||
    cell.column < 0 ||
    cell.row < 0 ||
    cell.column >= space.columns ||
    cell.row >= space.rows
  )
    throw new RangeError('Cell outside space');

  return {
    xCm: cell.column * space.gridSizeCm,
    yCm: cell.row * space.gridSizeCm,
  };
}

export function cellCenter(space: GardenSpace, cell: GridCell): GardenPoint {
  const point = cellOrigin(space, cell),
    half = Math.floor(space.gridSizeCm / 2);

  return { xCm: point.xCm + half, yCm: point.yCm + half };
}

export function snapToGrid(space: GardenSpace, point: GardenPoint) {
  const cell = pointToCell(space, point);

  return cell && cellOrigin(space, cell);
}
