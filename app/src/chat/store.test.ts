import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type LibelulaDB } from '../storage/db'
import { handleText, type Ctx } from './dialog'
import { createChatStore } from './store'

let db: LibelulaDB
let store: ReturnType<typeof createChatStore>
const ctx = (): Ctx => ({ now: new Date('2026-12-05T13:00:00.000Z'), foods: [], others: [] })

beforeEach(() => { db = createDatabase('chat-' + crypto.randomUUID()); store = createChatStore(db) })
afterEach(async () => { await db.delete() })

describe('createChatStore', () => {
  it('guarda operación, mensajes y eventos juntos y los recupera en orden', async () => {
    const t1 = handleText(null, 'glucosa 145', ctx())
    await store.saveTurn(t1, 'glucosa 145', new Date('2026-12-05T13:00:00Z'))
    const t2 = handleText(t1.operation, 'corrige la glucosa a 150', ctx())
    await store.saveTurn(t2, 'corrige la glucosa a 150', new Date('2026-12-05T13:01:00Z'))

    const [op] = await store.listOperations()
    expect(op.glucose?.valueMgDl).toBe(150)
    const msgs = await store.getMessages(op.id)
    expect(msgs.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant'])
    const ev = await store.getEvents(op.id)
    expect(ev.map((e) => e.type)).toEqual(['created', 'updated'])
    expect(ev[1].changes.glucemia).toEqual({ from: 145, to: 150 })
  })
  it('la base queda con las tablas de recordatorios, chat, lecturas y ajustes (versión 3)', async () => {
    expect(db.verno).toBe(3)
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      ['categories', 'glucoseReadings', 'operationEvents', 'operationMessages', 'operations', 'reminderEvents', 'reminders', 'settings'],
    )
  })
  it('un turno sin operación (ayuda) no guarda nada', async () => {
    await store.saveTurn(handleText(null, 'ayuda', ctx()), 'ayuda', new Date())
    expect(await store.listOperations()).toHaveLength(0)
  })
  it('si algo falla en la transacción no se guarda nada a medias', async () => {
    const t = handleText(null, 'glucosa 145', ctx())
    // Una función no se puede guardar en IndexedDB: el último paso de la transacción falla a propósito
    const bad = { ...t, events: [{ ...t.events[0], changes: { glucemia: { from: () => 1, to: 2 } } }] }
    let failed = false
    try { await store.saveTurn(bad as never, 'glucosa 145', new Date()) } catch { failed = true }
    expect(failed).toBe(true)
    expect(await store.listOperations()).toHaveLength(0)
    expect(await db.operationMessages.count()).toBe(0)
  })
})
