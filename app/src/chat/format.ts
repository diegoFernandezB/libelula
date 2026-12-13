// format.ts — textos para mostrar el historial de cambios y las horas.
import { fmtG } from './meal'
import type { OperationEvent } from './types'

export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
export const dateTimeLabel = (iso: string) =>
  new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// Valor para <input type="datetime-local"> (hora local)
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const val = (v: unknown, unit = ''): string => {
  if (v === null || v === undefined) return 'sin dato'
  if (typeof v === 'number') return `${fmtG(v)}${unit}`
  if (v === 'items') return 'suma de alimentos'
  if (v === 'open') return 'abierta'
  if (v === 'closed') return 'cerrada'
  return String(v)
}

export function formatChange(key: string, ch: { from: unknown; to: unknown }): string {
  const arrow = (unit = '') => `${val(ch.from, unit)} → ${val(ch.to, unit)}`
  if (key === 'hdecG') return `HDEC: ${arrow(' g')}`
  if (key === 'glucemia') return `Glucemia: ${arrow(' mg/dL')}`
  if (key === 'glucemiaHora') return `Hora de la glucemia: ${ch.from ? timeLabel(String(ch.from)) : 'sin dato'} → ${ch.to ? timeLabel(String(ch.to)) : 'sin dato'}`
  if (key === 'tipoComida') return `Tipo de comida: ${arrow()}`
  if (key === 'descripcion') return `Descripción: ${arrow()}`
  if (key === 'origenHdeC') return `Origen del HDEC: ${arrow()}`
  if (key === 'estado') return `Estado: ${arrow()}`
  const m = key.match(/^alimento:(.*):(cantidad|hdecPorPorcion)$/)
  if (m) return m[2] === 'cantidad' ? `${m[1]}: cantidad ${arrow()}` : `${m[1]}: HDEC por porción ${arrow(' g')}`
  return `${key}: ${arrow()}`
}

const TYPE_LABEL: Record<string, string> = {
  created: 'Creada', updated: 'Modificada', closed: 'Cerrada', reopened: 'Retomada',
}
export const eventLabel = (e: OperationEvent) =>
  `${TYPE_LABEL[e.type] ?? e.type}${e.source === 'tarjeta' ? ' (tarjeta)' : ''}`
