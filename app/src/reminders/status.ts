import type { Reminder } from './types'

// Vencido = pendiente, no eliminado y con fecha ya pasada.
// Libélula NO asume que se hizo ni que se incumplió: la app debe preguntar (doc. 8.5).
export function isOverdue(r: Reminder, now: Date = new Date()): boolean {
  return r.status === 'pending' && r.deletedAt === null && new Date(r.startsAt).getTime() < now.getTime()
}
