import type { CardEdit } from '../dialog'
import { PLAUSIBLE } from '../dialog'
import { toLocalInput } from '../format'
import type { Operation } from '../types'
import { NumField } from './NumField'

export function GlucoseCard({ op, disabled, onEdit }: { op: Operation; disabled: boolean; onEdit: (e: CardEdit) => void }) {
  const g = op.glucose!
  const out = g.valueMgDl < PLAUSIBLE.min || g.valueMgDl > PLAUSIBLE.max
  return (
    <div className="op-card-body">
      <div className="op-grid">
        <NumField key={`g-${g.valueMgDl}`} id={`${op.id}-glu`} label="Glucemia" unit="mg/dL" value={g.valueMgDl} disabled={disabled}
          onCommit={(n) => onEdit({ type: 'glucoseValue', value: n })} />
        <label className="op-field" htmlFor={`${op.id}-glu-hora`}>
          <span>Fecha y hora de la medición</span>
          <input id={`${op.id}-glu-hora`} type="datetime-local" disabled={disabled} key={g.measuredAt}
            defaultValue={toLocalInput(g.measuredAt)}
            onBlur={(e) => { if (e.target.value && e.target.value !== toLocalInput(g.measuredAt)) onEdit({ type: 'glucoseTime', value: new Date(e.target.value).toISOString() }) }} />
        </label>
      </div>
      <p className="op-meta">
        Origen: <strong>{g.origin === 'reutilizada' ? 'reutilizada de otra operación (confirmada por ti)' : 'ingresada por ti'}</strong>
      </p>
      {out && <p role="alert" className="op-warn">Fuera del rango plausible ({PLAUSIBLE.min}–{PLAUSIBLE.max} mg/dL): revisa la medición.</p>}
      <button type="button" className="text-button" disabled={disabled} onClick={() => onEdit({ type: 'glucoseValue', value: null })}>Quitar glucemia</button>
    </div>
  )
}
