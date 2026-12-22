import { useMemo } from 'react';

import { cellOrigin, type GardenSpace, type GridCell } from '@/domain/space';

import { cmToMeters, gardenToWorld } from './coordinates';

export function GardenGrid({ space }: { space: GardenSpace }) {
  const vertices = useMemo(() => {
    const values: number[] = [];
    const width = cmToMeters(space.widthCm),
      height = cmToMeters(space.heightCm);

    for (let col = 0; col <= space.columns; col++) {
      const x = cmToMeters(col * space.gridSizeCm);
      values.push(x, 0, 0, x, 0, height);
    }

    for (let row = 0; row <= space.rows; row++) {
      const z = cmToMeters(row * space.gridSizeCm);
      values.push(0, 0, z, width, 0, z);
    }

    return new Float32Array(values);
  }, [space]);

  return (
    <lineSegments position-y={0.008}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#8eaa73" />
    </lineSegments>
  );
}

export function CellMarker({
  space,
  cell,
  selected = false,
}: {
  space: GardenSpace;
  cell: GridCell;
  selected?: boolean;
}) {
  const { x, z } = gardenToWorld(cellOrigin(space, cell)),
    size = cmToMeters(space.gridSizeCm);

  return (
    <mesh
      position={[x + size / 2, selected ? 0.014 : 0.018, z + size / 2]}
      rotation-x={-Math.PI / 2}
    >
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        transparent
        opacity={0.62}
        color={selected ? '#c87626' : '#ffee94'}
        depthWrite={false}
      />
    </mesh>
  );
}
