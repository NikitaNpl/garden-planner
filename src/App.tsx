import { useState } from 'react';
import { GardenScene, type CameraCommand } from './engine/GardenScene';
export default function App() {
  const [command, setCommand] = useState<CameraCommand>({
    action: 'reset',
    sequence: 0,
  });
  const send = (action: CameraCommand['action']) =>
    setCommand((c) => ({ action, sequence: c.sequence + 1 }));
  return (
    <main>
      <header>
        <span>GARDEN PLANNER / POC-01</span>
        <h1>Мой сад</h1>
        <p>10 × 10 м · сетка 50 см · демонстрационная сцена</p>
      </header>
      <section className="viewport" aria-label="Трёхмерный сад">
        <GardenScene command={command} />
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
    </main>
  );
}
