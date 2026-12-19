import { useState } from 'react';
import { GardenScene, type CameraCommand } from './engine/GardenScene';
import { defaultSpace as space, type GridCell } from './domain/space';
import type { Hit } from './engine/CellInteraction';
function cellLabel(c: GridCell | null) {
  return c ? [c.column, c.row].join(', ') : '—';
}
export default function App() {
  const [azimuth, setAzimuth] = useState(45);
  const [hit, setHit] = useState<Hit | null>(null);
  const [selected, setSelected] = useState<GridCell | null>(null);
  const [command, setCommand] = useState<CameraCommand>({
    action: 'reset',
    sequence: 0,
  });
  const send = (action: CameraCommand['action']) =>
    setCommand((c) => ({ action, sequence: c.sequence + 1 }));
  return (
    <main>
      <header>
        <span>GARDEN PLANNER / POC-02</span>
        <h1>Мой сад</h1>
      </header>
      <section className="viewport" aria-label="Трёхмерный сад">
        <GardenScene
          command={command}
          space={space}
          onAzimuth={setAzimuth}
          onHover={setHit}
          onSelect={setSelected}
          hovered={hit?.cell ?? null}
          selected={selected}
        />
      </section>
      <nav aria-label="Камера">
        <button onClick={() => send('left')}>−90°</button>
        <button onClick={() => send('right')}>+90°</button>
        <button onClick={() => send('reset')}>Сброс камеры</button>
      </nav>
      <p className="hint">
        Мышь: вращение — левая кнопка, перемещение — правая, масштаб — колесо.
        Touch: один палец — вращение, два — масштаб и перемещение.
      </p>
      <aside aria-label="Диагностика координат">
        <h2>Координаты участка</h2>
        <p>
          {space.widthCm} × {space.heightCm} см · шаг {space.gridSizeCm} см ·{' '}
          {space.rows} строк × {space.columns} столбцов ·{' '}
          {space.rows * space.columns} клеток
        </p>
        <p>
          Клетка (столбец, строка) · Наведение:{' '}
          <output aria-label="Наведение">{cellLabel(hit?.cell ?? null)}</output>{' '}
          · Выбор: <output aria-label="Выбор">{cellLabel(selected)}</output>
        </p>
        <p>
          Азимут: <output aria-label="Азимут">{azimuth}</output>°
        </p>
        <p>
          Участок (X, Y), см:{' '}
          {hit ? [hit.point.xCm, hit.point.yCm].join(', ') : '—'} · Мир (X, Y,
          Z), м:{' '}
          {hit
            ? [hit.world.x, hit.world.y, hit.world.z]
                .map((v) => v.toFixed(3))
                .join(', ')
            : '—'}
        </p>
      </aside>
    </main>
  );
}
