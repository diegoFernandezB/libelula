import { describe, expect, it } from 'vitest'
import { getExercise, htmlToText, searchExercises } from './wger'

const ok = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body })
const calls: string[] = []
const spy = (fn: (u: string) => unknown) => async (u: string) => { calls.push(u); return { ok: true, status: 200, json: async () => fn(u) } }

describe('htmlToText', () => {
  it('quita etiquetas y conserva saltos de línea; no deja HTML ejecutable', () => {
    const t = htmlToText('<p>Paso 1</p><p>Paso <b>2</b><script>alert(1)</script></p>')
    expect(t).toContain('Paso 1')
    expect(t).toContain('Paso 2')
    expect(t).not.toMatch(/<[a-z]/i)
  })
})

describe('searchExercises', () => {
  it('interpreta las sugerencias y no repite ejercicios', async () => {
    const body = { suggestions: [
      { value: 'Sentadilla', data: { id: 1, base_id: 10, name: 'Sentadilla', category: 'Piernas' } },
      { value: 'Sentadilla', data: { id: 2, base_id: 10, name: 'Sentadilla', category: 'Piernas' } },
    ] }
    expect(await searchExercises('sentadilla', 'spanish', ok(body))).toEqual([{ id: 10, name: 'Sentadilla', category: 'Piernas' }])
  })
  it('solo envía el texto buscado', async () => {
    calls.length = 0
    await searchExercises('press banca', 'spanish', spy(() => ({ suggestions: [{ value: 'x', data: { base_id: 1, name: 'x' } }] })))
    expect(calls).toHaveLength(1)
    expect(calls[0]).toBe('https://wger.de/api/v2/exercise/search/?term=press%20banca&language=spanish&format=json')
  })
  it('si no hay resultados en español, prueba en inglés', async () => {
    calls.length = 0
    const r = await searchExercises('squat', 'spanish', spy((u) => (u.includes('spanish') ? { suggestions: [] } : { suggestions: [{ value: 'Squat', data: { base_id: 5, name: 'Squat' } }] })))
    expect(calls).toHaveLength(2)
    expect(r[0].name).toBe('Squat')
  })
  it('con menos de 2 letras no consulta; un error de la API se informa', async () => {
    calls.length = 0
    expect(await searchExercises('a', 'spanish', spy(() => ({})))).toEqual([])
    expect(calls).toHaveLength(0)
    await expect(searchExercises('squat', 'spanish', async () => ({ ok: false, status: 503, json: async () => ({}) }))).rejects.toThrow('503')
  })
})

describe('getExercise', () => {
  const info = {
    category: { name: 'Piernas' }, muscles: [{ name: 'Cuádriceps', name_en: 'Quadriceps' }], equipment: [{ name: 'Barra' }],
    license: { short_name: 'CC-BY-SA 4.0' },
    translations: [
      { name: 'Squat', description: '<p>Stand up.</p>', language_code: 'en', license_author: 'wger' },
      { name: 'Sentadilla', description: '<p>Ponte de pie.</p><p>Baja con control.</p>', language_code: 'es', license_author: 'Ana' },
    ],
  }
  it('prefiere español y convierte el HTML a texto', async () => {
    const d = await getExercise(10, ['es', 'en'], ok(info))
    expect(d).toMatchObject({ name: 'Sentadilla', category: 'Piernas', muscles: ['Quadriceps'], equipment: ['Barra'], author: 'Ana', license: 'CC-BY-SA 4.0' })
    expect(d?.howTo).toBe('Ponte de pie.\nBaja con control.')
  })
  it('usa inglés si no hay español, y devuelve null sin traducciones', async () => {
    expect((await getExercise(10, ['es', 'en'], ok({ ...info, translations: [info.translations[0]] })))?.name).toBe('Squat')
    expect(await getExercise(10, ['es'], ok({ translations: [] }))).toBeNull()
  })
})
