import { FlipHorizontal2, Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { FILTERS, NO_EDIT, type FilterId, type PhotoEdit, type Tune } from '../photo-edit';
import { useTune, type Photo } from './Stage';

const TUNES = [
  ['light', 'Luz'],
  ['contrast', 'Contraste'],
  ['color', 'Cor'],
  ['warmth', 'Calor'],
] as const satisfies readonly (readonly [keyof Tune, string])[];

function Slide({
  label,
  value,
  min,
  max,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="slide">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        // Perto do zero, encaixa no zero: é o ponto de partida.
        onChange={(e) => onChange(Math.abs(+e.target.value) <= max / 30 ? 0 : +e.target.value)}
      />
      <b className="num">
        {Math.round(value)}
        {unit}
      </b>
    </label>
  );
}

function FilterThumb({
  photo,
  id,
  name,
  on,
  pick,
}: {
  photo: Photo;
  id: FilterId;
  name: string;
  on: boolean;
  pick: () => void;
}) {
  const tune = useTune({ ...NO_EDIT, filter: id });
  return (
    <button role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={pick}>
      {tune.def}
      <img src={photo.thumb} alt="" draggable={false} style={{ filter: tune.css || undefined }} />
      <span>{name}</span>
    </button>
  );
}

/** Filtros prontos e ajustes finos de cor. */
export function ColorTools({
  photo,
  edit,
  onChange,
}: {
  photo: Photo;
  edit: PhotoEdit;
  onChange: (e: PhotoEdit) => void;
}) {
  const [fine, setFine] = useState(false);
  return (
    <div className="ptools">
      <div className="chips" role="tablist">
        <button role="tab" aria-selected={!fine} className={fine ? '' : 'on'} onClick={() => setFine(false)}>
          Filtros
        </button>
        <button role="tab" aria-selected={fine} className={fine ? 'on' : ''} onClick={() => setFine(true)}>
          Ajustes
        </button>
      </div>
      {fine ? (
        <div className="slides">
          {TUNES.map(([k, label]) => (
            <Slide
              key={k}
              label={label}
              min={-100}
              max={100}
              value={edit[k]}
              onChange={(v) => onChange({ ...edit, [k]: v })}
            />
          ))}
        </div>
      ) : (
        <div className="filters" role="radiogroup" aria-label="Filtro">
          {FILTERS.map(([id, name]) => (
            <FilterThumb
              key={id}
              photo={photo}
              id={id}
              name={name}
              on={edit.filter === id}
              pick={() => onChange({ ...edit, filter: id })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Girar, espelhar, endireitar e alternar entre a foto inteira e a moldura preenchida. */
export function CropTools({
  edit,
  cover,
  ratio,
  onChange,
}: {
  edit: PhotoEdit;
  /** Zoom que preenche a moldura. */
  cover: number;
  ratio: number;
  onChange: (e: PhotoEdit) => void;
}) {
  const full = edit.s >= cover - 0.01;
  return (
    <div className="ptools">
      <div className="tools">
        <button
          onClick={() => onChange({ ...edit, s: full ? 1 : cover, x: 0, y: 0, tilt: 0 })}
          disabled={cover < 1.01 && !full}
        >
          {full && cover > 1.01 ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          {full && cover > 1.01 ? 'Foto inteira' : 'Preencher'}
        </button>
        <button
          onClick={() => onChange({ ...edit, quarter: (edit.quarter + 1) % 4, s: 1, x: 0, y: 0, tilt: 0 })}
        >
          <RotateCw size={20} />
          Girar
        </button>
        <button onClick={() => onChange({ ...edit, flip: !edit.flip })}>
          <FlipHorizontal2 size={20} />
          Espelhar
        </button>
      </div>
      <div className="slides">
        <Slide
          label="Endireitar"
          min={-30}
          max={30}
          unit="°"
          value={edit.tilt}
          onChange={(tilt) => {
            // Inclinar pede zoom para os cantos não aparecerem.
            const a = (Math.abs(tilt) * Math.PI) / 180;
            const need = cover * (Math.cos(a) + Math.max(ratio, 1 / ratio) * Math.sin(a));
            onChange({ ...edit, tilt, s: tilt ? Math.max(edit.s, need) : edit.s });
          }}
        />
      </div>
    </div>
  );
}
