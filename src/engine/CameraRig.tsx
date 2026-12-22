import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { OrthographicCamera } from 'three';
import type { OrbitControls as Orbit } from 'three-stdlib';

import { CameraController } from './CameraController';
import { cameraConfig as cfg, normalizeAzimuth, radians } from './cameraMath';

export type CameraBinding = {
  controller: RefObject<CameraController | null>;
  onAzimuth: (value: number) => void;
};

export function CameraRig({
  controller,
  onAzimuth,
  width,
  depth,
}: CameraBinding & { width: number; depth: number }) {
  const controls = useRef<Orbit>(null);
  const { camera, gl, get, size } = useThree();

  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera) || !controls.current) return;
    const rig = new CameraController(camera, controls.current, width, depth, () => get().size);
    controller.current = rig;
    rig.reset();
    if (import.meta.env.DEV)
      Object.defineProperty(gl.domElement, 'readGardenCamera', {
        configurable: true,
        value: () => ({ ...rig.getState(), position: camera.position.toArray() }),
      });

    return () => {
      controller.current = null;
      Reflect.deleteProperty(gl.domElement, 'readGardenCamera');
    };
  }, [controller, width, depth, camera, get, gl]);

  useLayoutEffect(() => {
    controller.current?.resize();
  }, [controller, size.width, size.height]);

  useFrame((_, dt) => controller.current?.update(dt), -0.5);

  return (
    <OrbitControls
      ref={controls}
      domElement={gl.domElement}
      dampingFactor={cfg.damping}
      minPolarAngle={radians(90 - cfg.maxElevation)}
      maxPolarAngle={radians(90 - cfg.minElevation)}
      panSpeed={cfg.panSpeed}
      zoomSpeed={cfg.zoomSpeed}
      rotateSpeed={cfg.rotateSpeed}
      screenSpacePanning
      mouseButtons={cfg.mouseButtons}
      touches={cfg.touches}
      onStart={() => controller.current?.cancelTurn()}
      onChange={() => {
        const rig = controller.current;
        if (rig) onAzimuth(normalizeAzimuth(Math.round(rig.getState().azimuthDeg * 10) / 10));
      }}
    />
  );
}
