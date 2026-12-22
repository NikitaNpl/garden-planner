import { expect, it } from 'vitest';

import {
  type Command,
  execute,
  footprint,
  initialPose,
  type ObjectPose,
  placementError,
  rotatePose,
} from './objects';
import { createSpace } from './space';

const empty = createSpace(1000, 1000, 50);
const bed = { ...initialPose('bed'), id: 'bed', xCm: 300, yCm: 300, widthCm: 121, heightCm: 302 };
const add: Command = { type: 'ADD_OBJECT', object: bed };
const space = execute(empty, add).space;

it('rotates odd and off-grid dimensions around a reversible integer pivot', () => {
  let obj = bed;

  for (const angle of [0, 90, 180, 270] as const) {
    expect(obj.rotation).toBe(angle);
    const sideways = angle === 90 || angle === 270;

    expect(footprint(obj)).toEqual(
      sideways
        ? { xCm: 209, yCm: 391, widthCm: 302, heightCm: 121 }
        : { xCm: 300, yCm: 300, widthCm: 121, heightCm: 302 },
    );

    obj = rotatePose(obj, 90);
  }

  expect(obj).toEqual(bed);
});

it('allows touching bounds and rejects one centimeter of overlap', () => {
  const path = initialPose('path');
  expect(placementError(space, { ...path, xCm: 950, yCm: 900 })).toBeNull();
  expect(placementError(space, { ...path, xCm: 951, yCm: 900 })).toBe('OUT_OF_BOUNDS');
  expect(placementError(space, { ...path, xCm: 421, yCm: 300 })).toBeNull();
  expect(placementError(space, { ...path, xCm: 420, yCm: 300 })).toBe('COLLISION');
});

it.each([
  [add, 'DUPLICATE_ID'],
  [{ type: 'ADD_OBJECT', object: { ...bed, id: '' } }, 'INVALID_ID'],
  [
    { type: 'ADD_OBJECT', object: { ...bed, id: 'x', definitionId: 'missing' } },
    'UNKNOWN_DEFINITION',
  ],
  [{ type: 'MOVE_OBJECT', id: 'bed', xCm: 0.1, yCm: 0 }, 'INVALID_COORDINATES'],
  [{ type: 'MOVE_OBJECT', id: 'bed', xCm: -1, yCm: 0 }, 'OUT_OF_BOUNDS'],
  [{ type: 'ROTATE_OBJECT', id: 'bed', delta: 45 }, 'INVALID_ROTATION'],
  [{ type: 'RESIZE_OBJECT', id: 'bed', widthCm: 0, heightCm: 1 }, 'INVALID_DIMENSIONS'],
  [{ type: 'REMOVE_OBJECT', id: 'missing' }, 'OBJECT_NOT_FOUND'],
] as const)('rejects %o atomically', (cmd, reason) => {
  const result = execute(space, cmd as Command);
  expect(result).toMatchObject({ ok: false, reason });
  expect(result.space).toBe(space);
  expect(space.objects).toEqual([bed]);
});

it('all edit commands exclude the edited object and preserve earlier snapshots', () => {
  let current = space;

  for (const cmd of [
    { type: 'MOVE_OBJECT', id: 'bed', xCm: 310, yCm: 300 },
    { type: 'ROTATE_OBJECT', id: 'bed', delta: -90 },
    { type: 'RESIZE_OBJECT', id: 'bed', widthCm: 137, heightCm: 202 },
    { type: 'REMOVE_OBJECT', id: 'bed' },
  ] as const) {
    const result = execute(current, cmd);
    expect(result.ok).toBe(true);
    current = result.space;
  }

  expect(current.objects).toHaveLength(0);
  expect(space.objects).toEqual([bed]);
});

it('rejects fixed-size resize and invalid persisted rotations', () => {
  const tree = execute(space, {
    type: 'ADD_OBJECT',
    object: { ...initialPose('tree'), id: 'tree' },
  }).space;

  expect(
    execute(tree, { type: 'RESIZE_OBJECT', id: 'tree', widthCm: 120, heightCm: 120 }),
  ).toMatchObject({ ok: false, reason: 'RESIZE_FORBIDDEN' });

  expect(placementError(empty, { ...bed, rotation: 45 } as unknown as ObjectPose)).toBe(
    'INVALID_ROTATION',
  );
});

it('retains the original bed for obstructed moves, rotations and resizes', () => {
  const obstacle = { ...initialPose('path'), id: 'path', xCm: 450, yCm: 400 };
  const layout = execute(space, { type: 'ADD_OBJECT', object: obstacle }).space;

  for (const cmd of [
    { type: 'MOVE_OBJECT', id: 'bed', xCm: 350, yCm: 300 },
    { type: 'ROTATE_OBJECT', id: 'bed', delta: 90 },
    { type: 'RESIZE_OBJECT', id: 'bed', widthCm: 151, heightCm: 302 },
  ] as const) {
    const result = execute(layout, cmd);
    expect(result).toMatchObject({ ok: false, reason: 'COLLISION' });
    expect(result.space).toBe(layout);
    expect(layout.objects).toEqual([bed, obstacle]);
  }
});
