// foods.ts — busca alimentos de tu lista a partir de lo que escribiste (con tolerancia a errores).
import type { FoodItem } from '../types'
import { fold, lev, variants } from './text'

export type FoodMatch =
  | { kind: 'none' }
  | { kind: 'one'; food: FoodItem; fuzzy: boolean }
  | { kind: 'many'; foods: FoodItem[] }

const tokens = (s: string) => fold(s).split(/[^a-z0-9]+/).filter((w) => w && w !== 'de' && w !== 'del' && w !== 'la' && w !== 'el')

// ¿La palabra escrita coincide con alguna palabra del nombre? Devuelve null, 'exact' o 'fuzzy'
function wordMatch(q: string, nameWords: string[]): 'exact' | 'fuzzy' | null {
  const vs = variants(q)
  if (nameWords.some((n) => vs.includes(n) || variants(n).includes(q))) return 'exact'
  if (q.length >= 5 && nameWords.some((n) => n.length >= 5 && vs.some((v) => lev(v, n) <= 1))) return 'fuzzy'
  return null
}

// Todas las palabras de la consulta deben coincidir: «pan de molde» NO es «Pan integral»
export function matchFood(query: string, foods: FoodItem[]): FoodMatch {
  const q = tokens(query)
  if (!q.length) return { kind: 'none' }
  const hits: { food: FoodItem; fuzzy: boolean; exact: boolean }[] = []
  for (const food of foods) {
    const nameWords = tokens(food.name)
    const res = q.map((w) => wordMatch(w, nameWords))
    if (res.every(Boolean)) {
      hits.push({ food, fuzzy: res.includes('fuzzy'), exact: nameWords.length === q.length })
    }
  }
  if (!hits.length) return { kind: 'none' }
  const exact = hits.filter((h) => h.exact && !h.fuzzy)
  const pool = exact.length === 1 ? exact : hits
  if (pool.length === 1) return { kind: 'one', food: pool[0].food, fuzzy: pool[0].fuzzy }
  return { kind: 'many', foods: pool.map((h) => h.food) }
}

// Busca por nombre entre los alimentos ya agregados a una comida
export function findInItems<T extends { name: string }>(items: T[], query: string): T[] {
  const q = tokens(query)
  if (!q.length) return []
  return items.filter((it) => {
    const nw = tokens(it.name)
    return q.every((w) => wordMatch(w, nw))
  })
}
