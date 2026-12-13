// dialog.ts — decide qué hacer con cada mensaje. Funciones puras: reciben el estado y devuelven
// el estado nuevo, las respuestas y los eventos de historial. No guardan nada ni usan internet.
import type { FoodItem } from '../types'
import { findInItems, matchFood } from './foods'
import { fmtG, hasMealData, mealCarbs, titleOf } from './meal'
import { emptyFrame, parseFrame } from './nlu'
import type { Frame, GlucoseReading, Meal, MealItem, MealType, Operation, PendingQuestion, Reply, ReplyOption } from './types'
import { MEAL_LABEL } from './types'

export const REUSE_WINDOW_MIN = 60 // solo para PROPONER reutilizar una glucemia; ajustable. No es un parámetro clínico
export const PLAUSIBLE = { min: 30, max: 600 } // fuera de este rango solo se advierte, no se bloquea

export interface Ctx {
  now: Date
  foods: FoodItem[]
  others: Operation[] // las demás operaciones (para proponer reutilizar datos)
  reuseWindowMin?: number
}
export interface DraftEvent {
  type: string
  source: 'chat' | 'tarjeta' | 'sistema'
  changes: Record<string, { from: unknown; to: unknown }>
  note?: string
}
export interface Turn {
  operation: Operation | null
  extra: Operation[] // otras operaciones que también cambiaron y hay que guardar
  replies: Reply[]
  events: DraftEvent[]
  created: boolean
  error?: string
}

export const HELP: Reply = {
  text: 'Puedo registrar glucemias y comidas. Por ejemplo:\n• «mi glucosa está en 145»\n• «almuerzo de 60»\n• «tengo 60 carbohidratos»\n• «dos panes» o «arroz, pollo y ensalada»\n• «corrige carbohidratos a 65»\nAún no calculo insulina.',
}
export const GREETING: Reply = {
  text: 'Hola. Cuéntame qué quieres registrar: una glucemia o una comida. Escribe «ayuda» para ver ejemplos.',
  options: [{ id: 'start:glucose', label: 'Glucemia' }, { id: 'start:meal', label: 'Comida' }],
}
const START_OPTIONS: ReplyOption[] = [{ id: 'start:glucose', label: 'Glucemia' }, { id: 'start:meal', label: 'Comida' }]

const uid = () => crypto.randomUUID()
const emptyMeal = (): Meal => ({ mealType: null, description: '', carbsSource: 'items', manualCarbsG: null, items: [] })

export function newOperation(now: Date): Operation {
  const at = now.toISOString()
  return {
    id: uid(), title: 'Operación nueva', status: 'open', meal: null, glucose: null, glucoseDeclined: false,
    closeDeclined: false, pending: null, createdAt: at, updatedAt: at, closedAt: null,
  }
}

// ---------- Historial: foto del estado antes y después, y diferencia ----------
function snap(op: Operation | null): Record<string, unknown> {
  if (!op) return {}
  const s: Record<string, unknown> = { estado: op.status }
  if (op.meal) {
    const c = mealCarbs(op.meal)
    s.tipoComida = op.meal.mealType
    s.descripcion = op.meal.description
    s.origenHdeC = op.meal.carbsSource
    s.hdecG = c.valueG
    for (const it of op.meal.items) {
      s[`alimento:${it.name}:cantidad`] = it.quantity
      s[`alimento:${it.name}:hdecPorPorcion`] = it.carbsPerPortion
    }
  }
  s.glucemia = op.glucose?.valueMgDl ?? null
  s.glucemiaHora = op.glucose?.measuredAt ?? null
  return s
}
function diffSnap(a: Record<string, unknown>, b: Record<string, unknown>) {
  const out: Record<string, { from: unknown; to: unknown }> = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const from = a[k] ?? null
    const to = b[k] ?? null
    if (JSON.stringify(from) !== JSON.stringify(to)) out[k] = { from, to }
  }
  return out
}

function finish(before: Operation | null, after: Operation, replies: Reply[], ctx: Ctx,
  source: DraftEvent['source'], type?: string, note?: string, extra: Operation[] = []): Turn {
  after.title = titleOf(after)
  after.updatedAt = ctx.now.toISOString()
  const changes = diffSnap(snap(before), snap(after))
  const events: DraftEvent[] = []
  if (!before) events.push({ type: 'created', source, changes, note })
  else if (Object.keys(changes).length) events.push({ type: type ?? 'updated', source, changes, note })
  return { operation: after, extra, replies: replies.filter((r) => r.text.trim()), events, created: !before }
}
const plain = (op: Operation | null, replies: Reply[]): Turn => ({ operation: op, extra: [], replies, events: [], created: false })

// ---------- Preguntas pendientes ----------
export function questionReply(p: PendingQuestion): Reply {
  switch (p.kind) {
    case 'ambiguous_number':
      return {
        text: `¿${p.value}${p.hasUnit ? ' g' : ''} es una glucemia (mg/dL) o son carbohidratos (g)?`,
        options: [{ id: 'num:glucose', label: 'Glucemia' }, { id: 'num:carbs', label: 'Carbohidratos' }, { id: 'cancel', label: 'Cancelar' }],
      }
    case 'awaiting_meal_content':
      return { text: '¿Cuántos gramos de carbohidratos tiene, o qué alimentos incluye?', options: [{ id: 'cancel', label: 'Cancelar' }] }
    case 'awaiting_glucose':
      return { text: '¿Cuál es tu glucemia en mg/dL?', options: [{ id: 'cancel', label: 'Cancelar' }] }
    case 'meal_conflict':
      return {
        text: 'Esta operación ya tiene una comida. ¿Modifico esa comida o abro una operación nueva?',
        options: [{ id: 'conflict:modify', label: 'Modificar esta' }, { id: 'conflict:new', label: 'Operación nueva' }],
      }
    case 'choose_food':
      return {
        text: `«${p.query}» puede ser más de un alimento de tu lista. ¿Cuál es?`,
        options: [...p.options.map((o) => ({ id: `food:${o.foodId}`, label: o.name })), { id: 'food:none', label: 'Otro (dejar pendiente)' }],
      }
    case 'reuse_glucose':
      return {
        text: `Encontré una glucemia de ${p.reading.valueMgDl} mg/dL de hace ${p.ageMin} min (operación «${p.fromTitle}»). ¿La uso en esta operación?`,
        options: [{ id: 'yes', label: 'Usar esta glucemia' }, { id: 'no', label: 'No usar' }],
      }
    case 'suggest_close':
      return {
        text: 'Esta operación parece completa. ¿La cierro? Podrás retomarla cuando quieras.',
        options: [{ id: 'yes', label: 'Cerrar operación' }, { id: 'no', label: 'Seguir trabajando' }],
      }
  }
}

// ---------- Seguimiento tras cada cambio: preguntar lo que falta, proponer, sugerir cierre ----------
function recentGlucose(ctx: Ctx) {
  const win = ctx.reuseWindowMin ?? REUSE_WINDOW_MIN
  let best: { op: Operation; reading: GlucoseReading; ageMin: number } | null = null
  for (const o of ctx.others) {
    if (!o.glucose) continue
    const ageMin = Math.round((ctx.now.getTime() - new Date(o.glucose.measuredAt).getTime()) / 60000)
    if (ageMin < 0 || ageMin > win) continue
    if (!best || ageMin < best.ageMin) best = { op: o, reading: o.glucose, ageMin }
  }
  return best
}

function followUps(op: Operation, ctx: Ctx, replies: Reply[]) {
  if (op.status !== 'open' || op.pending) return
  const m = op.meal
  if (m && !hasMealData(m)) {
    op.pending = { kind: 'awaiting_meal_content' }
    replies.push(questionReply(op.pending))
    return
  }
  // Nunca se reutiliza una glucemia sin preguntar
  if (m && !op.glucose && !op.glucoseDeclined) {
    const r = recentGlucose(ctx)
    if (r) {
      op.pending = { kind: 'reuse_glucose', fromOperationId: r.op.id, fromTitle: r.op.title, reading: r.reading, ageMin: r.ageMin }
      replies.push(questionReply(op.pending))
      return
    }
  }
  // Cierre: solo se sugiere; lo confirma el usuario
  if (m && mealCarbs(m).complete && (op.glucose || op.glucoseDeclined) && !op.closeDeclined) {
    op.pending = { kind: 'suggest_close' }
    replies.push(questionReply(op.pending))
  }
}

// ---------- Resumen legible de la comida ----------
function describeMeal(meal: Meal): string[] {
  const c = mealCarbs(meal)
  const lines: string[] = []
  const label = meal.mealType ? MEAL_LABEL[meal.mealType] : 'Comida'
  if (meal.carbsSource === 'manual') {
    lines.push(c.valueG !== null ? `${label}: ${fmtG(c.valueG)} g de HDEC (ingresado por ti).` : `${label} registrada.`)
  }
  for (const it of meal.items) {
    lines.push(it.carbsPerPortion === null
      ? `• ${it.name} ×${fmtG(it.quantity)}: sin HDEC (pendiente de verificar)`
      : `• ${it.name} ×${fmtG(it.quantity)} (${it.portionLabel}, ${fmtG(it.carbsPerPortion)} g c/u) = ${fmtG(it.carbsPerPortion * it.quantity)} g`)
  }
  if (meal.carbsSource === 'items' && meal.items.length) {
    if (c.complete && c.valueG !== null) lines.push(`${label}: total ${fmtG(c.valueG)} g de HDEC.`)
    else lines.push(`Total parcial: ${fmtG(c.partialG)} g. Faltan: ${c.missing.join(', ')}. Indica su HDEC (por ejemplo «el ${c.missing[0]} tiene 0») o edítalo en la tarjeta.`)
  } else if (meal.carbsSource === 'items' && meal.mealType) {
    lines.push(`${label} registrada.`)
  }
  return lines
}

function pushItem(meal: Meal, food: FoodItem | null, name: string, quantity: number) {
  const existing = food
    ? meal.items.find((i) => i.foodId === food.id)
    : meal.items.find((i) => i.foodId === null && i.name.toLowerCase() === name.toLowerCase())
  if (existing) { existing.quantity += quantity; return }
  const item: MealItem = food
    ? { id: uid(), name: food.name, quantity, portionLabel: food.portion, carbsPerPortion: food.carbs ?? null, status: food.status, origin: 'catalog', foodId: food.id }
    : { id: uid(), name, quantity, portionLabel: 'porción', carbsPerPortion: null, status: 'pending', origin: 'manual', foodId: null }
  meal.items.push(item)
}

function setGlucose(op: Operation, value: number, ctx: Ctx, notes: string[]) {
  const prev = op.glucose?.valueMgDl
  op.glucose = { valueMgDl: value, measuredAt: ctx.now.toISOString(), origin: 'manual' }
  op.glucoseDeclined = false
  notes.push(prev !== undefined && prev !== value
    ? `Glucemia actualizada: ${prev} → ${value} mg/dL (el valor anterior queda en el historial).`
    : `Glucemia ${value} mg/dL registrada.`)
  if (value < PLAUSIBLE.min || value > PLAUSIBLE.max) {
    notes.push(`⚠ ${value} mg/dL está fuera del rango plausible (${PLAUSIBLE.min}–${PLAUSIBLE.max}). Revisa la medición.`)
  }
}

function applyMeal(op: Operation, f: Frame, useFoods: boolean, ctx: Ctx, notes: string[]) {
  const meal = op.meal ?? emptyMeal()
  op.meal = meal
  if (f.mealType) meal.mealType = f.mealType
  if (f.carbs !== undefined) { meal.carbsSource = 'manual'; meal.manualCarbsG = f.carbs }

  let added = 0
  const waiting: string[] = []
  if (useFoods) {
    for (let i = 0; i < f.foods.length; i++) {
      const m = f.foods[i]
      const match = matchFood(m.query, ctx.foods)
      if (match.kind === 'many') {
        op.pending = { kind: 'choose_food', query: m.query, quantity: m.quantity, options: match.foods.map((x) => ({ foodId: x.id, name: x.name })) }
        waiting.push(...f.foods.slice(i + 1).map((x) => x.query))
        break
      }
      if (match.kind === 'one') {
        pushItem(meal, match.food, match.food.name, m.quantity)
        if (match.fuzzy) notes.push(`Entendí «${m.query}» como «${match.food.name}».`)
        else notes.push(`Usé la porción de tu lista para «${match.food.name}»: ${match.food.portion}. Revisa la cantidad.`)
      } else {
        pushItem(meal, null, m.query, m.quantity)
      }
      added++
    }
  }
  if (added > 0 && f.carbs === undefined) meal.carbsSource = 'items'
  if (added > 0 && f.carbs !== undefined) notes.push(`Usé los ${fmtG(f.carbs)} g que indicaste; los alimentos quedan asociados. Puedes cambiar el origen en la tarjeta.`)
  notes.push(...describeMeal(meal))
  if (waiting.length) notes.push(`Cuando elijas, dime también: ${waiting.join(', ')}.`)
}

// ---------- Cierre, apertura y reapertura ----------
function closeOp(current: Operation | null, ctx: Ctx): Turn {
  if (!current || current.status !== 'open') return plain(current, [{ text: 'No hay una operación abierta para cerrar.' }])
  const op = structuredClone(current)
  op.status = 'closed'
  op.closedAt = ctx.now.toISOString()
  op.pending = null
  return finish(current, op, [{ text: 'Operación cerrada. Queda en tu historial y puedes retomarla desde «Operaciones».' }], ctx, 'chat', 'closed')
}

// Cierra una operación concreta desde la lista de operaciones
export const closeOperation = (op: Operation, ctx: Ctx): Turn => closeOp(op, ctx)

export function reopenOperation(current: Operation, ctx: Ctx): Turn {
  if (current.status !== 'closed') return plain(current, [])
  const op = structuredClone(current)
  op.status = 'open'
  op.closedAt = null
  op.closeDeclined = true // no volver a sugerir el cierre inmediatamente
  return finish(current, op, [{ text: 'Retomé la operación. Puedes seguir agregando o corrigiendo datos.' }], ctx, 'sistema', 'reopened')
}

function startOperation(current: Operation | null, ctx: Ctx): Turn {
  if (current && current.status === 'open' && !current.meal && !current.glucose) {
    return plain(current, [{ text: 'Ya tienes una operación vacía abierta. ¿Qué quieres registrar?', options: START_OPTIONS }])
  }
  const op = newOperation(ctx.now)
  return finish(null, op, [{ text: 'Listo, abrí una operación nueva. ¿Qué quieres registrar?', options: START_OPTIONS }], ctx, 'chat')
}

// ---------- Correcciones ----------
function applyCorrection(current: Operation | null, corr: NonNullable<Frame['correction']>, ctx: Ctx): Turn {
  if (!current || current.status !== 'open') {
    return plain(current, [{ text: 'No hay una operación abierta para corregir. Cuéntame qué quieres registrar.' }])
  }
  const op = structuredClone(current)
  op.pending = null
  const notes: string[] = []
  if (corr.field === 'carbs') {
    const before = mealCarbs(op.meal).valueG
    const meal = op.meal ?? emptyMeal()
    op.meal = meal
    meal.carbsSource = 'manual'
    meal.manualCarbsG = corr.value
    notes.push(`Corregido: HDEC ${before === null ? 'sin dato' : fmtG(before) + ' g'} → ${fmtG(corr.value)} g.`)
    if (meal.items.length) notes.push('El origen del dato pasó a «manual»; los alimentos siguen asociados.')
  } else if (corr.field === 'glucose') {
    if (!(corr.value > 0)) return plain(current, [{ text: 'La glucemia debe ser mayor que 0.' }])
    setGlucose(op, corr.value, ctx, notes)
    if (current.glucose) op.glucose!.measuredAt = current.glucose.measuredAt // se conserva la hora de la medición
  } else {
    const items = op.meal?.items ?? []
    const found = findInItems(items, corr.query ?? '')
    if (found.length === 0) return plain(current, [{ text: `No encontré «${corr.query}» en esta comida.` }])
    if (found.length > 1) return plain(current, [{ text: `«${corr.query}» coincide con más de un alimento: ${found.map((i) => i.name).join(', ')}. Sé más específico.` }])
    if (!(corr.value > 0)) return plain(current, [{ text: 'La cantidad debe ser mayor que 0.' }])
    const it = found[0]
    notes.push(`Corregido: ${it.name} ×${fmtG(it.quantity)} → ×${fmtG(corr.value)}.`)
    it.quantity = corr.value
    op.meal!.carbsSource = 'items'
    notes.push(...describeMeal(op.meal!).slice(-1))
  }
  const replies: Reply[] = [{ text: notes.join('\n') }]
  followUps(op, ctx, replies)
  return finish(current, op, replies, ctx, 'chat')
}

function applyItemCarbs(current: Operation, ic: NonNullable<Frame['itemCarbs']>, ctx: Ctx): Turn | null {
  if (!current.meal || current.status !== 'open') return null
  const found = findInItems(current.meal.items, ic.query)
  if (found.length !== 1) return null
  const op = structuredClone(current)
  op.pending = null
  const it = op.meal!.items.find((i) => i.id === found[0].id)!
  it.carbsPerPortion = ic.value
  it.status = 'confirmed'
  it.origin = 'manual'
  op.meal!.carbsSource = 'items'
  const notes = [`Guardé ${fmtG(ic.value)} g de HDEC por porción para «${it.name}» (×${fmtG(it.quantity)}).`, ...describeMeal(op.meal!).slice(-1)]
  const replies: Reply[] = [{ text: notes.join('\n') }]
  followUps(op, ctx, replies)
  return finish(current, op, replies, ctx, 'chat')
}

// ---------- Respuestas a una pregunta pendiente ----------
export function handleOption(current: Operation | null, id: string, ctx: Ctx): Turn {
  if (id === 'help') return plain(current, [HELP])
  if (id === 'start:meal' || id === 'start:glucose') {
    const reuse = current && current.status === 'open' && !current.meal && !current.glucose
    const base = reuse ? current : null
    const op = base ? structuredClone(base) : newOperation(ctx.now)
    if (id === 'start:meal') { op.meal = op.meal ?? emptyMeal(); op.pending = { kind: 'awaiting_meal_content' } }
    else op.pending = { kind: 'awaiting_glucose' }
    return finish(base, op, [questionReply(op.pending)], ctx, 'chat')
  }
  if (!current?.pending) return plain(current, [{ text: 'Esa opción ya no está disponible.' }])
  const p = current.pending
  const cleared = structuredClone(current)
  cleared.pending = null

  if (id === 'cancel') return finish(current, cleared, [{ text: 'Listo, no registré nada.' }], ctx, 'chat')

  switch (p.kind) {
    case 'ambiguous_number': {
      if (id === 'num:glucose') return applyFrame(cleared, { ...blank(), glucose: p.value }, ctx, true)
      if (id === 'num:carbs') return applyFrame(cleared, { ...blank(), carbs: p.value }, ctx, true)
      break
    }
    case 'meal_conflict': {
      if (id === 'conflict:modify') return applyFrame(cleared, p.frame, ctx, true)
      if (id === 'conflict:new') {
        const turn = applyFrame(null, p.frame, ctx, true)
        // la operación anterior solo cambia por quitarle la pregunta pendiente
        return { ...turn, extra: [...turn.extra, cleared] }
      }
      break
    }
    case 'choose_food': {
      const meal = cleared.meal ?? emptyMeal()
      cleared.meal = meal
      const notes: string[] = []
      if (id === 'food:none') pushItem(meal, null, p.query, p.quantity)
      else {
        const food = ctx.foods.find((x) => `food:${x.id}` === id)
        if (!food) break
        pushItem(meal, food, food.name, p.quantity)
        notes.push(`Usé la porción de tu lista para «${food.name}»: ${food.portion}. Revisa la cantidad.`)
      }
      if (meal.manualCarbsG === null || meal.carbsSource === 'items') meal.carbsSource = 'items'
      notes.push(...describeMeal(meal))
      const replies: Reply[] = [{ text: notes.join('\n') }]
      followUps(cleared, ctx, replies)
      return finish(current, cleared, replies, ctx, 'chat')
    }
    case 'reuse_glucose': {
      if (id === 'yes') {
        cleared.glucose = { ...p.reading, origin: 'reutilizada', reusedFrom: { operationId: p.fromOperationId, measuredAt: p.reading.measuredAt } }
        const replies: Reply[] = [{ text: `Usé la glucemia de ${p.reading.valueMgDl} mg/dL tomada hace ${p.ageMin} min. Queda marcada como reutilizada.` }]
        followUps(cleared, ctx, replies)
        return finish(current, cleared, replies, ctx, 'chat', 'updated', 'Glucemia reutilizada con confirmación del usuario')
      }
      if (id === 'no') {
        cleared.glucoseDeclined = true
        const replies: Reply[] = [{ text: 'Continúo sin glucemia en esta operación.' }]
        followUps(cleared, ctx, replies)
        return finish(current, cleared, replies, ctx, 'chat')
      }
      break
    }
    case 'suggest_close': {
      if (id === 'yes') return closeOp(cleared, ctx)
      if (id === 'no') {
        cleared.closeDeclined = true
        return finish(current, cleared, [{ text: 'Seguimos. La operación sigue abierta.' }], ctx, 'chat')
      }
      break
    }
    default:
      break
  }
  return plain(current, [questionReply(p)])
}

const blank = (): Frame => emptyFrame()

function tryResolvePending(op: Operation, f: Frame, ctx: Ctx): Turn | null {
  const p = op.pending!
  switch (p.kind) {
    case 'reuse_glucose':
    case 'suggest_close':
      if (f.yes) return handleOption(op, 'yes', ctx)
      if (f.no) return handleOption(op, 'no', ctx)
      break
    case 'ambiguous_number':
      if (f.answerGlucose) return handleOption(op, 'num:glucose', ctx)
      if (f.answerCarbs) return handleOption(op, 'num:carbs', ctx)
      if (f.no) return handleOption(op, 'cancel', ctx)
      break
    case 'awaiting_meal_content':
      if (f.no) return handleOption(op, 'cancel', ctx)
      if (f.bare !== undefined) return applyFrame({ ...structuredClone(op), pending: null }, { ...blank(), carbs: f.bare }, ctx, true)
      return null
    case 'awaiting_glucose':
      if (f.no) return handleOption(op, 'cancel', ctx)
      if (f.bare !== undefined) return applyFrame({ ...structuredClone(op), pending: null }, { ...blank(), glucose: f.bare }, ctx, true)
      return null
    default:
      if (f.no) return handleOption(op, 'cancel', ctx)
  }
  // Respondió sí/no a algo que no era sí/no: se repite la pregunta
  if (f.yes || f.no || f.answerGlucose || f.answerCarbs) return plain(op, [questionReply(p)])
  return null // siguió con otra cosa: la pregunta se descarta
}

// ---------- Aplicar un mensaje ya interpretado ----------
function applyFrame(current: Operation | null, f: Frame, ctx: Ctx, bypassConflict = false): Turn {
  if (f.help) return plain(current, [HELP])
  if (f.newOp) return startOperation(current, ctx)
  if (f.close) return closeOp(current, ctx)

  const awaitingMeal = current?.pending?.kind === 'awaiting_meal_content'
  if (current?.pending) {
    const r = tryResolvePending(current, f, ctx)
    if (r) return r
    current = { ...structuredClone(current), pending: null }
  }
  if (f.correction) return applyCorrection(current, f.correction, ctx)
  if (f.itemCarbs && current) {
    const r = applyItemCarbs(current, f.itemCarbs, ctx)
    if (r) return r
  }

  // Número suelto: no se adivina si es glucemia o carbohidratos
  if (f.bare !== undefined) {
    const p: PendingQuestion = { kind: 'ambiguous_number', value: f.bare, hasUnit: !!f.bareHasUnit }
    const op = current && current.status === 'open' ? structuredClone(current) : newOperation(ctx.now)
    op.pending = p
    return finish(current && current.status === 'open' ? current : null, op, [questionReply(p)], ctx, 'chat')
  }

  const useFoods = f.foods.length > 0 &&
    (!!f.mealType || f.eating || awaitingMeal || f.foods.some((x) => matchFood(x.query, ctx.foods).kind !== 'none'))
  const mealIntent = f.mealType !== undefined || f.carbs !== undefined || useFoods
  const glucoseIntent = f.glucose !== undefined
  if (!mealIntent && !glucoseIntent) {
    return plain(current, [{
      text: 'No estoy seguro de qué quieres registrar. ¿Es una glucemia o una comida? También puedes escribir «ayuda».',
      options: [...START_OPTIONS, { id: 'help', label: 'Ver ayuda' }],
    }])
  }

  const note = current && current.status === 'closed' ? 'La operación anterior está cerrada; abrí una nueva.' : ''
  const base = current && current.status === 'open' ? current : null

  // Una comida nueva sobre una que ya tiene datos: se pregunta, no se mezcla en silencio
  if (!bypassConflict && base && mealIntent && hasMealData(base.meal)) {
    const onlyAddingFoods = f.mealType === undefined && f.carbs === undefined && base.meal!.carbsSource === 'items'
    if (!onlyAddingFoods) {
      const op = structuredClone(base)
      op.pending = { kind: 'meal_conflict', frame: f }
      return finish(base, op, [questionReply(op.pending)], ctx, 'chat')
    }
  }

  const op = base ? structuredClone(base) : newOperation(ctx.now)
  const notes: string[] = note ? [note] : []
  if (glucoseIntent) setGlucose(op, f.glucose!, ctx, notes)
  if (mealIntent) applyMeal(op, f, useFoods, ctx, notes)
  const replies: Reply[] = [{ text: notes.join('\n') }]
  if (op.pending) replies.push(questionReply(op.pending)) // p. ej. «¿cuál pan?»
  followUps(op, ctx, replies)
  return finish(base, op, replies, ctx, 'chat')
}

export function handleText(current: Operation | null, text: string, ctx: Ctx): Turn {
  return applyFrame(current, parseFrame(text), ctx)
}

// ---------- Ediciones hechas desde las tarjetas ----------
export type CardEdit =
  | { type: 'mealType'; value: MealType | null }
  | { type: 'description'; value: string }
  | { type: 'carbsSource'; value: 'manual' | 'items' }
  | { type: 'manualCarbs'; value: number | null }
  | { type: 'itemQuantity'; itemId: string; value: number }
  | { type: 'itemCarbs'; itemId: string; value: number | null }
  | { type: 'removeItem'; itemId: string }
  | { type: 'addFood'; foodId: number }
  | { type: 'glucoseValue'; value: number | null }
  | { type: 'glucoseTime'; value: string }

const fail = (op: Operation, error: string): Turn => ({ ...plain(op, []), error })

export function applyCardEdit(current: Operation, edit: CardEdit, ctx: Ctx): Turn {
  if (current.status !== 'open') return fail(current, 'La operación está cerrada. Retómala para editarla.')
  const op = structuredClone(current)
  const meal = op.meal ?? emptyMeal()
  const num = (v: unknown, min: number, label: string) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? null : `${label} no es válido`)
  let err: string | null = null

  switch (edit.type) {
    case 'mealType': meal.mealType = edit.value; op.meal = meal; break
    case 'description': meal.description = edit.value.trim().slice(0, 200); op.meal = meal; break
    case 'carbsSource': meal.carbsSource = edit.value; op.meal = meal; break
    case 'manualCarbs':
      if (edit.value !== null && (err = num(edit.value, 0, 'El valor de HDEC'))) break
      meal.manualCarbsG = edit.value; meal.carbsSource = 'manual'; op.meal = meal; break
    case 'itemQuantity': {
      const it = meal.items.find((i) => i.id === edit.itemId)
      if (!it) { err = 'Alimento no encontrado'; break }
      if ((err = num(edit.value, 0.01, 'La cantidad'))) break
      it.quantity = edit.value; meal.carbsSource = 'items'; break
    }
    case 'itemCarbs': {
      const it = meal.items.find((i) => i.id === edit.itemId)
      if (!it) { err = 'Alimento no encontrado'; break }
      if (edit.value !== null && (err = num(edit.value, 0, 'El valor de HDEC'))) break
      it.carbsPerPortion = edit.value
      it.status = edit.value === null ? 'pending' : 'confirmed'
      it.origin = 'manual'
      meal.carbsSource = 'items'
      break
    }
    case 'removeItem':
      meal.items = meal.items.filter((i) => i.id !== edit.itemId); meal.carbsSource = 'items'; break
    case 'addFood': {
      const food = ctx.foods.find((x) => x.id === edit.foodId)
      if (!food) { err = 'Alimento no encontrado'; break }
      pushItem(meal, food, food.name, 1); meal.carbsSource = 'items'; op.meal = meal; break
    }
    case 'glucoseValue':
      if (edit.value === null) { op.glucose = null; break }
      if ((err = num(edit.value, 0.01, 'La glucemia'))) break
      op.glucose = { valueMgDl: edit.value, measuredAt: op.glucose?.measuredAt ?? ctx.now.toISOString(), origin: 'manual' }
      op.glucoseDeclined = false
      break
    case 'glucoseTime': {
      const t = new Date(edit.value)
      if (Number.isNaN(t.getTime())) { err = 'La fecha y hora no son válidas'; break }
      if (t.getTime() > ctx.now.getTime() + 60000) { err = 'La hora de la medición no puede ser futura'; break }
      if (!op.glucose) { err = 'Primero ingresa la glucemia'; break }
      op.glucose = { ...op.glucose, measuredAt: t.toISOString() }
      break
    }
  }
  if (err) return fail(current, err)
  if (op.pending?.kind === 'awaiting_meal_content' && hasMealData(op.meal)) op.pending = null
  if (op.pending?.kind === 'awaiting_glucose' && op.glucose) op.pending = null
  return finish(current, op, [], ctx, 'tarjeta')
}
