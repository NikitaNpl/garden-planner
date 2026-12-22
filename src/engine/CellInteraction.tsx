import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Group, type Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three';

import { type GardenPoint, type GardenSpace, type GridCell, pointToCell } from '@/domain/space';
import type { ObjectEditor } from '@/useObjectEditor';

import { type WorldPoint, worldToGarden } from './coordinates';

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
  objects: RefObject<Group | null>;
  editor: ObjectEditor;
}
const surface = new Plane(new Vector3(0, 1, 0), 0);

export function CellInteraction(props: CellInput) {
  const { camera, gl } = useThree();
  // Stable DOM listeners keep ownership of a gesture across hover and draft renders.
  const live = useRef(props);

  useLayoutEffect(() => {
    live.current = props;
  });

  const pointer = useRef<{ x: number; y: number } | null>(null);
  const previous = useRef<Hit | null>(null);
  const pick = useMemo(() => {
    const ray = new Raycaster(),
      ndc = new Vector2(),
      intersection = new Vector3();

    return (x: number, y: number, withObject = false) => {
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
        cell = pointToCell(live.current.space, point);
      const hit = cell
        ? { point, cell, world: { x: intersection.x, y: 0, z: intersection.z } }
        : null;
      let objectId: string | null = null;
      const root = live.current.objects.current;

      if (withObject && root) {
        root.updateWorldMatrix(true, true);
        let mesh: Object3D | null = ray.intersectObjects(root.children, true)[0]?.object ?? null;
        while (mesh && mesh !== root && !mesh.userData.objectId) mesh = mesh.parent;
        objectId = mesh?.userData.objectId ?? null;
      }

      return { point, hit, objectId };
    };
  }, [camera, gl]);
  const drag = useRef<{ id: number; offset: GardenPoint } | null>(null);

  useFrame(() => {
    const p = pointer.current;
    const result = p ? pick(p.x, p.y) : null;
    const hit = result?.hit ?? null;
    const draft = live.current.editor.draft;
    if (
      result &&
      !drag.current &&
      draft &&
      (draft.point?.xCm !== result.point.xCm || draft.point.yCm !== result.point.yCm)
    )
      live.current.editor.point(result.point);
    if (hit?.world.x === previous.current?.world.x && hit?.world.z === previous.current?.world.z)
      return;
    previous.current = hit;
    live.current.onHover(hit);
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const active = new Set<number>();
    let ownsDragSequence = false;
    let tap: { id: number; x: number; y: number } | null = null;

    function down(e: PointerEvent) {
      if (e.target !== canvas && !active.size) return;
      active.add(e.pointerId);
      if (e.pointerType === 'touch') pointer.current = null;
      if (e.target === canvas) canvas.setPointerCapture(e.pointerId);
      const { mode, editor } = live.current;

      tap =
        mode === 'edit' && active.size === 1 && e.button === 0 && e.isPrimary
          ? { id: e.pointerId, x: e.clientX, y: e.clientY }
          : null;

      if (ownsDragSequence) {
        editor.cancel();
        drag.current = null;
        e.stopImmediatePropagation();

        return;
      }

      if (tap && editor.draft?.kind === 'move') {
        const result = pick(e.clientX, e.clientY, true);

        if (result && result.objectId === editor.selected?.id && editor.selected) {
          ownsDragSequence = true;
          tap = null;
          pointer.current = null;

          drag.current = {
            id: e.pointerId,
            offset: {
              xCm: editor.selected.xCm - result.point.xCm,
              yCm: editor.selected.yCm - result.point.yCm,
            },
          };

          e.stopImmediatePropagation();
        }
      }
    }

    function dragPoint(e: PointerEvent) {
      const result = pick(e.clientX, e.clientY),
        current = drag.current;

      return result && current
        ? { xCm: result.point.xCm + current.offset.xCm, yCm: result.point.yCm + current.offset.yCm }
        : null;
    }

    function move(e: PointerEvent) {
      if (ownsDragSequence) {
        if (drag.current?.id === e.pointerId) live.current.editor.point(dragPoint(e));
        e.stopImmediatePropagation();

        return;
      }

      if (tap?.id === e.pointerId && (tap.x !== e.clientX || tap.y !== e.clientY)) tap = null;

      pointer.current =
        e.pointerType !== 'touch' && e.target === canvas ? { x: e.clientX, y: e.clientY } : null;
    }

    function up(e: PointerEvent) {
      const { editor, onSelect } = live.current;
      active.delete(e.pointerId);

      if (ownsDragSequence) {
        if (drag.current?.id === e.pointerId) {
          const p = dragPoint(e);
          if (p) editor.confirm(p);
          else editor.cancel();
        }

        drag.current = null;
        ownsDragSequence = active.size > 0;
        e.stopImmediatePropagation();
      } else if (tap?.id === e.pointerId && tap.x === e.clientX && tap.y === e.clientY) {
        const result = pick(e.clientX, e.clientY, !editor.draft);

        if (result && live.current.mode === 'edit') {
          if (editor.draft) {
            if (e.pointerType === 'touch') editor.point(result.point);
            else editor.confirm(result.point);
          } else {
            editor.select(result.objectId);
            if (result.hit) onSelect(result.hit.cell);
          }
        }
      }

      tap = null;
    }

    function cancelTap() {
      tap = null;

      if (drag.current) {
        live.current.editor.cancel();
        drag.current = null;
      }
    }

    function clear() {
      pointer.current = null;
    }

    function cancel(event?: Event) {
      if (ownsDragSequence && event?.type === 'pointercancel') event.stopImmediatePropagation();
      if (drag.current) live.current.editor.cancel();
      clear();
      tap = null;
      drag.current = null;
      ownsDragSequence = false;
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
      cancel();
    };
  }, [gl, pick, props.mode]);

  return null;
}
