// store.ts — acceso a recordatorios y categorías. Toda escritura es una transacción:
// el cambio y su registro en el historial se guardan juntos o no se guarda nada.
import { appDb, type LibelulaDB } from '../storage/db'
import { INITIAL_CATEGORIES } from './categories'
import type { Category, NewReminder, Reminder, ReminderEvent, ReminderPatch, ReminderStatus } from './types'
import {
  StoreError, validateAlerts, validateDate, validateNewReminder, validateRecurrence, validateTitle,
} from './validate'

export interface ReminderFilter {
  categoryId?: string
  status?: ReminderStatus
  from?: string // desde (inclusive)
  to?: string // hasta (exclusivo)
  text?: string // busca en título, descripción y nombre de categoría
  includeDeleted?: boolean
}

// Minúsculas y sin tildes, para buscar «examenes» y encontrar «Exámenes»
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const nowIso = () => new Date().toISOString()

function validateCategoryName(name: unknown): string {
  if (typeof name !== 'string' || name.trim() === '') throw new StoreError('INVALID', 'El nombre es obligatorio', 'name')
  if (name.trim().length > 40) throw new StoreError('INVALID', 'El nombre admite hasta 40 caracteres', 'name')
  return name.trim()
}

export function createStore(db: LibelulaDB = appDb) {
  const log = (e: Omit<ReminderEvent, 'id'>) => db.reminderEvents.add(e)

  async function requireCategory(id: string) {
    const c = await db.categories.get(id)
    if (!c || c.deletedAt !== null) throw new StoreError('INVALID', 'La categoría no existe', 'categoryId')
    return c
  }
  async function requireReminder(id: string) {
    const r = await db.reminders.get(id)
    if (!r) throw new StoreError('NOT_FOUND', 'Recordatorio no encontrado')
    return r
  }
  async function assertUniqueName(name: string, exceptId?: string) {
    const clash = (await db.categories.toArray()).some(
      (c) => c.deletedAt === null && c.id !== exceptId && fold(c.name) === fold(name),
    )
    if (clash) throw new StoreError('DUPLICATE_NAME', 'Ya existe una categoría con ese nombre', 'name')
  }

  const reminders = {
    create: (input: NewReminder) =>
      db.transaction('rw', db.reminders, db.categories, db.reminderEvents, async () => {
        const v = validateNewReminder(input)
        await requireCategory(v.categoryId)
        const at = nowIso()
        const r: Reminder = { id: crypto.randomUUID(), ...v, status: 'pending', createdAt: at, updatedAt: at, deletedAt: null }
        await db.reminders.add(r)
        await log({ reminderId: r.id, at, type: 'created', changes: {} })
        return r
      }),

    update: (id: string, patch: ReminderPatch) =>
      db.transaction('rw', db.reminders, db.categories, db.reminderEvents, async () => {
        const cur = await requireReminder(id)
        if (cur.deletedAt !== null) throw new StoreError('NOT_FOUND', 'El recordatorio está eliminado')
        const next: Partial<Reminder> = {}
        if ('title' in patch) next.title = validateTitle(patch.title)
        if ('description' in patch) next.description = (patch.description ?? '').trim()
        if ('categoryId' in patch && patch.categoryId !== undefined) {
          await requireCategory(patch.categoryId)
          next.categoryId = patch.categoryId
        }
        if ('startsAt' in patch) next.startsAt = validateDate(patch.startsAt)
        if ('alerts' in patch) next.alerts = validateAlerts(patch.alerts ?? [])
        if ('recurrence' in patch) next.recurrence = validateRecurrence(patch.recurrence ?? null)
        if ('linkedOperationId' in patch) next.linkedOperationId = patch.linkedOperationId ?? null

        // Solo se registran los campos que realmente cambiaron
        const changes: ReminderEvent['changes'] = {}
        for (const [k, v] of Object.entries(next)) {
          const before = cur[k as keyof Reminder]
          if (!same(before, v)) changes[k] = { from: before, to: v }
        }
        if (Object.keys(changes).length === 0) return cur
        const at = nowIso()
        const updated: Reminder = { ...cur, ...next, updatedAt: at }
        await db.reminders.put(updated)
        await log({ reminderId: id, at, type: 'updated', changes })
        return updated
      }),

    setStatus: (id: string, status: ReminderStatus, note?: string) =>
      db.transaction('rw', db.reminders, db.reminderEvents, async () => {
        const cur = await requireReminder(id)
        if (cur.deletedAt !== null) throw new StoreError('NOT_FOUND', 'El recordatorio está eliminado')
        if (cur.status === status) return cur
        const at = nowIso()
        const updated: Reminder = { ...cur, status, updatedAt: at }
        await db.reminders.put(updated)
        await log({ reminderId: id, at, type: 'status_changed', changes: { status: { from: cur.status, to: status } }, note })
        return updated
      }),

    // Borrado lógico: el recordatorio y su historial se conservan y se pueden restaurar
    remove: (id: string) =>
      db.transaction('rw', db.reminders, db.reminderEvents, async () => {
        const cur = await requireReminder(id)
        if (cur.deletedAt !== null) return cur
        const at = nowIso()
        const updated: Reminder = { ...cur, deletedAt: at, updatedAt: at }
        await db.reminders.put(updated)
        await log({ reminderId: id, at, type: 'deleted', changes: {} })
        return updated
      }),

    // Si su categoría ya no existe, hay que indicar otra
    restore: (id: string, categoryId?: string) =>
      db.transaction('rw', db.reminders, db.categories, db.reminderEvents, async () => {
        const cur = await requireReminder(id)
        if (cur.deletedAt === null) return cur
        const target = categoryId ?? cur.categoryId
        await requireCategory(target)
        const at = nowIso()
        const updated: Reminder = { ...cur, categoryId: target, deletedAt: null, updatedAt: at }
        await db.reminders.put(updated)
        await log({ reminderId: id, at, type: 'restored', changes: {} })
        return updated
      }),

    get: (id: string) => db.reminders.get(id),

    async list(f: ReminderFilter = {}) {
      let rows = await db.reminders.toArray()
      if (!f.includeDeleted) rows = rows.filter((r) => r.deletedAt === null)
      if (f.categoryId) rows = rows.filter((r) => r.categoryId === f.categoryId)
      if (f.status) rows = rows.filter((r) => r.status === f.status)
      if (f.from) { const from = validateDate(f.from, 'from'); rows = rows.filter((r) => r.startsAt >= from) }
      if (f.to) { const to = validateDate(f.to, 'to'); rows = rows.filter((r) => r.startsAt < to) }
      if (f.text && f.text.trim()) {
        const q = fold(f.text.trim())
        const names = new Map((await db.categories.toArray()).map((c) => [c.id, c.name]))
        rows = rows.filter((r) => fold(`${r.title} ${r.description} ${names.get(r.categoryId) ?? ''}`).includes(q))
      }
      return rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    },

    async history(id: string) {
      return (await db.reminderEvents.where('reminderId').equals(id).toArray()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
    },
  }

  const categories = {
    async list(includeDeleted = false) {
      const rank = (c: Category) => {
        const i = INITIAL_CATEGORIES.findIndex((x) => x.id === c.id)
        return i >= 0 ? `0-${i}` : `1-${c.createdAt}`
      }
      return (await db.categories.toArray())
        .filter((c) => includeDeleted || c.deletedAt === null)
        .sort((a, b) => rank(a).localeCompare(rank(b)))
    },

    create: (name: string) =>
      db.transaction('rw', db.categories, async () => {
        const n = validateCategoryName(name)
        await assertUniqueName(n)
        const at = nowIso()
        const c: Category = { id: crypto.randomUUID(), name: n, builtIn: false, createdAt: at, updatedAt: at, deletedAt: null }
        await db.categories.add(c)
        return c
      }),

    // Las 5 categorías iniciales no se renombran ni se eliminan: solo las tuyas
    rename: (id: string, name: string) =>
      db.transaction('rw', db.categories, async () => {
        const c = await requireCategory(id)
        if (c.builtIn) throw new StoreError('BUILT_IN', 'Las categorías iniciales no se pueden renombrar')
        const n = validateCategoryName(name)
        await assertUniqueName(n, id)
        const updated: Category = { ...c, name: n, updatedAt: nowIso() }
        await db.categories.put(updated)
        return updated
      }),

    // Borrado lógico; se rechaza si hay recordatorios activos en esa categoría
    remove: (id: string) =>
      db.transaction('rw', db.categories, db.reminders, async () => {
        const c = await requireCategory(id)
        if (c.builtIn) throw new StoreError('BUILT_IN', 'Las categorías iniciales no se pueden eliminar')
        const inUse = (await db.reminders.where('categoryId').equals(id).toArray()).some((r) => r.deletedAt === null)
        if (inUse) throw new StoreError('CATEGORY_IN_USE', 'Hay recordatorios en esta categoría: muévelos primero')
        const at = nowIso()
        await db.categories.put({ ...c, deletedAt: at, updatedAt: at })
      }),
  }

  return { reminders, categories }
}
