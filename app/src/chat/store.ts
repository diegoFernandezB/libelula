// store.ts — guarda operaciones, mensajes e historial en el dispositivo (IndexedDB).
import { appDb, type LibelulaDB } from '../storage/db'
import type { Turn } from './dialog'
import type { ChatMessage, Operation, OperationEvent } from './types'

export function createChatStore(db: LibelulaDB = appDb) {
  return {
    async listOperations(): Promise<Operation[]> {
      return (await db.operations.toArray()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    },
    async getMessages(operationId: string): Promise<ChatMessage[]> {
      return (await db.operationMessages.where('operationId').equals(operationId).toArray()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
    },
    async getEvents(operationId: string): Promise<OperationEvent[]> {
      return (await db.operationEvents.where('operationId').equals(operationId).toArray()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
    },
    // Todo o nada: operaciones, mensajes y eventos de un turno se guardan en una sola transacción
    saveTurn: (turn: Turn, userText: string | null, now: Date) =>
      db.transaction('rw', db.operations, db.operationMessages, db.operationEvents, async () => {
        const at = now.toISOString()
        for (const o of turn.extra) await db.operations.put(o)
        const op = turn.operation
        if (!op) return
        await db.operations.put(op)
        if (userText !== null) await db.operationMessages.add({ operationId: op.id, at, role: 'user', text: userText })
        for (const r of turn.replies) {
          await db.operationMessages.add({ operationId: op.id, at, role: 'assistant', text: r.text, options: r.options })
        }
        for (const e of turn.events) {
          await db.operationEvents.add({ operationId: op.id, at, type: e.type, source: e.source, changes: e.changes, note: e.note })
        }
      }),
  }
}
