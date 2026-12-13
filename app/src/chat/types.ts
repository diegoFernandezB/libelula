// Modelo del chat y de las operaciones (etapa C1). Solo datos: la lógica vive en dialog.ts.
import type { FoodItem } from '../types'

export type MealType = 'desayuno' | 'almuerzo' | 'once' | 'cena' | 'colacion'
export const MEAL_LABEL: Record<MealType, string> = {
  desayuno: 'Desayuno', almuerzo: 'Almuerzo', once: 'Once', cena: 'Cena', colacion: 'Colación',
}

export type FoodStatus = FoodItem['status']

export interface MealItem {
  id: string
  name: string
  quantity: number // cantidad de porciones
  portionLabel: string // porción de referencia, p. ej. «2 rebanadas»
  carbsPerPortion: number | null // null = desconocido (nunca se interpreta como 0)
  status: FoodStatus
  origin: 'catalog' | 'manual'
  foodId: number | null
}

export interface Meal {
  mealType: MealType | null
  description: string
  carbsSource: 'manual' | 'items' // de dónde sale el total de HDEC
  manualCarbsG: number | null
  items: MealItem[]
}

export interface GlucoseReading {
  valueMgDl: number
  measuredAt: string // ISO, editable
  origin: 'manual' | 'reutilizada'
  reusedFrom?: { operationId: string; measuredAt: string }
}

// Texto del usuario ya interpretado (ver nlu.ts)
export interface Frame {
  help: boolean
  newOp: boolean
  close: boolean
  yes: boolean
  no: boolean
  answerGlucose: boolean
  answerCarbs: boolean
  glucose?: number
  carbs?: number
  mealType?: MealType
  foods: { query: string; quantity: number }[]
  eating: boolean // el texto menciona que come o comió
  bare?: number // número suelto, sin contexto
  bareHasUnit?: boolean
  correction?: { field: 'carbs' | 'glucose' | 'quantity'; value: number; query?: string }
  itemCarbs?: { query: string; value: number }
  leftover: string
}

export type PendingQuestion =
  | { kind: 'ambiguous_number'; value: number; hasUnit: boolean }
  | { kind: 'awaiting_meal_content' }
  | { kind: 'awaiting_glucose' }
  | { kind: 'meal_conflict'; frame: Frame }
  | { kind: 'choose_food'; query: string; quantity: number; options: { foodId: number; name: string }[] }
  | { kind: 'reuse_glucose'; fromOperationId: string; fromTitle: string; reading: GlucoseReading; ageMin: number }
  | { kind: 'suggest_close' }

export interface Operation {
  id: string
  title: string
  status: 'open' | 'closed'
  meal: Meal | null
  glucose: GlucoseReading | null
  glucoseDeclined: boolean // el usuario no quiso reutilizar una glucemia
  closeDeclined: boolean // el usuario rechazó el cierre sugerido
  pending: PendingQuestion | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
}

export interface ReplyOption { id: string; label: string }
export interface Reply { text: string; options?: ReplyOption[] }

export interface OperationEvent {
  id?: number
  operationId: string
  at: string
  type: string
  source: 'chat' | 'tarjeta' | 'sistema'
  changes: Record<string, { from: unknown; to: unknown }>
  note?: string
}

export interface ChatMessage {
  id?: number
  operationId: string
  at: string
  role: 'user' | 'assistant'
  text: string
  options?: ReplyOption[]
}
