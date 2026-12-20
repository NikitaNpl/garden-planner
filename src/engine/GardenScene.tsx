import { Canvas } from '@react-three/fiber';
import { CameraRig, type CameraBinding } from './CameraRig';
import type { GardenSpace, GridCell } from '../domain/space';
import { GardenGrid, CellMarker } from './GardenGrid';
import { CellInteraction, type CellInput } from './CellInteraction';
import { cmToMeters, footprintCenterInWorld } from './coordinates';

function Bed({ xCm, yCm }: { xCm: number; yCm: number }) {
  return (
    <group position={footprintCenterInWorld(xCm, yCm, 300, 120)}>
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[3, 0.3, 1.2]} />
        <meshStandardMaterial color="#a67b50" />
      </mesh>
      <mesh position={[0, 0.31, 0]}>
        <boxGeometry args={[2.8, 0.04, 1]} />
        <meshStandardMaterial color="#705039" />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[-1 + (i % 3), 0.48, i < 3 ? -0.25 : 0.25]}>
          <icosahedronGeometry args={[0.22, 0]} />
          <meshStandardMaterial color="#568c46" />
        </mesh>
      ))}
    </group>
  );
}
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
      {w >= 10 && h >= 10 && (
        <>
          <Bed xCm={50} yCm={450} />
          <Bed xCm={50} yCm={650} />
          <Bed xCm={550} yCm={650} />
          <group position={footprintCenterInWorld(550, 50, 300, 600)}>
            <mesh position={[0, 0.8, 0]}>
              <boxGeometry args={[3, 1.6, 6]} />
              <meshStandardMaterial color="#b4d7c8" transparent opacity={0.55} depthWrite={false} />
            </mesh>
            <mesh position={[0, 1.6, 0]}>
              <boxGeometry args={[3.1, 0.12, 6.1]} />
              <meshStandardMaterial color="#719a86" />
            </mesh>
            {[-1.45, 1.45].flatMap((x) =>
              [-2.95, 2.95].map((z) => (
                <mesh key={`${x}-${z}`} position={[x, 0.8, z]}>
                  <boxGeometry args={[0.1, 1.6, 0.1]} />
                  <meshStandardMaterial color="#527e69" />
                </mesh>
              )),
            )}
          </group>
          <group position={[2, 0, 2]}>
            <mesh position={[0, 0.7, 0]}>
              <boxGeometry args={[2, 1.4, 2]} />
              <meshStandardMaterial color="#e5c7a0" />
            </mesh>
            <mesh position={[0, 1.65, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[1.65, 1, 4]} />
              <meshStandardMaterial color="#b96e54" />
            </mesh>
          </group>
        </>
      )}
    </group>
  );
}
export function GardenScene({
  controller,
  mode,
  space,
  onHover,
  onSelect,
  hovered,
  selected,
  onAzimuth,
}: CellInput &
  CameraBinding & {
    hovered: GridCell | null;
    selected: GridCell | null;
  }) {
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
      <CameraRig
        controller={controller}
        width={cmToMeters(space.widthCm)}
        depth={cmToMeters(space.heightCm)}
        onAzimuth={onAzimuth}
      />
      <CellInteraction mode={mode} space={space} onHover={onHover} onSelect={onSelect} />
    </Canvas>
  );
}
