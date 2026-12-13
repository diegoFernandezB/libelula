// Modelo de datos de recordatorios (etapa D1). Solo datos: la lógica vive en store.ts.

export type ReminderStatus = 'pending' | 'done' | 'cancelled'
// "Vencido" NO se guarda: se deriva (pendiente y con fecha pasada). Ver status.ts.

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly'

// Reservado para la etapa de recurrencias: se guarda tal cual, aún sin lógica de repetición.
export interface Recurrence {
  freq: RecurrenceFreq
  interval: number
  until: string | null
  paused: boolean
}

// Una alerta = "N minutos antes". Un recordatorio puede tener varias.
export interface ReminderAlert {
  id: string
  minutesBefore: number
}

export interface Reminder {
  id: string
  title: string
  description: string
  categoryId: string
  startsAt: string // ISO 8601 (UTC)
  status: ReminderStatus
  alerts: ReminderAlert[]
  recurrence: Recurrence | null
  linkedOperationId: string | null // vínculo opcional con una operación (aún no existen)
  createdAt: string
  updatedAt: string
  deletedAt: string | null // borrado lógico: nunca se pierde en silencio
}

export interface Category {
  id: string
  name: string
  builtIn: boolean // las 5 iniciales no se pueden eliminar
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type ReminderEventType = 'created' | 'updated' | 'status_changed' | 'deleted' | 'restored'

// Historial: cada cambio queda registrado con valor anterior y nuevo.
export interface ReminderEvent {
  id?: number // autoincremental: garantiza el orden
  reminderId: string
  at: string
  type: ReminderEventType
  changes: Record<string, { from: unknown; to: unknown }>
  note?: string
}

export type NewReminder = {
  title: string
  description?: string
  categoryId: string
  startsAt: string
  alerts?: ReminderAlert[]
  recurrence?: Recurrence | null
  linkedOperationId?: string | null
}

export type ReminderPatch = Partial<NewReminder>
