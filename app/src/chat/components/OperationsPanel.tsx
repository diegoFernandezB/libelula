import { dateTimeLabel, eventLabel, formatChange } from '../format'
import type { Operation, OperationEvent } from '../types'

export function OperationsPanel({ ops, currentId, events, onSelect, onClose, onReopen }: {
  ops: Operation[]
  currentId: string | null
  events: OperationEvent[] | null // null = no disponible
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onReopen: (id: string) => void
}) {
  const sorted = [...ops].sort((a, b) => (a.status === b.status ? b.updatedAt.localeCompare(a.updatedAt) : a.status === 'open' ? -1 : 1))
  return (
    <section className="op-panel" aria-label="Operaciones">
      {sorted.length === 0 && <p className="op-meta">Todavía no hay operaciones.</p>}
      <ul className="op-ops">
        {sorted.map((o) => (
          <li key={o.id} className={o.id === currentId ? 'is-current' : ''}>
            <div>
              <strong>{o.title}</strong>
              <span className="op-meta"> · {dateTimeLabel(o.updatedAt)} · {o.status === 'open' ? 'abierta' : 'cerrada'}</span>
            </div>
            <div className="op-ops-actions">
              <button type="button" className="text-button" onClick={() => onSelect(o.id)} aria-current={o.id === currentId}>Ver</button>
              {o.status === 'open'
                ? <button type="button" className="text-button" onClick={() => onClose(o.id)}>Cerrar</button>
                : <button type="button" className="text-button" onClick={() => onReopen(o.id)}>Retomar</button>}
            </div>
          </li>
        ))}
      </ul>
      {currentId && (
        <details className="op-history">
          <summary>Historial de la operación seleccionada</summary>
          {events === null && <p className="op-meta">El historial no está disponible.</p>}
          {events !== null && events.length === 0 && <p className="op-meta">Sin cambios registrados.</p>}
          <ol>
            {(events ?? []).map((e) => (
              <li key={e.id}>
                <span className="op-meta">{dateTimeLabel(e.at)} · {eventLabel(e)}</span>
                <ul>
                  {Object.entries(e.changes).map(([k, ch]) => <li key={k}>{formatChange(k, ch)}</li>)}
                  {e.note && <li>{e.note}</li>}
                </ul>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  )
}
