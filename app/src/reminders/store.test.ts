import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type LibelulaDB } from '../storage/db'
import { requestPersistence } from '../storage/persistence'
import { createStore } from './store'
import { isOverdue } from './status'
import type { StoreError } from './validate'

let name: string
let db: LibelulaDB
let store: ReturnType<typeof createStore>

beforeEach(() => {
  name = 'test-' + crypto.randomUUID()
  db = createDatabase(name)
  store = createStore(db)
})
afterEach(async () => { await db.delete() })

const base = { title: 'Control médico', categoryId: 'cat-citas', startsAt: '2026-12-20T14:00:00.000Z' }
// Devuelve el código del error de una promesa (o null si no falló)
const codeOf = async (p: Promise<unknown>) => { try { await p } catch (e) { return (e as StoreError).code } return null }
const wait = () => new Promise((r) => setTimeout(r, 5))

describe('categorías', () => {
  it('se siembran las 5 iniciales, en orden', async () => {
    const list = await store.categories.list()
    expect(list.map((c) => c.name)).toEqual(['Salud', 'Medicamentos', 'Exámenes', 'Citas médicas', 'Personal'])
    expect(list.every((c) => c.builtIn)).toBe(true)
  })
  it('al reabrir la base no se duplican', async () => {
    db.close()
    db = createDatabase(name)
    expect(await createStore(db).categories.list()).toHaveLength(5)
  })
  it('crear, renombrar y eliminar una categoría propia', async () => {
    const c = await store.categories.create('  Trámites ')
    expect(c.name).toBe('Trámites')
    expect((await store.categories.rename(c.id, 'Gestiones')).name).toBe('Gestiones')
    await store.categories.remove(c.id)
    expect((await store.categories.list()).map((x) => x.id)).not.toContain(c.id)
    expect((await store.categories.list(true)).map((x) => x.id)).toContain(c.id)
  })
  it('rechaza nombres duplicados, ignorando mayúsculas y tildes', async () => {
    expect(await codeOf(store.categories.create('examenes'))).toBe('DUPLICATE_NAME')
    expect(await codeOf(store.categories.create('   '))).toBe('INVALID')
  })
  it('las iniciales no se renombran ni se eliminan', async () => {
    expect(await codeOf(store.categories.rename('cat-salud', 'Otra'))).toBe('BUILT_IN')
    expect(await codeOf(store.categories.remove('cat-salud'))).toBe('BUILT_IN')
  })
  it('no se elimina una categoría con recordatorios activos', async () => {
    const c = await store.categories.create('Trámites')
    const r = await store.reminders.create({ ...base, categoryId: c.id })
    expect(await codeOf(store.categories.remove(c.id))).toBe('CATEGORY_IN_USE')
    await store.reminders.update(r.id, { categoryId: 'cat-personal' })
    await store.categories.remove(c.id)
  })
})

describe('crear recordatorios', () => {
  it('crea con valores por defecto y deja historial', async () => {
    const r = await store.reminders.create(base)
    expect(r).toMatchObject({ status: 'pending', description: '', alerts: [], recurrence: null, linkedOperationId: null, deletedAt: null })
    expect((await store.reminders.history(r.id)).map((e) => e.type)).toEqual(['created'])
  })
  it('valida título, fecha, categoría y alertas', async () => {
    expect(await codeOf(store.reminders.create({ ...base, title: '  ' }))).toBe('INVALID')
    expect(await codeOf(store.reminders.create({ ...base, title: 'x'.repeat(201) }))).toBe('INVALID')
    expect(await codeOf(store.reminders.create({ ...base, startsAt: 'mañana' }))).toBe('INVALID')
    expect(await codeOf(store.reminders.create({ ...base, categoryId: 'no-existe' }))).toBe('INVALID')
    const a = (m: number) => ({ id: crypto.randomUUID(), minutesBefore: m })
    expect(await codeOf(store.reminders.create({ ...base, alerts: [a(-5)] }))).toBe('INVALID')
    expect(await codeOf(store.reminders.create({ ...base, alerts: [a(30), a(30)] }))).toBe('INVALID')
    expect(await store.reminders.list()).toHaveLength(0)
  })
  it('admite varias alertas con anticipación distinta', async () => {
    const alerts = [1440, 120, 30].map((m) => ({ id: crypto.randomUUID(), minutesBefore: m }))
    expect((await store.reminders.create({ ...base, alerts })).alerts).toHaveLength(3)
  })
})

describe('modificar, estados y borrado', () => {
  it('registra solo lo que cambió, con valor anterior y nuevo', async () => {
    const r = await store.reminders.create(base)
    await wait()
    const u = await store.reminders.update(r.id, { title: 'Control con nutricionista', startsAt: r.startsAt })
    expect(u.updatedAt > r.updatedAt).toBe(true)
    const [, ev] = await store.reminders.history(r.id)
    expect(ev.type).toBe('updated')
    expect(Object.keys(ev.changes)).toEqual(['title'])
    expect(ev.changes.title).toEqual({ from: 'Control médico', to: 'Control con nutricionista' })
  })
  it('una modificación sin cambios no crea historial', async () => {
    const r = await store.reminders.create(base)
    await store.reminders.update(r.id, { title: 'Control médico' })
    expect(await store.reminders.history(r.id)).toHaveLength(1)
  })
  it('si la validación falla no se guarda nada (todo o nada)', async () => {
    const r = await store.reminders.create(base)
    expect(await codeOf(store.reminders.update(r.id, { title: 'Nuevo', startsAt: 'inválida' }))).toBe('INVALID')
    expect((await store.reminders.get(r.id))?.title).toBe('Control médico')
    expect(await store.reminders.history(r.id)).toHaveLength(1)
  })
  it('cambia de estado con nota y sin duplicar eventos', async () => {
    const r = await store.reminders.create(base)
    await store.reminders.setStatus(r.id, 'done', 'Fui al control')
    await store.reminders.setStatus(r.id, 'done')
    const h = await store.reminders.history(r.id)
    expect(h.map((e) => e.type)).toEqual(['created', 'status_changed'])
    expect(h[1]).toMatchObject({ changes: { status: { from: 'pending', to: 'done' } }, note: 'Fui al control' })
  })
  it('eliminar es lógico: se oculta, se conserva el historial y se puede restaurar', async () => {
    const r = await store.reminders.create(base)
    await store.reminders.remove(r.id)
    expect(await store.reminders.list()).toHaveLength(0)
    expect(await store.reminders.list({ includeDeleted: true })).toHaveLength(1)
    expect(await codeOf(store.reminders.update(r.id, { title: 'x' }))).toBe('NOT_FOUND')
    await store.reminders.restore(r.id)
    expect(await store.reminders.list()).toHaveLength(1)
    expect((await store.reminders.history(r.id)).map((e) => e.type)).toEqual(['created', 'deleted', 'restored'])
  })
  it('restaurar con la categoría eliminada exige elegir otra', async () => {
    const c = await store.categories.create('Trámites')
    const r = await store.reminders.create({ ...base, categoryId: c.id })
    await store.reminders.remove(r.id)
    await store.categories.remove(c.id)
    expect(await codeOf(store.reminders.restore(r.id))).toBe('INVALID')
    expect((await store.reminders.restore(r.id, 'cat-personal')).categoryId).toBe('cat-personal')
  })
  it('un id inexistente da NOT_FOUND', async () => {
    expect(await codeOf(store.reminders.setStatus('nada', 'done'))).toBe('NOT_FOUND')
  })
})

describe('listar y buscar', () => {
  beforeEach(async () => {
    await store.reminders.create({ title: 'Retirar insulina', categoryId: 'cat-medicamentos', startsAt: '2026-12-10T12:00:00.000Z' })
    const b = await store.reminders.create({ title: 'Hemoglobina glicosilada', description: 'Ir en ayunas', categoryId: 'cat-examenes', startsAt: '2026-12-05T12:00:00.000Z' })
    await store.reminders.create({ title: 'Cumpleaños', categoryId: 'cat-personal', startsAt: '2026-12-25T12:00:00.000Z' })
    await store.reminders.setStatus(b.id, 'done')
  })
  it('ordena por fecha', async () => {
    expect((await store.reminders.list()).map((r) => r.title)).toEqual(['Hemoglobina glicosilada', 'Retirar insulina', 'Cumpleaños'])
  })
  it('filtra por categoría, estado y rango (desde inclusive, hasta exclusivo)', async () => {
    expect(await store.reminders.list({ categoryId: 'cat-personal' })).toHaveLength(1)
    expect(await store.reminders.list({ status: 'done' })).toHaveLength(1)
    expect(await store.reminders.list({ from: '2026-12-10T12:00:00.000Z', to: '2026-12-25T12:00:00.000Z' })).toHaveLength(1)
  })
  it('busca en título, descripción y categoría, sin distinguir tildes', async () => {
    expect(await store.reminders.list({ text: 'AYUNAS' })).toHaveLength(1)
    expect(await store.reminders.list({ text: 'examenes' })).toHaveLength(1)
    expect(await store.reminders.list({ text: 'cumpleanos' })).toHaveLength(1)
    expect(await store.reminders.list({ text: 'zzz' })).toHaveLength(0)
  })
})

describe('vencimiento y persistencia', () => {
  const now = new Date('2026-12-20T15:00:00.000Z')
  it('vencido = pendiente, con fecha pasada y no eliminado', async () => {
    const r = await store.reminders.create(base)
    expect(isOverdue(r, now)).toBe(true)
    expect(isOverdue(r, new Date('2026-12-20T13:00:00.000Z'))).toBe(false)
    expect(isOverdue({ ...r, status: 'done' }, now)).toBe(false)
    expect(isOverdue({ ...r, deletedAt: now.toISOString() }, now)).toBe(false)
  })
  it('requestPersistence avisa si el entorno no lo soporta', async () => {
    expect(await requestPersistence()).toBe('unsupported')
  })
})
