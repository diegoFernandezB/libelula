// summaryData.ts — datos del «Resumen de hoy». Función pura: no inventa nada.
// Lo que no existe queda como null («sin registro»); un dato desconocido nunca vale 0.
import { MIN_READINGS_FOR_STATS, STATS_WINDOW_DAYS, TREND_THRESHOLD_PCT } from '../config/appRules'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'
import { hasMealData, mealCarbs } from './meal'
import type { Operation } from './types'

export interface GlucosePoint { value: number; at: string; source: 'chat' | 'importada' }
export type Trend = 'sube' | 'baja' | 'estable'

export interface Summary {
  last: GlucosePoint | null
  count: number // lecturas dentro de la ventana de estadísticas
  average: number | null // solo si hay suficientes lecturas
  trend: Trend | null // solo si hay suficientes lecturas
  enough: boolean
  lastMeal: { title: string; carbsG: number | null; at: string } | null
  mealsToday: number
  carbsToday: number | null // suma de las comidas completas de hoy
  incompleteMeals: number
  openOps: number
  // El registro de insulina, la IOB y la actividad aún no existen: se informan como no disponibles
}

const dayStart = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }

export function glucosePoints(ops: Operation[], readings: GlucoseReading[]): GlucosePoint[] {
  const fromOps = ops.flatMap((o) => (o.glucose ? [{ value: o.glucose.valueMgDl, at: o.glucose.measuredAt, source: 'chat' as const }] : []))
  const fromCsv = readings
    .filter((r) => r.unit === 'mg/dL')
    .map((r) => ({ value: r.value, at: r.recordedAt, source: 'importada' as const }))
  return [...fromOps, ...fromCsv].sort((a, b) => b.at.localeCompare(a.at))
}

export function buildSummary(ops: Operation[], readings: GlucoseReading[], now: Date): Summary {
  const pts = glucosePoints(ops, readings).filter((p) => new Date(p.at).getTime() <= now.getTime() + 60000)
  const winStart = now.getTime() - STATS_WINDOW_DAYS * 86400000
  const win = pts.filter((p) => new Date(p.at).getTime() >= winStart)
  const enough = win.length >= MIN_READINGS_FOR_STATS

  let average: number | null = null
  let trend: Trend | null = null
  if (enough) {
    average = Math.round(win.reduce((a, p) => a + p.value, 0) / win.length)
    // Tendencia informativa: mitad más reciente frente a la mitad anterior de la ventana
    const half = Math.floor(win.length / 2)
    const recent = win.slice(0, half).reduce((a, p) => a + p.value, 0) / half
    const older = win.slice(half, half * 2).reduce((a, p) => a + p.value, 0) / half
    const pct = ((recent - older) / older) * 100
    trend = Math.abs(pct) < TREND_THRESHOLD_PCT ? 'estable' : pct > 0 ? 'sube' : 'baja'
  }

  const start = dayStart(now)
  const meals = ops
    .filter((o) => o.meal && hasMealData(o.meal))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const today = meals.filter((o) => new Date(o.createdAt) >= start)
  const infos = today.map((o) => mealCarbs(o.meal))
  const complete = infos.filter((c) => c.valueG !== null)
  const last = meals[0]

  return {
    last: pts[0] ?? null,
    count: win.length,
    average, trend, enough,
    lastMeal: last ? { title: last.title, carbsG: mealCarbs(last.meal).valueG, at: last.createdAt } : null,
    mealsToday: today.length,
    carbsToday: complete.length ? complete.reduce((a, c) => a + (c.valueG ?? 0), 0) : null,
    incompleteMeals: infos.length - complete.length,
    openOps: ops.filter((o) => o.status === 'open').length,
  }
}
