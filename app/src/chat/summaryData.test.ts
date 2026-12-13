import { describe, expect, it } from 'vitest'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'
import { MIN_READINGS_FOR_STATS } from '../config/appRules'
import { buildSummary } from './summaryData'
import type { Operation } from './types'

const now = new Date('2026-12-08T15:00:00Z')
const rd = (i: number, value: number, hoursAgo: number): GlucoseReading => ({
  id: `r${i}`, value, unit: 'mg/dL', recordedAt: new Date(now.getTime() - hoursAgo * 3600000).toISOString(), source: 'meter_import',
})
const many = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => rd(i, f(i), i + 1))

describe('buildSummary', () => {
  it('sin datos: todo es null o 0 conteos, nunca valores inventados', () => {
    const s = buildSummary([], [], now)
    expect(s).toMatchObject({ last: null, average: null, trend: null, enough: false, lastMeal: null, carbsToday: null, mealsToday: 0, openOps: 0 })
  })
  it('con pocas lecturas hay última lectura pero no promedio ni tendencia', () => {
    const s = buildSummary([], many(MIN_READINGS_FOR_STATS - 1, () => 120), now)
    expect(s.last?.value).toBe(120)
    expect(s.enough).toBe(false)
    expect(s.average).toBeNull()
    expect(s.trend).toBeNull()
  })
  it('con suficientes lecturas calcula promedio y tendencia', () => {
    const up = buildSummary([], many(12, (i) => 200 - i * 10), now) // las más recientes son más altas
    expect(up.enough).toBe(true)
    expect(up.average).toBe(145)
    expect(up.trend).toBe('sube')
    expect(buildSummary([], many(12, (i) => 100 + i * 10), now).trend).toBe('baja')
    expect(buildSummary([], many(12, () => 120), now).trend).toBe('estable')
  })
  it('ignora lecturas fuera de la ventana y en mmol/L', () => {
    const old = rd(1, 300, 24 * 20)
    const mmol: GlucoseReading = { ...rd(2, 7, 1), unit: 'mmol/L' }
    const s = buildSummary([], [old, mmol], now)
    expect(s.count).toBe(0)
    expect(s.last?.value).toBe(300) // la última lectura sigue siendo informativa
  })
  it('combina la glucemia del chat con las lecturas importadas y toma la más reciente', () => {
    const op = { id: 'o', title: 'Glucemia 150', status: 'open', meal: null, glucose: { valueMgDl: 150, measuredAt: new Date(now.getTime() - 600000).toISOString(), origin: 'manual' }, createdAt: now.toISOString() } as unknown as Operation
    const s = buildSummary([op], many(2, () => 100), now)
    expect(s.last).toMatchObject({ value: 150, source: 'chat' })
    expect(s.openOps).toBe(1)
  })
})
