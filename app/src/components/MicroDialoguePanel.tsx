import { useState } from 'react'
import {
  CLINICAL_RULES,
  type MicroDialogueTopic,
} from '../config/clinicalRules'

export interface MicroDialogueContextPayload {
  topic: MicroDialogueTopic
  selectedChip: string | null
  note: string
  onlyLog: boolean
}

const TOPIC_COPY: Record<
  MicroDialogueTopic,
  {
    badge: string
    defaultTitle: string
    defaultPrompt: string
    fallbackChips: string[]
  }
> = {
  alcohol: {
    badge: 'CONTEXTO · MICRODIÁLOGO ALCOHOL',
    defaultTitle: 'Contexto: alcohol',
    defaultPrompt:
      'Solo deja constancia del contexto para tu registro e historial. No altera cálculos de dosis.',
    fallbackChips: ['1 trago / copa', '2+ tragos', 'Con comida', 'Sin comida'],
  },
  exercise: {
    badge: 'CONTEXTO · MICRODIÁLOGO EJERCICIO',
    defaultTitle: 'Contexto: ejercicio',
    defaultPrompt:
      'Registra el contexto de movimiento o abre el flujo dedicado para actividad y copiloto.',
    fallbackChips: ['Actividad suave', 'Actividad moderada', 'Actividad intensa', 'Previo a moverme'],
  },
  out_of_routine_meal: {
    badge: 'CONTEXTO · COMIDA FUERA DE RUTINA',
    defaultTitle: 'Contexto: comida fuera de rutina',
    defaultPrompt:
      'Anota que la comida salió de tu rutina habitual para tener trazabilidad sin inferir dosis.',
    fallbackChips: ['Porción distinta', 'Horario distinto', 'Comida nueva / fuera', 'Estimación pendiente'],
  },
}

export function MicroDialoguePanel({
  topic,
  onClose,
  onSubmitContext,
}: {
  topic: MicroDialogueTopic
  onClose: () => void
  onSubmitContext: (payload: MicroDialogueContextPayload) => void
}) {
  const rule = CLINICAL_RULES.microDialogues[topic]
  const copy = TOPIC_COPY[topic]
  const chips = rule.quickChips.length > 0 ? rule.quickChips : copy.fallbackChips
  const title = rule.title.trim() || copy.defaultTitle
  const prompt = rule.prompt.trim() || copy.defaultPrompt
  const onlyLogLabel = rule.onlyLogLabel.trim() || 'Solo registrar'

  const [selectedChip, setSelectedChip] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const buildPayload = (onlyLog: boolean): MicroDialogueContextPayload => ({
    topic,
    selectedChip: onlyLog && !selectedChip ? chips[0] ?? null : selectedChip,
    note: note.trim(),
    onlyLog,
  })

  return (
    <section className="add-food-panel" aria-label={title}>
      <div className="eyebrow">{copy.badge}</div>
      <h3>{title}</h3>
      <p>{prompt}</p>

      <div className="quick-grid">
        {chips.map((chip) => {
          const active = selectedChip === chip
          return (
            <button
              key={chip}
              type="button"
              className="secondary-button small-button"
              aria-pressed={active}
              onClick={() => setSelectedChip((cur) => (cur === chip ? null : chip))}
            >
              <strong>{chip}</strong>
            </button>
          )
        })}
      </div>

      <label className="field-label" htmlFor="md-context-note">
        Nota contextual (opcional)
      </label>
      <input
        id="md-context-note"
        className="text-input"
        placeholder="Ej. Reunión, horario distinto, detalle breve"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="dose-placeholder">
        <span className="info-mark">i</span>
        <div>
          <strong>
            {rule.threshold.configured && rule.disclaimerText
              ? 'Criterio clínico configurado'
              : 'Registro contextual · Umbrales clínicos pendientes de equipo'}
          </strong>
          <p>
            {rule.disclaimerText ||
              'Este microdiálogo solo guarda contexto para tener data completa. Los textos y umbrales clínicos aún están vacíos en clinicalRules.ts y no modifican cálculos.'}
          </p>
        </div>
      </div>

      <div className="panel-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cerrar
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => onSubmitContext(buildPayload(true))}
        >
          {onlyLogLabel}
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => onSubmitContext(buildPayload(false))}
        >
          Guardar contexto
        </button>
      </div>
    </section>
  )
}