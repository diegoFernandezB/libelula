import type { Category } from './types'

// Categorías iniciales (documento maestro 8.2). IDs fijos: sembrarlas dos veces no duplica nada.
export const INITIAL_CATEGORIES: { id: string; name: string }[] = [
  { id: 'cat-salud', name: 'Salud' },
  { id: 'cat-medicamentos', name: 'Medicamentos' },
  { id: 'cat-examenes', name: 'Exámenes' },
  { id: 'cat-citas', name: 'Citas médicas' },
  { id: 'cat-personal', name: 'Personal' },
]

export function buildInitialCategories(now: string): Category[] {
  return INITIAL_CATEGORIES.map((c) => ({
    ...c, builtIn: true, createdAt: now, updatedAt: now, deletedAt: null,
  }))
}
