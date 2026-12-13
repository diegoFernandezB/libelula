import { beforeEach, describe, expect, it } from 'vitest'
import type { FoodItem } from '../types'
import { applyCardEdit, handleOption, handleText, newOperation, reopenOperation, type Ctx, type Turn } from './dialog'
import { mealCarbs } from './meal'
import type { Operation } from './types'

const foods: FoodItem[] = [
  { id: 1, name: 'Pan integral', portion: '2 rebanadas', carbs: 28, status: 'verified' },
  { id: 2, name: 'Palta', portion: '½ unidad', carbs: 4, status: 'verified' },
  { id: 3, name: 'Yogur natural', portion: '1 pote', carbs: 15, status: 'estimated' },
]
// Con «Pan de molde» la palabra «pan» es ambigua: el chat debe preguntar
const foodsAmb: FoodItem[] = [...foods, { id: 4, name: 'Pan de molde', portion: '2 rebanadas', carbs: 24, status: 'estimated' }]
let now: Date
const ctx = (others: Operation[] = [], f: FoodItem[] = foods): Ctx => ({ now, foods: f, others })
const at = (min: number) => { now = new Date(now.getTime() + min * 60000) }
const text = (t: Turn) => t.replies.map((r) => r.text).join('\n')

// Conversación: aplica un mensaje y devuelve la operación actual
function chat(op: Operation | null, msg: string, others: Operation[] = [], f: FoodItem[] = foods) {
  const t = handleText(op, msg, ctx(others, f))
  return { t, op: t.operation, say: text(t) }
}

beforeEach(() => { now = new Date('2026-12-05T13:00:00.000Z') })

describe('registro básico', () => {
  it('«mi glucosa está en 145» crea una operación con la glucemia', () => {
    const { op, t } = chat(null, 'Mi glucosa está en 145')
    expect(t.created).toBe(true)
    expect(op?.glucose).toMatchObject({ valueMgDl: 145, origin: 'manual' })
    expect(op?.title).toBe('Glucemia 145')
    expect(t.events[0].type).toBe('created')
  })
  it('«almuerzo de 60» registra una comida con 60 g manuales', () => {
    const { op } = chat(null, 'Almuerzo de 60')
    expect(op?.meal).toMatchObject({ mealType: 'almuerzo', carbsSource: 'manual', manualCarbsG: 60 })
    expect(op?.title).toBe('Almuerzo · 60 g')
  })
  it('«tengo 60 carbohidratos» no obliga a asociar un alimento', () => {
    const { op } = chat(null, 'Tengo 60 carbohidratos')
    expect(op?.meal?.items).toEqual([])
    expect(mealCarbs(op!.meal).valueG).toBe(60)
  })
  it('«dos panes» usa la porción de tu lista y lo aclara', () => {
    const { op, say } = chat(null, 'dos panes')
    expect(op?.meal?.items[0]).toMatchObject({ name: 'Pan integral', quantity: 2, carbsPerPortion: 28 })
    expect(mealCarbs(op!.meal).valueG).toBe(56)
    expect(say).toMatch(/porción de tu lista/)
  })
  it('varios alimentos: lo desconocido queda pendiente y NUNCA vale 0', () => {
    const { op, say } = chat(null, 'almuerzo: pan, pollo y ensalada')
    const c = mealCarbs(op!.meal)
    expect(op?.meal?.items.map((i) => i.name)).toEqual(['Pan integral', 'pollo', 'ensalada'])
    expect(c.valueG).toBeNull()
    expect(c.partialG).toBe(28)
    expect(c.missing).toEqual(['pollo', 'ensalada'])
    expect(say).toMatch(/Total parcial: 28 g/)
  })
  it('completa el HDEC pendiente: «el pollo tiene 0»', () => {
    let r = chat(null, 'almuerzo: pan y pollo')
    r = chat(r.op, 'el pollo tiene 0')
    expect(mealCarbs(r.op!.meal).valueG).toBe(28)
    expect(r.op?.meal?.items[1]).toMatchObject({ carbsPerPortion: 0, status: 'confirmed', origin: 'manual' })
  })
  it('errores de tipeo en alimentos se corrigen y se avisan', () => {
    const { op, say } = chat(null, 'voy a comer 1 yogurt')
    expect(op?.meal?.items[0].name).toBe('Yogur natural')
    expect(say).toMatch(/Entendí «yogurt» como «Yogur natural»/)
  })
  it('«pan de molde» no se confunde con «Pan integral»', () => {
    const { op } = chat(null, 'almuerzo con 1 pan de molde', [], foodsAmb)
    expect(op?.meal?.items[0]).toMatchObject({ name: 'Pan de molde', carbsPerPortion: 24 })
  })
  it('un alimento ambiguo pregunta cuál es', () => {
    const { op, t } = chat(null, 'comí pan', [], foodsAmb)
    expect(op?.pending?.kind).toBe('choose_food')
    expect(t.replies.at(-1)?.options?.map((o) => o.label)).toContain('Pan integral')
    const r = handleOption(op, 'food:4', ctx([], foodsAmb))
    expect(r.operation?.meal?.items[0].name).toBe('Pan de molde')
    expect(r.operation?.pending?.kind === 'suggest_close' || r.operation?.pending === null).toBe(true)
  })
  it('un mensaje sin sentido no crea nada', () => {
    const { t, op } = chat(null, 'hola, cómo estás')
    expect(op).toBeNull()
    expect(text(t)).toMatch(/No estoy seguro/)
  })
  it('ayuda', () => {
    expect(chat(null, 'ayuda').say).toMatch(/Aún no calculo insulina/)
  })
})

describe('ambigüedad y aclaraciones', () => {
  it('un número suelto pregunta si es glucemia o carbohidratos', () => {
    const { op, t } = chat(null, '145')
    expect(op?.pending?.kind).toBe('ambiguous_number')
    expect(op?.glucose).toBeNull()
    expect(t.replies[0].options?.map((o) => o.id)).toEqual(['num:glucose', 'num:carbs', 'cancel'])
    const r = handleOption(op, 'num:glucose', ctx())
    expect(r.operation?.glucose?.valueMgDl).toBe(145)
  })
  it('se puede responder con texto: «carbohidratos»', () => {
    let r = chat(null, '60')
    r = chat(r.op, 'carbohidratos')
    expect(mealCarbs(r.op!.meal).valueG).toBe(60)
  })
  it('«voy a almorzar» pregunta el contenido y acepta un número como HDEC', () => {
    let r = chat(null, 'voy a almorzar')
    expect(r.op?.pending?.kind).toBe('awaiting_meal_content')
    r = chat(r.op, '55')
    expect(r.op?.meal).toMatchObject({ mealType: 'almuerzo', manualCarbsG: 55 })
  })
  it('el botón «Glucemia» pide el valor y el número siguiente es glucemia', () => {
    const t = handleOption(null, 'start:glucose', ctx())
    expect(t.operation?.pending?.kind).toBe('awaiting_glucose')
    const r = chat(t.operation, '132')
    expect(r.op?.glucose?.valueMgDl).toBe(132)
  })
  it('botón y texto no generan operaciones duplicadas', () => {
    const a = handleOption(null, 'start:meal', ctx())
    const b = chat(a.operation, 'almuerzo de 60')
    expect(b.op?.id).toBe(a.operation?.id)
    expect(b.t.created).toBe(false)
  })
  it('«nueva operación» con una vacía abierta no duplica', () => {
    const a = chat(null, 'nueva operación')
    const b = chat(a.op, 'nueva operación')
    expect(b.op?.id).toBe(a.op?.id)
  })
  it('una comida nueva sobre otra con datos pregunta: modificar o nueva', () => {
    let r = chat(null, 'almuerzo de 60')
    r = chat(r.op, 'cena de 40')
    expect(r.op?.pending?.kind).toBe('meal_conflict')
    expect(r.op?.meal?.mealType).toBe('almuerzo')
    const nueva = handleOption(r.op, 'conflict:new', ctx())
    expect(nueva.created).toBe(true)
    expect(nueva.operation?.meal).toMatchObject({ mealType: 'cena', manualCarbsG: 40 })
    expect(nueva.extra[0].id).toBe(r.op?.id)
    expect(nueva.extra[0].pending).toBeNull()
    const modif = handleOption(r.op, 'conflict:modify', ctx())
    expect(modif.operation?.meal).toMatchObject({ mealType: 'cena', manualCarbsG: 40 })
    expect(modif.operation?.id).toBe(r.op?.id)
  })
  it('agregar alimentos a una comida de alimentos suma sin preguntar', () => {
    let r = chat(null, 'comí 1 pan integral')
    r = chat(r.op, 'también yogur')
    expect(r.op?.pending?.kind !== 'meal_conflict').toBe(true)
    expect(mealCarbs(r.op!.meal).valueG).toBe(43)
  })
})

describe('correcciones', () => {
  it('«corrige carbohidratos a 65» modifica la operación actual y deja historial', () => {
    let r = chat(null, 'almuerzo de 60')
    r = chat(r.op, 'corrige carbohidratos a 65')
    expect(mealCarbs(r.op!.meal).valueG).toBe(65)
    expect(r.say).toMatch(/60 g → 65 g/)
    expect(r.t.events[0].changes.hdecG).toEqual({ from: 60, to: 65 })
  })
  it('corregir la cantidad de un alimento actualiza el total de forma trazable', () => {
    let r = chat(null, 'comí 2 panes')
    r = chat(r.op, 'cambia los panes a 1')
    expect(mealCarbs(r.op!.meal).valueG).toBe(28)
    expect(r.t.events[0].changes.hdecG).toEqual({ from: 56, to: 28 })
  })
  it('corregir sin operación no inventa nada', () => {
    const r = chat(null, 'corrige carbohidratos a 65')
    expect(r.op).toBeNull()
    expect(r.say).toMatch(/No hay una operación abierta/)
  })
  it('corregir un alimento que no existe lo dice', () => {
    let r = chat(null, 'comí 1 pan integral')
    r = chat(r.op, 'cambia las lentejas a 2')
    expect(r.say).toMatch(/No encontré/)
  })
  it('una glucemia nueva en la misma operación conserva el valor anterior en el historial', () => {
    let r = chat(null, 'glucosa 145')
    at(5)
    r = chat(r.op, 'glucosa 138')
    expect(r.say).toMatch(/145 → 138/)
    expect(r.t.events[0].changes.glucemia).toEqual({ from: 145, to: 138 })
  })
  it('corregir la glucemia conserva la hora de la medición', () => {
    const a = chat(null, 'glucosa 145')
    const hora = a.op!.glucose!.measuredAt
    at(30)
    const b = chat(a.op, 'cambia la glucosa a 150')
    expect(b.op?.glucose).toMatchObject({ valueMgDl: 150, measuredAt: hora })
  })
})

describe('glucemia: reutilización y rango plausible', () => {
  it('propone una glucemia reciente de otra operación y NO la usa sin confirmar', () => {
    const a = chat(null, 'glucosa 145').op!
    at(12)
    const b = chat(null, 'almuerzo de 60', [a])
    expect(b.op?.glucose).toBeNull()
    expect(b.op?.pending?.kind).toBe('reuse_glucose')
    expect(b.say).toMatch(/145 mg\/dL de hace 12 min/)
    const yes = handleOption(b.op, 'yes', ctx([a]))
    expect(yes.operation?.glucose).toMatchObject({ valueMgDl: 145, origin: 'reutilizada', reusedFrom: { operationId: a.id } })
  })
  it('responder «no» continúa sin glucemia y no vuelve a preguntar', () => {
    const a = chat(null, 'glucosa 145').op!
    at(12)
    let b = chat(null, 'almuerzo de 60', [a])
    b = chat(b.op, 'no', [a])
    expect(b.op?.glucose).toBeNull()
    expect(b.op?.glucoseDeclined).toBe(true)
    expect(b.say).toMatch(/sin glucemia/)
    expect(b.op?.pending?.kind).toBe('suggest_close')
  })
  it('una glucemia vieja (fuera de la ventana) no se propone', () => {
    const a = chat(null, 'glucosa 145').op!
    at(180)
    const b = chat(null, 'almuerzo de 60', [a])
    expect(b.op?.pending?.kind).not.toBe('reuse_glucose')
  })
  it('fuera del rango plausible solo advierte, no bloquea', () => {
    const lo = chat(null, 'glucosa 25')
    expect(lo.op?.glucose?.valueMgDl).toBe(25)
    expect(lo.say).toMatch(/fuera del rango plausible/)
    expect(chat(null, 'glucosa 650').say).toMatch(/fuera del rango plausible/)
  })
})

describe('cierre de operaciones', () => {
  it('sugiere cerrar al completarse, pero solo el usuario confirma', () => {
    let r = chat(null, 'glucosa 145 y almuerzo de 60')
    expect(r.op?.pending?.kind).toBe('suggest_close')
    expect(r.op?.status).toBe('open')
    r = chat(r.op, 'sí')
    expect(r.op?.status).toBe('closed')
    expect(r.t.events[0].type).toBe('closed')
  })
  it('si rechaza el cierre no se vuelve a sugerir', () => {
    let r = chat(null, 'glucosa 145 y almuerzo de 60')
    r = chat(r.op, 'no')
    expect(r.op).toMatchObject({ status: 'open', closeDeclined: true, pending: null })
    r = chat(r.op, 'corrige carbohidratos a 65')
    expect(r.op?.pending).toBeNull()
  })
  it('no sugiere cerrar si faltan datos', () => {
    const r = chat(null, 'almuerzo: pan y pollo')
    expect(r.op?.pending?.kind).not.toBe('suggest_close')
  })
  it('se puede cerrar por texto y retomar, conservando el historial', () => {
    let r = chat(null, 'glucosa 145')
    r = chat(r.op, 'cierra la operación')
    expect(r.op?.status).toBe('closed')
    const re = reopenOperation(r.op!, ctx())
    expect(re.operation).toMatchObject({ status: 'open', closedAt: null })
    expect(re.events[0].type).toBe('reopened')
  })
  it('escribir sobre una operación cerrada abre una nueva y no toca la cerrada', () => {
    let a = chat(null, 'glucosa 145')
    a = chat(a.op, 'cierra la operación')
    const b = chat(a.op, 'almuerzo de 60')
    expect(b.t.created).toBe(true)
    expect(b.op?.id).not.toBe(a.op?.id)
    expect(b.say).toMatch(/anterior está cerrada/)
  })
})

describe('ediciones de tarjeta', () => {
  let op: Operation
  beforeEach(() => { op = chat(null, 'comí 2 panes').op! })
  it('cambiar la cantidad actualiza el total y lo registra', () => {
    const id = op.meal!.items[0].id
    const t = applyCardEdit(op, { type: 'itemQuantity', itemId: id, value: 3 }, ctx())
    expect(mealCarbs(t.operation!.meal).valueG).toBe(84)
    expect(t.events[0]).toMatchObject({ source: 'tarjeta', changes: { hdecG: { from: 56, to: 84 } } })
  })
  it('editar el HDEC de un alimento y cambiar el origen manual', () => {
    const id = op.meal!.items[0].id
    let t = applyCardEdit(op, { type: 'itemCarbs', itemId: id, value: 30 }, ctx())
    expect(mealCarbs(t.operation!.meal).valueG).toBe(60)
    t = applyCardEdit(t.operation!, { type: 'manualCarbs', value: 50 }, ctx())
    expect(t.operation?.meal).toMatchObject({ carbsSource: 'manual', manualCarbsG: 50 })
    expect(t.operation?.meal?.items).toHaveLength(1)
  })
  it('agregar y quitar alimentos', () => {
    let t = applyCardEdit(op, { type: 'addFood', foodId: 3 }, ctx())
    expect(mealCarbs(t.operation!.meal).valueG).toBe(71)
    t = applyCardEdit(t.operation!, { type: 'removeItem', itemId: t.operation!.meal!.items[0].id }, ctx())
    expect(mealCarbs(t.operation!.meal).valueG).toBe(15)
  })
  it('valida números y no cambia nada si son inválidos', () => {
    const id = op.meal!.items[0].id
    for (const edit of [
      { type: 'itemQuantity', itemId: id, value: 0 },
      { type: 'itemQuantity', itemId: id, value: Number.NaN },
      { type: 'manualCarbs', value: -5 },
      { type: 'glucoseValue', value: 0 },
    ] as const) {
      const t = applyCardEdit(op, edit, ctx())
      expect(t.error).toBeTruthy()
      expect(t.operation).toBe(op)
      expect(t.events).toEqual([])
    }
  })
  it('la hora de la glucemia es editable pero no puede ser futura', () => {
    const g = chat(null, 'glucosa 145').op!
    const past = new Date(now.getTime() - 20 * 60000).toISOString()
    expect(applyCardEdit(g, { type: 'glucoseTime', value: past }, ctx()).operation?.glucose?.measuredAt).toBe(past)
    expect(applyCardEdit(g, { type: 'glucoseTime', value: new Date(now.getTime() + 3600000).toISOString() }, ctx()).error).toMatch(/futura/)
  })
  it('una operación cerrada no se edita', () => {
    const closed = { ...op, status: 'closed' as const }
    expect(applyCardEdit(closed, { type: 'description', value: 'x' }, ctx()).error).toMatch(/cerrada/)
  })
  it('una operación nueva vacía no tiene HDEC ni glucemia (desconocido, no cero)', () => {
    const o = newOperation(now)
    expect(mealCarbs(o.meal).valueG).toBeNull()
    expect(o.glucose).toBeNull()
  })
})
