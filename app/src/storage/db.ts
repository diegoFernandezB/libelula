import Dexie, { type EntityTable } from 'dexie'
import type { Category, Reminder, ReminderEvent } from '../reminders/types'
import { buildInitialCategories } from '../reminders/categories'
import type { ChatMessage, Operation, OperationEvent } from '../chat/types'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'

export type LibelulaDB = Dexie & {
  reminders: EntityTable<Reminder, 'id'>
  categories: EntityTable<Category, 'id'>
  reminderEvents: EntityTable<ReminderEvent, 'id'>
  operations: EntityTable<Operation, 'id'>
  operationMessages: EntityTable<ChatMessage, 'id'>
  operationEvents: EntityTable<OperationEvent, 'id'>
  glucoseReadings: EntityTable<GlucoseReading, 'id'>
  settings: EntityTable<{ key: string; value: unknown }, 'key'>
}

/**
 * Base local (IndexedDB). Los datos se quedan en el dispositivo.
 * Para cambiar el esquema NO edites la versión 1: agrega db.version(2).stores({...}).upgrade(...)
 * Los campos que no se consultan por índice (descripción, alertas...) se pueden agregar sin migrar.
 */
export function createDatabase(name = 'libelula'): LibelulaDB {
  const db = new Dexie(name) as LibelulaDB
  db.version(1).stores({
    reminders: 'id, categoryId, status, startsAt',
    categories: 'id',
    reminderEvents: '++id, reminderId, at',
  })
  // Versión 2 (chat): se agregan tablas, la versión 1 no se toca
  db.version(2).stores({
    operations: 'id, status, updatedAt',
    operationMessages: '++id, operationId, at',
    operationEvents: '++id, operationId, at',
  })
  // Versión 3: lecturas importadas (CSV) y ajustes de la app (tema, mood...)
  db.version(3).stores({
    glucoseReadings: 'id, recordedAt',
    settings: 'key',
  })
  // Solo se ejecuta cuando la base se crea por primera vez
  db.on('populate', (tx) => {
    tx.table('categories').bulkAdd(buildInitialCategories(new Date().toISOString()))
  })
  return db
}

export const appDb = createDatabase()
