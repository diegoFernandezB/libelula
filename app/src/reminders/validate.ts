import type { NewReminder, ReminderAlert, Recurrence } from './types'

export type StoreErrorCode = 'INVALID' | 'NOT_FOUND' | 'BUILT_IN' | 'CATEGORY_IN_USE' | 'DUPLICATE_NAME'

export class StoreError extends Error {
  code: StoreErrorCode
  field?: string
  constructor(code: StoreErrorCode, message: string, field?: string) {
    super(message)
    this.name = 'StoreError'
    this.code = code
    this.field = field
  }
}

const invalid = (field: string, msg: string) => new StoreError('INVALID', msg, field)

export function validateTitle(title: unknown): string {
  if (typeof title !== 'string' || title.trim() === '') throw invalid('title', 'El título es obligatorio')
  if (title.trim().length > 200) throw invalid('title', 'El título admite hasta 200 caracteres')
  return title.trim()
}

export function validateDate(value: unknown, field = 'startsAt'): string {
  if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
    throw invalid(field, 'Fecha y hora inválidas')
  }
  return new Date(value).toISOString()
}

export function validateAlerts(alerts: ReminderAlert[]): ReminderAlert[] {
  const seen = new Set<number>()
  for (const a of alerts) {
    if (!Number.isInteger(a.minutesBefore) || a.minutesBefore < 0) {
      throw invalid('alerts', 'La anticipación debe ser un entero de minutos, 0 o mayor')
    }
    if (seen.has(a.minutesBefore)) throw invalid('alerts', 'Hay dos alertas con la misma anticipación')
    seen.add(a.minutesBefore)
  }
  return alerts
}

export function validateRecurrence(r: Recurrence | null): Recurrence | null {
  if (r === null) return null
  if (!Number.isInteger(r.interval) || r.interval < 1) throw invalid('recurrence', 'El intervalo debe ser un entero de 1 o más')
  if (r.until !== null) validateDate(r.until, 'recurrence')
  return r
}

export function validateNewReminder(input: NewReminder) {
  return {
    title: validateTitle(input.title),
    description: (input.description ?? '').trim(),
    categoryId: input.categoryId,
    startsAt: validateDate(input.startsAt),
    alerts: validateAlerts(input.alerts ?? []),
    recurrence: validateRecurrence(input.recurrence ?? null),
    linkedOperationId: input.linkedOperationId ?? null,
  }
}
