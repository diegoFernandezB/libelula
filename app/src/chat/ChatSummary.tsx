import { useState } from 'react'
import { useSettings } from '../settings/settingsContext'
import type { MoodId } from '../moods/moods'
import { CRITICAL_HIGH_MGDL, CRITICAL_LOW_MGDL, MIN_READINGS_FOR_STATS, STATS_WINDOW_DAYS } from '../config/appRules'
import { timeLabel } from './format'
import { fmtG } from './meal'
import { buildSummary, type Summary } from './summaryData'
import type { Operation } from './types'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'

const dayWord = (iso: string, now: Date) => (new Date(iso).toDateString() === now.toDateString() ? 'hoy' : new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }))
const glucoseText = (s: Summary, now: Date) => (s.last ? `${s.last.value} mg/dL · ${dayWord(s.last.at, now)} ${timeLabel(s.last.at)}` : 'sin registro')
const mealText = (s: Summary) => (s.lastMeal ? `${s.lastMeal.title}${s.lastMeal.carbsG === null ? ' (HDEC incompleto)' : ''}` : 'sin registro')
const dayCarbs = (s: Summary) => (s.mealsToday === 0 ? 'sin registro hoy'
  : `${s.carbsToday !== null ? `${fmtG(s.carbsToday)} g` : 'sin dato'}${s.incompleteMeals ? ` · ${s.incompleteMeals} incompleta${s.incompleteMeals > 1 ? 's' : ''}` : ''}`)
const trendText = (s: Summary) => (s.enough ? `promedio ${s.average} mg/dL, tendencia ${s.trend} (${STATS_WINDOW_DAYS} días)` : `datos insuficientes (${s.count} de ${MIN_READINGS_FOR_STATS} lecturas)`)

// Una alerta importante se muestra SIEMPRE, sea cual sea el mood
function Alert({ s }: { s: Summary }) {
  if (!s.last || (s.last.value >= CRITICAL_LOW_MGDL && s.last.value <= CRITICAL_HIGH_MGDL)) return null
  const low = s.last.value < CRITICAL_LOW_MGDL
  return <p className="chat-summary-alert" role="alert">⚠ Última glucemia {s.last.value} mg/dL: {low ? `bajo ${CRITICAL_LOW_MGDL}` : `sobre ${CRITICAL_HIGH_MGDL}`}.</p>
}

const GREETING: Record<MoodId, string> = {
  luk: 'Este es tu resumen de hoy.',
  glik: 'Resumen del día:',
  gluk: 'Hola. Vamos con calma, así va tu día:',
}

// Mismo contenido de seguridad en los tres moods; cambia la profundidad y la forma de presentarlo.
export function ChatSummary({ ops, readings }: { ops: Operation[]; readings: GlucoseReading[] }) {
  const { mood } = useSettings()
  const [now] = useState(() => new Date())
  const s = buildSummary(ops, readings, now)

  if (mood === 'glik') {
    return (
      <div className="chat-summary is-glik" aria-label="Resumen del día">
        <strong>{GREETING.glik}</strong>
        <div className="chat-kpis">
          <div><span>Glucemia</span><b>{s.last ? s.last.value : '—'}</b><small>{s.last ? timeLabel(s.last.at) : 'sin registro'}</small></div>
          <div><span>Promedio {STATS_WINDOW_DAYS} d</span><b>{s.average ?? '—'}</b><small>{s.enough ? `tendencia ${s.trend}` : `${s.count}/${MIN_READINGS_FOR_STATS} lecturas`}</small></div>
          <div><span>HDEC hoy</span><b>{s.carbsToday !== null ? fmtG(s.carbsToday) : '—'}</b><small>{s.mealsToday} comida{s.mealsToday === 1 ? '' : 's'}</small></div>
          <div><span>Insulina</span><b>—</b><small>sin registro</small></div>
          <div><span>IOB</span><b>—</b><small>no calculable</small></div>
          <div><span>Actividad</span><b>—</b><small>sin registro</small></div>
        </div>
        <Alert s={s} />
        {s.openOps > 0 && <small>{s.openOps} operación{s.openOps > 1 ? 'es' : ''} abierta{s.openOps > 1 ? 's' : ''}</small>}
      </div>
    )
  }

  if (mood === 'gluk') {
    return (
      <div className="chat-summary is-gluk" aria-label="Resumen del día">
        <strong>{GREETING.gluk}</strong>
        <p>{s.last ? `Tu última glucemia fue ${s.last.value} mg/dL, ${dayWord(s.last.at, now)} a las ${timeLabel(s.last.at)}.` : 'Todavía no hay una glucemia registrada.'}</p>
        <p>{s.mealsToday ? `Hoy llevas ${s.mealsToday} comida${s.mealsToday > 1 ? 's' : ''} registrada${s.mealsToday > 1 ? 's' : ''}${s.carbsToday !== null ? `, con ${fmtG(s.carbsToday)} g de HDEC` : ''}.` : 'Aún no hay comidas registradas hoy.'}</p>
        <Alert s={s} />
        <p className="chat-summary-hint">Cuando quieras, cuéntame cómo vas.</p>
      </div>
    )
  }

  return (
    <div className="chat-summary" aria-label="Resumen del día">
      <strong>{GREETING.luk}</strong>
      <dl>
        <dt>Glucemia</dt><dd>{glucoseText(s, now)}</dd>
        <dt>Historial</dt><dd>{trendText(s)}</dd>
        <dt>Insulina</dt><dd>sin registro</dd>
        <dt>IOB</dt><dd>no calculable (faltan registros de insulina)</dd>
        <dt>Última comida</dt><dd>{mealText(s)}</dd>
        <dt>HDEC de hoy</dt><dd>{dayCarbs(s)}</dd>
        <dt>Actividad</dt><dd>sin registro</dd>
        <dt>Pendientes</dt><dd>{s.openOps ? `${s.openOps} operación${s.openOps > 1 ? 'es' : ''} abierta${s.openOps > 1 ? 's' : ''}` : 'ninguno'}</dd>
      </dl>
      <Alert s={s} />
    </div>
  )
}
