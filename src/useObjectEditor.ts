import { useReducer, useState } from 'react';

import {
  type Command,
  type DefinitionId,
  demoLayout,
  execute,
  type Failure,
  initialPose,
  type ObjectPose,
  placementError,
  registry,
  rotatePose,
} from '@/domain/objects';
import { defaultSpace, type GardenPoint, type GardenSpace } from '@/domain/space';

type History = {
  space: GardenSpace;
  past: GardenSpace[];
  future: GardenSpace[];
  error: Failure | null;
  selected: string | null;
};

type Action = { cmd: Command } | { select: string | null } | 'undo' | 'redo';

function reduce(state: History, action: Action): History {
  if (action === 'undo' || action === 'redo') {
    const undo = action === 'undo',
      source = undo ? state.past : state.future,
      space = source.at(-1);
    if (!space) return state;

    return {
      space,
      past: undo ? source.slice(0, -1) : [...state.past, state.space],
      future: undo ? [...state.future, state.space] : source.slice(0, -1),
      selected: null,
      error: null,
    };
  }

  if ('select' in action) return { ...state, selected: action.select, error: null };
  const result = execute(state.space, action.cmd);
  if (!result.ok) return { ...state, error: result.reason };
  const selected =
    action.cmd.type === 'REMOVE_OBJECT'
      ? null
      : action.cmd.type === 'ADD_OBJECT'
        ? action.cmd.object.id
        : action.cmd.id;

  return {
    space: result.space,
    past: [...state.past, state.space],
    future: [],
    error: null,
    selected,
  };
}

type Draft = { kind: 'add' | 'move'; pose: ObjectPose; id?: string; point: GardenPoint | null };

export function useObjectEditor() {
  const [history, dispatch] = useReducer(reduce, undefined, () => ({
    space: demoLayout(defaultSpace),
    past: [],
    future: [],
    selected: null,
    error: null,
  }));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState(50);
  const selected = history.space.objects.find((o) => o.id === history.selected);
  const snap = (p: GardenPoint) => ({
    xCm: Math.floor(p.xCm / step) * step,
    yCm: Math.floor(p.yCm / step) * step,
  });
  const preview = draft?.point ? { ...draft.pose, ...snap(draft.point) } : null;
  const error = preview ? placementError(history.space, preview, draft?.id) : null;

  function point(p: GardenPoint | null) {
    setDraft((d) =>
      d && (p?.xCm !== d.point?.xCm || p?.yCm !== d.point?.yCm) ? { ...d, point: p } : d,
    );
  }

  function confirm(p: GardenPoint | null = draft?.point ?? null) {
    if (!draft || !p) return;
    const pos = snap(p),
      pose = { ...draft.pose, ...pos };
    point(p);
    if (placementError(history.space, pose, draft.id)) return;

    dispatch({
      cmd:
        draft.kind === 'add'
          ? { type: 'ADD_OBJECT', object: { ...pose, id: crypto.randomUUID() } }
          : { type: 'MOVE_OBJECT', id: draft.id!, ...pos },
    });

    setDraft(null);
  }

  function begin(id: DefinitionId) {
    dispatch({ select: null });
    setDraft({ kind: 'add', pose: initialPose(id), point: null });
  }

  function move() {
    if (selected) {
      dispatch({ select: selected.id });
      setDraft({ kind: 'move', pose: selected, id: selected.id, point: null });
    }
  }

  function rotate(delta: 90 | -90) {
    if (draft?.kind === 'add') {
      // In placement mode the snapped cursor denotes the minimum footprint corner.
      setDraft({ ...draft, pose: rotatePose(draft.pose, delta) });
    } else if (!draft && selected)
      dispatch({ cmd: { type: 'ROTATE_OBJECT', id: selected.id, delta } });
  }

  return {
    history,
    selected,
    draft,
    step,
    setStep,
    preview,
    error,
    begin,
    move,
    rotate,
    point,
    confirm,
    select: (id: string | null) => dispatch({ select: id }),
    cancel: () => setDraft(null),
    resize: (widthCm: number, heightCm: number) =>
      selected && dispatch({ cmd: { type: 'RESIZE_OBJECT', id: selected.id, widthCm, heightCm } }),
    remove: () => selected && dispatch({ cmd: { type: 'REMOVE_OBJECT', id: selected.id } }),
    undo: () => {
      setDraft(null);
      dispatch('undo');
    },
    redo: () => {
      setDraft(null);
      dispatch('redo');
    },
    resizable: selected && registry[selected.definitionId].resizable,
  };
}

export type ObjectEditor = ReturnType<typeof useObjectEditor>;
