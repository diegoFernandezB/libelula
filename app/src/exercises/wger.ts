// wger.ts — cliente mínimo de la API pública de wger (catálogo abierto de ejercicios).
// Privacidad: solo se envía el texto que buscas. Nunca se envían datos de salud ni personales.
// La API no requiere clave. Si falla (sin conexión o bloqueo del navegador), la pantalla lo informa.

export const WGER_BASE = 'https://wger.de/api/v2' // EDITAR AQUÍ si usas otra instancia de wger

export interface ExerciseSummary { id: number; name: string; category: string }
export interface ExerciseDetail {
  id: number
  name: string
  howTo: string // texto plano (el HTML de la API se convierte a texto, nunca se inserta tal cual)
  category: string
  muscles: string[]
  equipment: string[]
  author: string
  license: string
}

type Fetcher = (input: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>
const defaultFetch: Fetcher = (input, init) => fetch(input, init)

// Convierte HTML a texto plano de forma segura
export function htmlToText(html: string): string {
  if (!html) return ''
  const withBreaks = html.replace(/<\/(p|li|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
  let text: string
  if (typeof DOMParser !== 'undefined') text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? ''
  else text = withBreaks.replace(/<[^>]*>/g, '')
  return text.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim()
}

async function getJson(url: string, fetcher: Fetcher, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const res = await fetcher(url, { signal })
  if (!res.ok) throw new Error(`La API respondió ${res.status}`)
  return (await res.json()) as Record<string, unknown>
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const asArray = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : [])

// Busca ejercicios por nombre. Se prueba el idioma pedido y, si no hay resultados, inglés.
export async function searchExercises(term: string, language: 'spanish' | 'english' = 'spanish', fetcher: Fetcher = defaultFetch, signal?: AbortSignal): Promise<ExerciseSummary[]> {
  const q = term.trim()
  if (q.length < 2) return []
  const tryLang = async (lang: string) => {
    const json = await getJson(`${WGER_BASE}/exercise/search/?term=${encodeURIComponent(q)}&language=${lang}&format=json`, fetcher, signal)
    return asArray(json.suggestions).flatMap((s) => {
      const data = (s.data ?? {}) as Record<string, unknown>
      const id = Number(data.base_id ?? data.id)
      const name = str(data.name) || str(s.value)
      return Number.isFinite(id) && name ? [{ id, name, category: str(data.category) }] : []
    })
  }
  const first = await tryLang(language)
  if (first.length || language === 'english') return dedupe(first)
  return dedupe(await tryLang('english'))
}

const dedupe = (list: ExerciseSummary[]) => [...new Map(list.map((e) => [e.id, e])).values()]

// Detalle de un ejercicio: nombre y cómo se realiza
export async function getExercise(id: number, preferred: string[] = ['es', 'en'], fetcher: Fetcher = defaultFetch, signal?: AbortSignal): Promise<ExerciseDetail | null> {
  const json = await getJson(`${WGER_BASE}/exerciseinfo/${id}/?format=json`, fetcher, signal)
  const translations = asArray(json.translations)
  if (!translations.length) return null
  const code = (t: Record<string, unknown>) => str(t.language_code) || str(t.language_short_name)
  const pick = preferred.map((p) => translations.find((t) => code(t) === p)).find(Boolean) ?? translations.find((t) => str(t.description)) ?? translations[0]
  const lic = (json.license ?? {}) as Record<string, unknown>
  return {
    id,
    name: str(pick.name) || `Ejercicio ${id}`,
    howTo: htmlToText(str(pick.description)),
    category: str((json.category as Record<string, unknown> | undefined)?.name),
    muscles: asArray(json.muscles).map((m) => str(m.name_en) || str(m.name)).filter(Boolean),
    equipment: asArray(json.equipment).map((e) => str(e.name)).filter(Boolean),
    author: str(pick.license_author),
    license: str(lic.short_name) || str(lic.full_name),
  }
}
