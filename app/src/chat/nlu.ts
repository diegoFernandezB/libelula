// nlu.ts — interpreta lo que escribe el usuario. Reglas locales y deterministas:
// no usa internet ni IA, así que nada sale del dispositivo.
import { fold, wordsToNumbers } from './text'
import type { Frame, MealType } from './types'

const N = '(\\d+(?:\\.\\d+)?)'
const U = '(?:g|gr|grs|gramos?)'
const CW = '(?:hdec|hc|hidratos? de carbono|hidratos?|carbohidratos?|carbos?)'
const GW = '(?:glucosa|glucemia|azucar|gluc)'
const NOT_CARB = '(?!\\s*(?:g\\b|gr\\b|grs\\b|gramos|hdec|hc\\b|carbo|hidrat))'

// Glucemia: se prueban de la más a la menos específica
const GLUCOSE = [
  new RegExp(`\\b(\\d{2,3})\\s*(?:mg\\s*/?\\s*dl)?\\s*(?:de\\s+)?${GW}\\b`),
  new RegExp(`\\b${GW}\\b\\D{0,25}?(\\d{2,3})(?![\\d.])${NOT_CARB}`),
  /\b(\d{2,3})\s*mg\s*\/?\s*dl\b/,
  /\b(?:me medi|mido|medi|marca|marcaba)\s*(?:en\s+)?(\d{2,3})(?![\d.])/,
]
const CARBS = [
  new RegExp(`\\b${N}\\s*${U}?\\s*(?:de\\s+)?${CW}\\b`),
  new RegExp(`\\b${CW}\\b\\s*(?:de|son|en|=|:|a)?\\s*${N}\\b`),
]
// «almuerzo de 60»: el número cuenta como HDEC solo si no le sigue un alimento («almuerzo con 2 panes»)
const MEAL_NUMBER = new RegExp(
  `\\b(?:desayuno|desayun\\w*|almuerzo|almorz\\w*|almorc\\w*|once|cena|cen(?:ar|are|e|ando)|colacion|merienda)\\b\\s*(?:de|con|:|=)?\\s*${N}\\s*${U}?(?=\\s*(?:$|[,;.]|y\\b|glucosa|glucemia|azucar|mg|hdec|hc\\b|carbo))`,
)
const MEALS: [RegExp, MealType][] = [
  [/\b(?:desayuno|desayun\w*)\b/, 'desayuno'],
  [/\b(?:almuerzo|almorz\w*|almorc\w*)\b/, 'almuerzo'],
  [/\bonce\b/, 'once'],
  [/\b(?:cena|cen(?:ar|are|e|ando))\b/, 'cena'],
  [/\b(?:colacion|colaciones|merienda)\b/, 'colacion'],
]
const EATING = /\b(comi|comer|comere|comiendo|almorce|almorzar|desayune|desayunar|cene|cenar|tome|tomar|voy a|vamos a|plato|menu)\b/
const STOP = new Set([
  'voy', 'vamos', 'a', 'quiero', 'quisiera', 'acabo', 'ya', 'hoy', 'me', 'mi', 'mis', 'tengo', 'tuve', 'comi', 'comer',
  'comere', 'comiendo', 'tome', 'tomar', 'para', 'de', 'del', 'con', 'en', 'el', 'la', 'los', 'las', 'al', 'lo', 'y', 'e',
  'plato', 'menu', 'tambien', 'ademas', 'algo', 'es', 'son', 'esta', 'fue', 'mas', 'poco', 'que', 'por', 'favor',
  'registra', 'registrar', 'anota', 'anotar', 'agrega', 'agregar', 'pon', 'poner', 'almorce', 'desayune', 'cene',
])
const UNIT_WORDS = new Set([
  'rebanada', 'rebanadas', 'pote', 'potes', 'unidad', 'unidades', 'taza', 'tazas', 'cucharada', 'cucharadas', 'cucharadita',
  'cucharaditas', 'porcion', 'porciones', 'vaso', 'vasos', 'trozo', 'trozos', 'pedazo', 'pedazos', 'lata', 'latas',
  'g', 'gr', 'grs', 'gramo', 'gramos', 'mg', 'dl',
])

// Normaliza: sin tildes, decimales con punto, números en palabras como dígitos
export function prep(raw: string): string {
  return wordsToNumbers(fold(raw).replace(/½/g, '0.5').replace(/(\d),(\d)/g, '$1.$2'))
    .replace(/[¿?¡!"]/g, ' ').replace(/\s+/g, ' ').trim()
}

// Quita del texto lo primero que cumpla el patrón y devuelve lo encontrado
function take(t: string, res: RegExp | RegExp[]): [RegExpMatchArray | null, string] {
  for (const re of Array.isArray(res) ? res : [res]) {
    const m = t.match(re)
    if (m && m.index !== undefined) {
      return [m, (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim()]
    }
  }
  return [null, t]
}

export function emptyFrame(): Frame {
  return {
    help: false, newOp: false, close: false, yes: false, no: false, answerGlucose: false, answerCarbs: false,
    foods: [], eating: false, leftover: '',
  }
}

export function parseFrame(raw: string): Frame {
  let t = prep(raw)
  const f = emptyFrame()

  // Respuestas cortas a una pregunta del asistente
  if (/^(si|sip|claro|dale|ok|okey|okay|de acuerdo|confirmo|usala|usalo|esa misma|cierra|cerrar)$/.test(t)) {
    f.yes = true
    f.close = /^(cierra|cerrar)$/.test(t)
    return f
  }
  if (/^(no|nop|nel|mejor no|no gracias|ninguna|cancela|cancelar)$/.test(t)) { f.no = true; return f }
  if (/^(glucemia|glucosa|azucar)$/.test(t)) { f.answerGlucose = true; return f }
  if (/^(carbohidratos?|carbos?|hdec|hc)$/.test(t)) { f.answerCarbs = true; return f }

  if (/\b(ayuda|ayudame|que puedes|que sabes|como funciona|como te uso|que haces)\b/.test(t)) { f.help = true; return f }
  if (/\b(nueva|nuevo|otra|otro)\s+(operacion|comida|medicion|medida|registro)\b|\bempezar de nuevo\b/.test(t)) { f.newOp = true; return f }
  if (/\b(cierra|cerrar|cierre)\s+(esta |la |esto )?(operacion|esto)\b|^eso es todo$/.test(t)) { f.close = true; return f }

  // Correcciones: «corrige carbohidratos a 65», «cambia la glucosa a 150», «cambia los panes a 3»
  if (/\b(corrig\w+|cambi\w+|modific\w+|actualiz\w+|en realidad|me equivoque)\b/.test(t)) {
    const body = t.replace(/\b(corrig\w+|cambi\w+|modific\w+|actualiz\w+|en realidad|me equivoque)\b/g, ' ').replace(/\s+/g, ' ').trim()
    const c = body.match(new RegExp(`\\b${CW}\\b\\D{0,12}?${N}`)) ?? body.match(new RegExp(`${N}\\s*${U}?\\s*(?:de\\s+)?${CW}\\b`))
    if (c) { f.correction = { field: 'carbs', value: +c[1] }; return f }
    const g = body.match(new RegExp(`\\b${GW}\\b\\D{0,12}?(\\d{2,3})(?![\\d.])`))
    if (g) { f.correction = { field: 'glucose', value: +g[1] }; return f }
    const q = body.match(new RegExp(`^(?:(?:los|las|el|la|de|del)\\s+)*([a-z ]+?)\\s+(?:a|por|ahora)\\s+${N}\\s*$`))
    if (q) {
      const query = q[1].split(' ').filter((w) => !STOP.has(w) && !UNIT_WORDS.has(w)).join(' ')
      if (query) { f.correction = { field: 'quantity', value: +q[2], query }; return f }
    }
  }

  f.eating = EATING.test(t)

  // 1) glucemia, 2) carbohidratos explícitos, 3) tipo de comida (y su número)
  let m: RegExpMatchArray | null
  ;[m, t] = take(t, GLUCOSE)
  if (m) f.glucose = +m[1]

  ;[m, t] = take(t, CARBS)
  if (m) f.carbs = +m[1]

  for (const [re, type] of MEALS) if (re.test(t)) { f.mealType = type; break }
  if (f.carbs === undefined) {
    ;[m, t] = take(t, MEAL_NUMBER)
    if (m) f.carbs = +m[1]
  }
  if (f.mealType) for (const [re] of MEALS) t = t.replace(new RegExp(re.source, 'g'), ' ')
  t = t.replace(/\s+/g, ' ').trim()

  // «el pollo tiene 0»: HDEC de un alimento (la decisión final la toma el diálogo)
  const fillerNumber = /^(?:(?:estoy|tengo|marca|me da|dio|di|sali|salio|es|son|fue|en)\s+)+\d/.test(t) // «estoy en 150»
  if (f.glucose === undefined && f.carbs === undefined && !f.mealType && !fillerNumber) {
    const ic = t.match(new RegExp(`^(?:(?:el|la|los|las)\\s+)?([a-z][a-z ]*?)\\s+(?:tiene|tienen|trae|traen|son|es|=|:)?\\s*${N}\\s*${U}?(?:\\s+de\\s+${CW})?$`))
    if (ic) f.itemCarbs = { query: ic[1].replace(/\s+(tiene|tienen|trae|traen|son|es)$/, ''), value: +ic[2] }
  }

  // Número suelto: «145», «60 g», «estoy en 150» (sin decir si es glucemia o carbohidratos)
  const bare = t.replace(/^(?:(?:estoy|tengo|marca|me da|dio|di|sali|salio|es|son|fue|en)\s+)+/, '').match(new RegExp(`^${N}\\s*(${U})?$`))
  if (bare && !f.itemCarbs) {
    f.bare = +bare[1]
    f.bareHasUnit = !!bare[2]
    return f
  }

  // Alimentos: se separa por comas, «y», «con», «más»; cada tramo = cantidad opcional + nombre
  for (const seg of t.split(/\s*(?:,|;|\+|\by\b|\bmas\b|\bcon\b)\s*/)) {
    const tokens = seg.split(' ').filter(Boolean)
    const qty = tokens.find((w) => /^\d+(?:\.\d+)?$/.test(w))
    const names = tokens.filter((w) => !/^\d/.test(w) && !STOP.has(w) && !UNIT_WORDS.has(w))
    if (names.length) f.foods.push({ query: names.join(' '), quantity: qty ? +qty : 1 })
  }
  f.leftover = t
  return f
}
