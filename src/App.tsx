import { useCallback, useRef, useState } from 'react';

import { type GridCell } from '@/domain/space';
import type { CameraController } from '@/engine/CameraController';
import { cameraConfig } from '@/engine/cameraMath';
import type { Hit, InteractionMode } from '@/engine/CellInteraction';
import { GardenScene } from '@/engine/GardenScene';

import { ObjectPanel } from './ObjectPanel';
import { useObjectEditor } from './useObjectEditor';

function cellLabel(c: GridCell | null) {
  return c ? [c.column, c.row].join(', ') : '—';
}

export default function App() {
  const editor = useObjectEditor();
  const space = editor.history.space;
  const controller = useRef<CameraController>(null);
  const azimuth = useRef<HTMLOutputElement>(null);
  const setAzimuth = useCallback((value: number) => {
    if (azimuth.current && azimuth.current.value !== String(value))
      azimuth.current.value = String(value);
  }, []);
  const [mode, setMode] = useState<InteractionMode>('edit');
  const [hit, setHit] = useState<Hit | null>(null);
  const [selected, setSelected] = useState<GridCell | null>(null);

  return (
    <main>
      <header>
        <span>GARDEN PLANNER / POC-04</span>
        <h1>Мой сад</h1>
      </header>
      <section className="viewport" aria-label="Трёхмерный сад">
        <GardenScene
          controller={controller}
          mode={mode}
          space={space}
          editor={editor}
          onAzimuth={setAzimuth}
          onHover={setHit}
          onSelect={setSelected}
          hovered={hit?.cell ?? null}
          selected={selected}
        />
      </section>
      <nav aria-label="Камера">
        <button onClick={() => controller.current?.rotateBy(-cameraConfig.turn)}>−90°</button>
        <button onClick={() => controller.current?.rotateBy(cameraConfig.turn)}>+90°</button>
        <button onClick={() => controller.current?.reset()}>Сброс камеры</button>
        <button onClick={() => controller.current?.fitToSpace()}>Вписать участок</button>
        <label>
          Режим{' '}
          <select
            value={mode}
            onChange={(e) => {
              editor.cancel();
              setMode(e.target.value as InteractionMode);
            }}
          >
            <option value="edit">Редактирование</option>
            <option value="view">Просмотр</option>
          </select>
        </label>
      </nav>
      <p className="hint">
        Мышь: вращение — левая кнопка, перемещение — правая, масштаб — колесо. На сенсорном экране:
        один палец — вращение, два — масштаб и перемещение. Клик или касание выбирает клетку в
        режиме редактирования.
      </p>
      <ObjectPanel editor={editor} editable={mode === 'edit'} />
      <aside aria-label="Диагностика координат">
        <h2>Координаты участка</h2>
        <p>
          {space.widthCm} × {space.heightCm} см · шаг {space.gridSizeCm} см · {space.rows} строк ×{' '}
          {space.columns} столбцов · {space.rows * space.columns} клеток
        </p>
        <p>
          Клетка (столбец, строка) · Наведение:{' '}
          <output aria-label="Наведение">{cellLabel(hit?.cell ?? null)}</output> · Выбор:{' '}
          <output aria-label="Выбор">{cellLabel(selected)}</output>
        </p>
        <p>
          Азимут:{' '}
          <output ref={azimuth} aria-label="Азимут">
            {cameraConfig.azimuth}
          </output>
          °
        </p>
        <p>
          Участок (X, Y), см: {hit ? [hit.point.xCm, hit.point.yCm].join(', ') : '—'} · Мир (X, Y,
          Z), м:{' '}
          {hit ? [hit.world.x, hit.world.y, hit.world.z].map((v) => v.toFixed(3)).join(', ') : '—'}
        </p>
      </aside>
    </main>
  );
}
