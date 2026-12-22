import { useState } from 'react';

import { type Failure, footprint, registry, type SceneObject } from '@/domain/objects';

import type { ObjectEditor } from './useObjectEditor';

const reasons: Record<Failure, string> = {
  OUT_OF_BOUNDS: 'За границей участка',
  COLLISION: 'Пересечение с объектом',
  INVALID_DIMENSIONS: 'Размеры должны быть положительными целыми сантиметрами',
  INVALID_COORDINATES: 'Некорректные координаты',
  INVALID_ID: 'Пустой идентификатор',
  DUPLICATE_ID: 'Повтор идентификатора',
  UNKNOWN_DEFINITION: 'Неизвестный тип',
  INVALID_ROTATION: 'Недопустимый угол',
  RESIZE_FORBIDDEN: 'Размеры фиксированы',
  OBJECT_NOT_FOUND: 'Объект не найден',
};

function ResizeForm({ object, resize }: { object: SceneObject; resize: ObjectEditor['resize'] }) {
  const [width, setWidth] = useState(String(object.widthCm)),
    [height, setHeight] = useState(String(object.heightCm));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        resize(Number(width), Number(height));
      }}
    >
      <label>
        Ширина, см <input type="number" value={width} onChange={(e) => setWidth(e.target.value)} />
      </label>
      <label>
        Длина, см <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} />
      </label>
      <button>Применить размеры</button>
    </form>
  );
}

export function ObjectPanel({ editor: e, editable }: { editor: ObjectEditor; editable: boolean }) {
  const pose = e.preview ?? e.draft?.pose ?? e.selected;
  const f = pose && footprint(pose);
  const failure = e.error ?? e.history.error;

  return (
    <section aria-label="Редактор объектов">
      <h2>
        Объекты участка ·{' '}
        <output aria-label="Количество объектов">{e.history.space.objects.length}</output>
      </h2>
      <fieldset disabled={!editable}>
        <legend>Добавить объект</legend>
        {Object.values(registry).map((def) => (
          <button key={def.category} onClick={() => e.begin(def.category)}>
            {def.name}
          </button>
        ))}
        <label>
          {' '}
          Шаг привязки{' '}
          <select value={e.step} onChange={(ev) => e.setStep(Number(ev.target.value))}>
            <option value={50}>50 см</option>
            <option value={10}>10 см</option>
          </select>
        </label>
      </fieldset>
      {pose && f && (
        <section aria-label="Свойства объекта">
          <h3>{registry[pose.definitionId].name}</h3>
          <p>
            ID: {e.selected?.id ?? 'Предпросмотр'} · Угол:{' '}
            <output aria-label="Угол объекта">{pose.rotation}°</output>
          </p>
          <p>
            Позиция, см:{' '}
            <output aria-label="Позиция объекта">
              {e.draft && !e.preview ? '—' : pose.xCm + ', ' + pose.yCm}
            </output>{' '}
            · Исходные размеры: {pose.widthCm} × {pose.heightCm} см · Занимаемая область:{' '}
            {f.widthCm} × {f.heightCm} см
          </p>
          {editable && (
            <>
              <button disabled={e.draft?.kind === 'move'} onClick={() => e.rotate(-90)}>
                Объект −90°
              </button>
              <button disabled={e.draft?.kind === 'move'} onClick={() => e.rotate(90)}>
                Объект +90°
              </button>
              {e.selected && !e.draft && (
                <>
                  <button onClick={e.move}>Переместить</button>
                  <button onClick={e.remove}>Удалить объект</button>
                  {e.resizable && (
                    <ResizeForm
                      key={[e.selected.id, e.selected.widthCm, e.selected.heightCm].join(':')}
                      object={e.selected}
                      resize={e.resize}
                    />
                  )}
                </>
              )}
              {e.draft && (
                <>
                  <p>
                    Укажите позицию на участке. Клик подтверждает позицию, касание показывает
                    предпросмотр.
                  </p>
                  <button disabled={!e.preview || !!failure} onClick={() => e.confirm()}>
                    Подтвердить
                  </button>
                  <button onClick={e.cancel}>Отмена</button>
                </>
              )}
            </>
          )}
        </section>
      )}
      {failure && <p role="status">{reasons[failure]}</p>}
      <button disabled={!editable || !e.history.past.length} onClick={e.undo}>
        Отменить действие
      </button>
      <button disabled={!editable || !e.history.future.length} onClick={e.redo}>
        Повторить действие
      </button>
    </section>
  );
}
