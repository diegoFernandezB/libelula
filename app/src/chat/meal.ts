// meal.ts — cálculo del total de HDEC de una comida. Un dato desconocido NUNCA vale 0.
import type { Meal, Operation } from './types'
import { MEAL_LABEL } from './types'

// Un decimal, con 0,5 hacia arriba (documento maestro 6.6)
export const round1 = (n: number) => Math.round(n * 10) / 10
export const fmtG = (n: number) => (Number.isInteger(round1(n)) ? String(round1(n)) : round1(n).toFixed(1).replace('.', ','))

export interface CarbsInfo {
  valueG: number | null // null = no se puede determinar
  partialG: number // suma de lo conocido
  complete: boolean
  missing: string[] // alimentos sin HDEC
}

export function mealCarbs(meal: Meal | null): CarbsInfo {
  if (!meal) return { valueG: null, partialG: 0, complete: false, missing: [] }
  if (meal.carbsSource === 'manual') {
    const v = meal.manualCarbsG
    return { valueG: v, partialG: v ?? 0, complete: v !== null, missing: [] }
  }
  const missing = meal.items.filter((i) => i.carbsPerPortion === null).map((i) => i.name)
  const sum = meal.items.reduce((a, i) => a + (i.carbsPerPortion === null ? 0 : i.carbsPerPortion * i.quantity), 0)
  const complete = meal.items.length > 0 && missing.length === 0
  return { valueG: complete ? round1(sum) : null, partialG: round1(sum), complete, missing }
}

export const hasMealData = (m: Meal | null) => !!m && (m.items.length > 0 || m.manualCarbsG !== null)

export function titleOf(op: Operation): string {
  const parts: string[] = []
  if (op.meal) {
    const c = mealCarbs(op.meal)
    const label = op.meal.mealType ? MEAL_LABEL[op.meal.mealType] : 'Comida'
    parts.push(c.valueG !== null ? `${label} · ${fmtG(c.valueG)} g` : label)
  }
  if (op.glucose) parts.push(`Glucemia ${op.glucose.valueMgDl}`)
  return parts.join(' · ') || 'Operación nueva'
}
