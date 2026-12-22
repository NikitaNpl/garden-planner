import { expect, it } from 'vitest';

import { cellCenter, cellOrigin, createSpace, pointToCell, snapToGrid } from './space';

const space = createSpace(300, 150, 25);

it('indexes a rectangular grid from its corner', () => {
  expect([space.columns, space.rows]).toEqual([12, 6]);

  for (const [xCm, yCm, column, row] of [
    [0, 0, 0, 0],
    [24, 25, 0, 1],
    [299, 149, 11, 5],
  ]) {
    const cell = { column, row };
    expect(pointToCell(space, { xCm, yCm })).toEqual(cell);
    expect(snapToGrid(space, { xCm, yCm })).toEqual(cellOrigin(space, cell));
  }

  expect(cellCenter(space, { column: 1, row: 2 })).toEqual({
    xCm: 37,
    yCm: 62,
  });

  expect(cellCenter(createSpace(100, 50, 50), { column: 1, row: 0 })).toEqual({
    xCm: 75,
    yCm: 25,
  });
});

it.each([
  [-1, 0],
  [0, -1],
  [300, 0],
  [0, 150],
  [0.2, 0],
  [NaN, 0],
])('rejects point %s,%s', (xCm, yCm) => {
  expect(pointToCell(space, { xCm, yCm })).toBeNull();
  expect(snapToGrid(space, { xCm, yCm })).toBeNull();
});

it.each([
  [0, 100, 10],
  [100, -10, 10],
  [100, 100, 0],
  [101, 100, 10],
  [100, 100, 2.5],
  [Infinity, 10, 5],
])('rejects invalid space %s,%s,%s', (w, h, g) =>
  expect(() => createSpace(w, h, g)).toThrow(RangeError),
);

it('rejects an invalid cell', () =>
  expect(() => cellOrigin(space, { column: 12, row: 0 })).toThrow(RangeError));
