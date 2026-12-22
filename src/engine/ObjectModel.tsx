import { footprint, type ObjectPose } from '@/domain/objects';

import { footprintCenterInWorld } from './coordinates';

export function ObjectModel({
  pose,
  id,
  selected,
  preview,
}: {
  pose: ObjectPose;
  id?: string;
  selected?: boolean;
  preview?: 'valid' | 'invalid';
}) {
  const size = footprint(pose);
  const position = footprintCenterInWorld(pose.xCm, pose.yCm, size.widthCm, size.heightCm);
  const material = (color: string) => (
    <meshStandardMaterial
      color={preview ? (preview === 'valid' ? '#30c98a' : '#ef4949') : color}
      emissive={selected ? '#68440a' : '#000000'}
      depthTest={!preview}
      transparent={!!preview}
      opacity={preview ? 0.65 : 1}
      depthWrite={!preview}
    />
  );

  return (
    <group
      userData={{ objectId: id }}
      position={position}
      rotation={[0, (-pose.rotation * Math.PI) / 180, 0]}
      scale={[pose.widthCm / 100, 1, pose.heightCm / 100]}
    >
      {pose.definitionId === 'bed' && (
        <>
          <mesh position-y={0.15}>
            <boxGeometry args={[1, 0.3, 1]} />
            {material('#a67b50')}
          </mesh>
          <mesh position-y={0.31}>
            <boxGeometry args={[0.9, 0.04, 0.92]} />
            {material('#705039')}
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh
              key={i}
              position={[i % 2 === 0 ? -0.22 : 0.22, 0.45, (Math.floor(i / 2) - 1) * 0.3]}
              scale={[0.14, 0.18, 0.07]}
            >
              <icosahedronGeometry args={[1, 0]} />
              {material('#568c46')}
            </mesh>
          ))}
        </>
      )}
      {pose.definitionId === 'greenhouse' && (
        <>
          <mesh position-y={0.8}>
            <boxGeometry args={[1, 1.6, 1]} />
            {preview ? (
              material('white')
            ) : (
              <meshStandardMaterial color="#b4d7c8" transparent opacity={0.55} depthWrite={false} />
            )}
          </mesh>
          <mesh position-y={1.6}>
            <boxGeometry args={[1, 0.12, 1]} />
            {material('#719a86')}
          </mesh>
          {[-0.48, 0.48].flatMap((x) =>
            [-0.48, 0.48].map((z) => (
              <mesh key={x + ',' + z} position={[x, 0.8, z]}>
                <boxGeometry args={[0.03, 1.6, 0.02]} />
                {material('#527e69')}
              </mesh>
            )),
          )}
        </>
      )}
      {pose.definitionId === 'house' && (
        <>
          <mesh position-y={0.7}>
            <boxGeometry args={[0.94, 1.4, 0.94]} />
            {material('#e5c7a0')}
          </mesh>
          <mesh position-y={1.65} rotation-y={Math.PI / 4}>
            <coneGeometry args={[0.7, 1, 4]} />
            {material('#b96e54')}
          </mesh>
        </>
      )}
      {pose.definitionId === 'tree' && (
        <>
          <mesh position-y={0.5}>
            <cylinderGeometry args={[0.12, 0.16, 1, 8]} />
            {material('#785339')}
          </mesh>
          <mesh position-y={1.4} scale-y={1.5}>
            <icosahedronGeometry args={[0.5, 1]} />
            {material('#50834a')}
          </mesh>
        </>
      )}
      {pose.definitionId === 'path' && (
        <mesh position-y={0.04}>
          <boxGeometry args={[1, 0.08, 1]} />
          {material('#afa595')}
        </mesh>
      )}
      {(selected || preview) && (
        <mesh position-y={0.025}>
          <boxGeometry args={[1.01, 0.035, 1.01]} />
          <meshBasicMaterial
            color={preview ? (preview === 'valid' ? '#18844c' : '#d11e24') : '#ffb523'}
            wireframe
          />
        </mesh>
      )}
    </group>
  );
}
