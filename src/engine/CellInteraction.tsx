import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { pointToCell, type GardenSpace, type GardenPoint, type GridCell } from '../domain/space';
import { worldToGarden, type WorldPoint } from './coordinates';

export interface Hit {
  cell: GridCell;
  point: GardenPoint;
  world: WorldPoint;
}
export type InteractionMode = 'view' | 'edit';
export interface CellInput {
  mode: InteractionMode;
  space: GardenSpace;
  onHover: (hit: Hit | null) => void;
  onSelect: (cell: GridCell) => void;
}
const surface = new Plane(new Vector3(0, 1, 0), 0);
export function CellInteraction({ mode, space, onHover, onSelect }: CellInput) {
  const { camera, gl } = useThree();
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const previous = useRef<Hit | null>(null);
  const pick = useMemo(() => {
    const ray = new Raycaster(),
      ndc = new Vector2(),
      intersection = new Vector3();
    return (x: number, y: number): Hit | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (
        !rect.width ||
        !rect.height ||
        x < rect.left ||
        x >= rect.right ||
        y < rect.top ||
        y >= rect.bottom
      )
        return null;
      ndc.set((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
      camera.updateMatrixWorld();
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(surface, intersection)) return null;
      const point = worldToGarden(intersection),
        cell = pointToCell(space, point);
      return cell ? { point, cell, world: { x: intersection.x, y: 0, z: intersection.z } } : null;
    };
  }, [camera, gl, space]);
  useFrame(() => {
    const p = pointer.current;
    if (!p && !previous.current) return;
    const hit = p ? pick(p.x, p.y) : null;
    if (hit?.world.x === previous.current?.world.x && hit?.world.z === previous.current?.world.z)
      return;
    previous.current = hit;
    onHover(hit);
  });
  useEffect(() => {
    const canvas = gl.domElement;
    const active = new Set<number>();
    let tap: { id: number; x: number; y: number } | null = null;
    function down(e: PointerEvent) {
      if (e.target !== canvas && !active.size) return;
      active.add(e.pointerId);
      if (e.target === canvas) canvas.setPointerCapture(e.pointerId);
      tap =
        mode === 'edit' && active.size === 1 && e.button === 0 && e.isPrimary
          ? { id: e.pointerId, x: e.clientX, y: e.clientY }
          : null;
    }
    function move(e: PointerEvent) {
      if (tap?.id === e.pointerId && (tap.x !== e.clientX || tap.y !== e.clientY)) tap = null;
      pointer.current =
        e.pointerType !== 'touch' && e.target === canvas ? { x: e.clientX, y: e.clientY } : null;
    }
    function up(e: PointerEvent) {
      if (tap?.id === e.pointerId && tap.x === e.clientX && tap.y === e.clientY) {
        const hit = pick(e.clientX, e.clientY);
        if (hit) onSelect(hit.cell);
      }
      active.delete(e.pointerId);
      tap = null;
    }
    function cancelTap() {
      tap = null;
    }
    function clear() {
      pointer.current = null;
    }
    function cancel() {
      clear();
      tap = null;
      active.clear();
    }
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', cancel, true);
    window.addEventListener('blur', cancel);
    canvas.addEventListener('pointerleave', clear);
    canvas.addEventListener('wheel', cancelTap, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', cancel, true);
      window.removeEventListener('blur', cancel);
      canvas.removeEventListener('pointerleave', clear);
      canvas.removeEventListener('wheel', cancelTap, true);
    };
  }, [gl, pick, onSelect, mode]);
  return null;
}
