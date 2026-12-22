import { Canvas } from '@react-three/fiber';
import { useRef } from 'react';
import { type Group } from 'three';

import type { GardenSpace, GridCell } from '@/domain/space';

import { type CameraBinding, CameraRig } from './CameraRig';
import { type CellInput, CellInteraction } from './CellInteraction';
import { cmToMeters } from './coordinates';
import { CellMarker, GardenGrid } from './GardenGrid';
import { ObjectModel } from './ObjectModel';

function Plateau({ space }: { space: GardenSpace }) {
  const w = cmToMeters(space.widthCm),
    h = cmToMeters(space.heightCm);

  return (
    <group>
      <mesh position={[w / 2, -0.375, h / 2]}>
        <boxGeometry args={[w, 0.65, h]} />
        <meshStandardMaterial color="#987450" />
      </mesh>
      <mesh position={[w / 2, -0.025, h / 2]}>
        <boxGeometry args={[w, 0.05, h]} />
        <meshStandardMaterial color="#a2bf80" />
      </mesh>
      <GardenGrid space={space} />
    </group>
  );
}

export function GardenScene({
  controller,
  editor,
  mode,
  space,
  onHover,
  onSelect,
  hovered,
  selected,
  onAzimuth,
}: Omit<CellInput, 'objects'> &
  CameraBinding & {
    hovered: GridCell | null;
    selected: GridCell | null;
  }) {
  const objects = useRef<Group>(null);
  const longestSide = cmToMeters(Math.max(space.widthCm, space.heightCm));

  return (
    <Canvas
      orthographic
      camera={{
        near: 0.1,
        far: Math.max(200, longestSide * 4),
      }}
      dpr={[1, 1.5]}
      fallback={<p>WebGL недоступен.</p>}
    >
      <color attach="background" args={['#e8eee1']} />
      <ambientLight intensity={1.3} />
      <directionalLight position={[4, 12, 7]} intensity={2} />
      <Plateau space={space} />
      {selected && <CellMarker space={space} cell={selected} selected />}
      {hovered && (hovered.row !== selected?.row || hovered.column !== selected?.column) && (
        <CellMarker space={space} cell={hovered} />
      )}
      <group ref={objects}>
        {space.objects.map((o) => (
          <ObjectModel key={o.id} id={o.id} pose={o} selected={o.id === editor.selected?.id} />
        ))}
      </group>
      {editor.preview && (
        <ObjectModel pose={editor.preview} preview={editor.error ? 'invalid' : 'valid'} />
      )}
      <CameraRig
        controller={controller}
        width={cmToMeters(space.widthCm)}
        depth={cmToMeters(space.heightCm)}
        onAzimuth={onAzimuth}
      />
      <CellInteraction
        objects={objects}
        editor={editor}
        mode={mode}
        space={space}
        onHover={onHover}
        onSelect={onSelect}
      />
    </Canvas>
  );
}
