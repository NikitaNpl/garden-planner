import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import { Vector3, OrthographicCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { GARDEN_SIZE_CM, GRID_CM } from '../domain/coordinates';
import { cmToMeters, footprintCenterInWorld } from './coordinates';

export type CameraCommand = {
  action: 'left' | 'right' | 'reset';
  sequence: number;
};
const gardenSize = cmToMeters(GARDEN_SIZE_CM);
const gardenCenter = gardenSize / 2;
const target = new Vector3(gardenCenter, 0, gardenCenter);
const up = new Vector3(0, 1, 0);
const minZoom = 8;
const maxZoom = 180;

function fitZoom(width: number, height: number) {
  return Math.min(maxZoom, Math.max(minZoom, Math.min(width, height) / 17));
}
const initial = new Vector3(15, 10, 15);
const polar = Math.acos(1 / Math.sqrt(3));
function CameraRig({ command }: { command: CameraCommand }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  const pending = useRef(0);
  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.zoom = fitZoom(width, height);
    camera.updateProjectionMatrix();
  }, [camera, width, height]);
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
        camera.zoom = fitZoom(width, height);
        camera.updateProjectionMatrix();
      }
      c.update();
    } else
      pending.current += command.action === 'left' ? -Math.PI / 2 : Math.PI / 2;
  }, [command, camera, get]);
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
function Plateau() {
  return (
    <group>
      <mesh position={[gardenCenter, -0.375, gardenCenter]}>
        <boxGeometry args={[gardenSize, 0.65, gardenSize]} />
        <meshStandardMaterial color="#987450" />
      </mesh>
      <mesh position={[gardenCenter, -0.025, gardenCenter]}>
        <boxGeometry args={[gardenSize, 0.05, gardenSize]} />
        <meshStandardMaterial color="#a2bf80" />
      </mesh>
      <gridHelper
        args={[gardenSize, GARDEN_SIZE_CM / GRID_CM, '#72935d', '#8eaa73']}
        position={[gardenCenter, 0.008, gardenCenter]}
      />
      <Bed xCm={50} yCm={450} />
      <Bed xCm={50} yCm={650} />
      <Bed xCm={550} yCm={650} />
      <group position={footprintCenterInWorld(550, 50, 300, 600)}>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[3, 1.6, 6]} />
          <meshStandardMaterial
            color="#b4d7c8"
            transparent
            opacity={0.55}
            depthWrite={false}
          />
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
    </group>
  );
}
export function GardenScene({ command }: { command: CameraCommand }) {
  return (
    <Canvas
      orthographic
      camera={{ position: initial, zoom: 35, near: 0.1, far: 200 }}
      dpr={[1, 1.5]}
      fallback={<p>WebGL недоступен.</p>}
    >
      <color attach="background" args={['#e8eee1']} />
      <ambientLight intensity={1.3} />
      <directionalLight position={[4, 12, 7]} intensity={2} />
      <Plateau />
      <CameraRig command={command} />
    </Canvas>
  );
}
