import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3, OrthographicCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GardenSpace, GridCell } from '../domain/space';
import { GardenGrid, CellMarker } from './GardenGrid';
import { CellInteraction, type CellInput } from './CellInteraction';
import { cmToMeters, footprintCenterInWorld } from './coordinates';

export type CameraCommand = {
  action: 'left' | 'right' | 'reset';
  sequence: number;
};
const up = new Vector3(0, 1, 0);
const minZoom = 8;
const maxZoom = 180;

function fitZoom(width: number, height: number, span: number) {
  return Math.min(maxZoom, Math.max(minZoom, Math.min(width, height) / span));
}

const polar = Math.acos(1 / Math.sqrt(3));
function CameraRig({
  command,
  target,
  initial,
  span,
  onAzimuth,
}: {
  command: CameraCommand;
  target: Vector3;
  initial: Vector3;
  span: number;
  onAzimuth: (angle: number) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  const pending = useRef(0);
  useEffect(() => {
    if (!import.meta.env.DEV || !(camera instanceof OrthographicCamera)) return;
    const canvas = get().gl.domElement;
    // Read the live camera even after OrbitControls stops emitting change events.
    const readCamera = () => {
      const current = controls.current;
      if (!current) return null;
      return {
        position: camera.position.toArray(),
        target: current.target.toArray(),
        zoom: camera.zoom,
      };
    };
    Object.defineProperty(canvas, 'readGardenCamera', {
      value: readCamera,
      configurable: true,
    });
    return () => {
      Reflect.deleteProperty(canvas, 'readGardenCamera');
    };
  }, [camera, get]);

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.zoom = fitZoom(width, height, span);
    camera.updateProjectionMatrix();
  }, [camera, width, height, span]);
  useEffect(() => {
    const c = controls.current;
    if (!c || !command.sequence) return;
    if (command.action === 'reset') {
      pending.current = 0;
      // Drain the orbit and pan deltas before restoring the initial pose.
      const damping = c.enableDamping;
      c.enableDamping = false;
      c.update();
      c.enableDamping = damping;
      c.target.copy(target);
      camera.position.copy(initial);
      if (camera instanceof OrthographicCamera) {
        const { width, height } = get().size;
        camera.zoom = fitZoom(width, height, span);
        camera.updateProjectionMatrix();
      }
      c.update();
    } else pending.current += command.action === 'left' ? -Math.PI / 2 : Math.PI / 2;
  }, [command, camera, get, span, initial, target]);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || Math.abs(pending.current) < 0.00001) return;
    const step =
      Math.abs(pending.current) < 0.002
        ? pending.current
        : pending.current * (1 - Math.exp(-12 * dt));
    camera.position.sub(c.target).applyAxisAngle(up, step).add(c.target);
    pending.current -= step;
    c.update();
  });
  return (
    <OrbitControls
      ref={controls}
      target={target}
      onChange={() => {
        const c = controls.current;
        if (c)
          onAzimuth((Math.round(((c.getAzimuthalAngle() * 180) / Math.PI + 360) * 10) % 3600) / 10);
      }}
      enableDamping
      dampingFactor={0.12}
      minPolarAngle={polar}
      maxPolarAngle={polar}
      minZoom={minZoom}
      maxZoom={maxZoom}
      onStart={() => {
        pending.current = 0;
      }}
    />
  );
}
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
  command,
  space,
  onHover,
  onSelect,
  hovered,
  selected,
  onAzimuth,
}: CellInput & {
  onAzimuth: (angle: number) => void;
  command: CameraCommand;
  hovered: GridCell | null;
  selected: GridCell | null;
}) {
  const target = useMemo(() => new Vector3(space.widthCm / 200, 0, space.heightCm / 200), [space]);
  const longestSide = cmToMeters(Math.max(space.widthCm, space.heightCm));
  const initial = useMemo(
    () => target.clone().add(new Vector3(longestSide, longestSide, longestSide)),
    [target, longestSide],
  );
  const span = 1.7 * longestSide;
  return (
    <Canvas
      orthographic
      camera={{
        position: initial,
        zoom: 35,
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
        command={command}
        target={target}
        initial={initial}
        span={span}
        onAzimuth={onAzimuth}
      />
      <CellInteraction space={space} onHover={onHover} onSelect={onSelect} />
    </Canvas>
  );
}
