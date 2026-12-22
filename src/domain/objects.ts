import type { GardenPoint, GardenSpace } from './space';

export type ObjectCategory = 'bed' | 'greenhouse' | 'house' | 'tree' | 'path';
export type ObjectRotation = 0 | 90 | 180 | 270;
export interface Dimensions {
  widthCm: number;
  heightCm: number;
}
export interface ObjectDefinition extends Dimensions {
  category: ObjectCategory;
  name: string;
  resizable: boolean;
}
export const registry = {
  bed: { category: 'bed', name: 'Грядка', widthCm: 120, heightCm: 300, resizable: true },
  greenhouse: {
    category: 'greenhouse',
    name: 'Теплица',
    widthCm: 300,
    heightCm: 600,
    resizable: false,
  },
  house: {
    category: 'house',
    name: 'Садовый домик',
    widthCm: 300,
    heightCm: 300,
    resizable: false,
  },
  tree: { category: 'tree', name: 'Дерево', widthCm: 100, heightCm: 100, resizable: false },
  path: { category: 'path', name: 'Дорожка', widthCm: 50, heightCm: 100, resizable: false },
} as const satisfies Record<string, ObjectDefinition>;
export type DefinitionId = keyof typeof registry;
export interface ObjectPose extends Dimensions, GardenPoint {
  definitionId: DefinitionId;
  rotation: ObjectRotation;
}
export interface SceneObject extends ObjectPose {
  id: string;
}

export function initialPose(definitionId: DefinitionId): ObjectPose {
  const { widthCm, heightCm } = registry[definitionId];

  return { definitionId, widthCm, heightCm, xCm: 0, yCm: 0, rotation: 0 };
}

export function footprint(pose: ObjectPose) {
  const sideways = pose.rotation === 90 || pose.rotation === 270;

  return {
    xCm: pose.xCm,
    yCm: pose.yCm,
    widthCm: sideways ? pose.heightCm : pose.widthCm,
    heightCm: sideways ? pose.widthCm : pose.heightCm,
  };
}

type Bounds = ReturnType<typeof footprint>;

export function intersects(a: Bounds, b: Bounds) {
  return (
    a.xCm < b.xCm + b.widthCm &&
    b.xCm < a.xCm + a.widthCm &&
    a.yCm < b.yCm + b.heightCm &&
    b.yCm < a.yCm + a.heightCm
  );
}

export function rotatePose<T extends ObjectPose>(pose: T, delta: 90 | -90): T {
  const before = footprint(pose);
  const rotated = { ...pose, rotation: ((pose.rotation + delta + 360) % 360) as ObjectRotation };
  const after = footprint(rotated);

  return {
    ...rotated,
    xCm: pose.xCm + Math.floor(before.widthCm / 2) - Math.floor(after.widthCm / 2),
    yCm: pose.yCm + Math.floor(before.heightCm / 2) - Math.floor(after.heightCm / 2),
  };
}

export type Failure =
  | 'UNKNOWN_DEFINITION'
  | 'INVALID_DIMENSIONS'
  | 'INVALID_COORDINATES'
  | 'INVALID_ROTATION'
  | 'OUT_OF_BOUNDS'
  | 'COLLISION'
  | 'DUPLICATE_ID'
  | 'INVALID_ID'
  | 'OBJECT_NOT_FOUND'
  | 'RESIZE_FORBIDDEN';

export function placementError(
  space: GardenSpace,
  pose: ObjectPose,
  excludeId?: string,
): Failure | null {
  if (!Object.hasOwn(registry, pose.definitionId)) return 'UNKNOWN_DEFINITION';
  const def = registry[pose.definitionId];
  if (![pose.widthCm, pose.heightCm].every((n) => Number.isSafeInteger(n) && n > 0))
    return 'INVALID_DIMENSIONS';
  if (!def.resizable && (pose.widthCm !== def.widthCm || pose.heightCm !== def.heightCm))
    return 'RESIZE_FORBIDDEN';
  if (![0, 90, 180, 270].includes(pose.rotation)) return 'INVALID_ROTATION';
  if (![pose.xCm, pose.yCm].every(Number.isSafeInteger)) return 'INVALID_COORDINATES';
  const f = footprint(pose);
  if (
    f.xCm < 0 ||
    f.yCm < 0 ||
    f.xCm > space.widthCm - f.widthCm ||
    f.yCm > space.heightCm - f.heightCm
  )
    return 'OUT_OF_BOUNDS';

  return space.objects.some((o) => o.id !== excludeId && intersects(f, footprint(o)))
    ? 'COLLISION'
    : null;
}

export type Command =
  | { type: 'ADD_OBJECT'; object: SceneObject }
  | ({ type: 'MOVE_OBJECT'; id: string } & GardenPoint)
  | { type: 'ROTATE_OBJECT'; id: string; delta: 90 | -90 }
  | ({ type: 'RESIZE_OBJECT'; id: string } & Dimensions)
  | { type: 'REMOVE_OBJECT'; id: string };

type Result = { ok: true; space: GardenSpace } | { ok: false; reason: Failure; space: GardenSpace };

export function execute(space: GardenSpace, command: Command): Result {
  const reject = (reason: Failure): Result => ({ ok: false, reason, space });
  const save = (objects: readonly SceneObject[]): Result => ({
    ok: true,
    space: { ...space, objects },
  });

  if (command.type === 'ADD_OBJECT') {
    const obj = command.object;
    if (typeof obj.id !== 'string' || !obj.id.trim()) return reject('INVALID_ID');
    if (space.objects.some((o) => o.id === obj.id)) return reject('DUPLICATE_ID');
    const error = placementError(space, obj);

    return error ? reject(error) : save([...space.objects, { ...obj }]);
  }

  const obj = space.objects.find((o) => o.id === command.id);
  if (!obj) return reject('OBJECT_NOT_FOUND');
  let next: SceneObject;

  switch (command.type) {
    case 'REMOVE_OBJECT':
      return save(space.objects.filter((o) => o !== obj));
    case 'MOVE_OBJECT':
      next = { ...obj, xCm: command.xCm, yCm: command.yCm };
      break;
    case 'ROTATE_OBJECT':
      if (command.delta !== 90 && command.delta !== -90) return reject('INVALID_ROTATION');
      next = rotatePose(obj, command.delta);
      break;
    case 'RESIZE_OBJECT':
      if (!registry[obj.definitionId].resizable) return reject('RESIZE_FORBIDDEN');
      next = { ...obj, widthCm: command.widthCm, heightCm: command.heightCm };
      break;
  }

  const error = placementError(space, next, obj.id);

  return error ? reject(error) : save(space.objects.map((o) => (o === obj ? next : o)));
}

export function demoLayout(space: GardenSpace) {
  if (space.widthCm < 1000 || space.heightCm < 1000) return space;
  const seeds: [DefinitionId, string, number, number, ObjectRotation][] = [
    ['bed', 'bed-1', 50, 450, 90],
    ['bed', 'bed-2', 50, 650, 90],
    ['bed', 'bed-3', 550, 650, 90],
    ['greenhouse', 'greenhouse-1', 550, 50, 0],
    ['house', 'house-1', 50, 50, 0],
  ];

  for (const [kind, id, xCm, yCm, rotation] of seeds) {
    const result = execute(space, {
      type: 'ADD_OBJECT',
      object: { ...initialPose(kind), id, xCm, yCm, rotation },
    });
    if (!result.ok) throw new Error(result.reason);
    space = result.space;
  }

  return space;
}
