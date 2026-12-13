import { describe, expect, it } from 'vitest'
import { parseFrame, prep } from './nlu'

describe('prep', () => {
  it('normaliza tildes, decimales y números en palabras', () => {
    expect(prep('Tengo sesenta carbohidratos')).toBe('tengo 60 carbohidratos')
    expect(prep('treinta y cinco')).toBe('35')
    expect(prep('uno y medio')).toBe('1.5')
    expect(prep('1,5 panes')).toBe('1.5 panes')
  })
  it('«once» sigue siendo la comida, no el número 11', () => {
    expect(prep('once de 60')).toBe('once de 60')
  })
})

describe('parseFrame: ejemplos del documento maestro', () => {
  it('«Almuerzo de 60» -> comida con 60 g', () => {
    const f = parseFrame('Almuerzo de 60')
    expect(f).toMatchObject({ mealType: 'almuerzo', carbs: 60 })
    expect(f.glucose).toBeUndefined()
  })
  it('«Tengo 60 carbohidratos» -> HDEC manuales', () => {
    const f = parseFrame('Tengo 60 carbohidratos')
    expect(f.carbs).toBe(60)
    expect(f.mealType).toBeUndefined()
    expect(f.foods).toEqual([])
  })
  it('«Dos panes» -> alimento y cantidad', () => {
    expect(parseFrame('Dos panes').foods).toEqual([{ query: 'panes', quantity: 2 }])
  })
  it('«Arroz, pollo y ensalada» -> varios alimentos', () => {
    expect(parseFrame('Arroz, pollo y ensalada').foods.map((x) => x.query)).toEqual(['arroz', 'pollo', 'ensalada'])
  })
  it('«Mi glucosa está en 145» -> glucemia', () => {
    const f = parseFrame('Mi glucosa está en 145')
    expect(f.glucose).toBe(145)
    expect(f.carbs).toBeUndefined()
  })
  it('«Corrige carbohidratos a 65» -> corrección', () => {
    expect(parseFrame('Corrige carbohidratos a 65').correction).toEqual({ field: 'carbs', value: 65 })
  })
})

describe('parseFrame: variantes', () => {
  it('glucemia con distintas formas', () => {
    expect(parseFrame('145 de glucosa').glucose).toBe(145)
    expect(parseFrame('glucemia: 98').glucose).toBe(98)
    expect(parseFrame('me medí 132').glucose).toBe(132)
    expect(parseFrame('180 mg/dl').glucose).toBe(180)
  })
  it('glucemia y carbohidratos en el mismo mensaje, en cualquier orden', () => {
    const a = parseFrame('glucosa 145 y 60 carbohidratos')
    expect([a.glucose, a.carbs]).toEqual([145, 60])
    const b = parseFrame('145 de glucosa y 60 carbohidratos')
    expect([b.glucose, b.carbs]).toEqual([145, 60])
    const c = parseFrame('tengo 60 carbos, glucemia en 145')
    expect([c.glucose, c.carbs]).toEqual([145, 60])
  })
  it('una glucemia sin valor no toma los carbohidratos como glucemia', () => {
    const f = parseFrame('glucosa y 60 carbohidratos')
    expect(f.glucose).toBeUndefined()
    expect(f.carbs).toBe(60)
  })
  it('«almuerzo con 2 panes» NO toma el 2 como carbohidratos', () => {
    const f = parseFrame('almuerzo con 2 panes')
    expect(f.mealType).toBe('almuerzo')
    expect(f.carbs).toBeUndefined()
    expect(f.foods).toEqual([{ query: 'panes', quantity: 2 }])
  })
  it('«once de 60» y «cena 40 g»', () => {
    expect(parseFrame('once de 60')).toMatchObject({ mealType: 'once', carbs: 60 })
    expect(parseFrame('cena 40 g')).toMatchObject({ mealType: 'cena', carbs: 40 })
  })
  it('números en palabras', () => {
    expect(parseFrame('almuerzo de sesenta').carbs).toBe(60)
    expect(parseFrame('tengo cuarenta y cinco carbohidratos').carbs).toBe(45)
  })
  it('número suelto es ambiguo', () => {
    expect(parseFrame('145')).toMatchObject({ bare: 145, bareHasUnit: false })
    expect(parseFrame('60 g')).toMatchObject({ bare: 60, bareHasUnit: true })
  })
  it('«estoy en 150» es un número suelto, no se adivina', () => {
    expect(parseFrame('estoy en 150')).toMatchObject({ bare: 150, bareHasUnit: false })
  })
  it('futuro y otras formas de las comidas', () => {
    expect(parseFrame('cenaré 40 g')).toMatchObject({ mealType: 'cena', carbs: 40 })
    expect(parseFrame('voy a desayunar').mealType).toBe('desayuno')
  })
  it('respuestas cortas', () => {
    expect(parseFrame('sí').yes).toBe(true)
    expect(parseFrame('No').no).toBe(true)
    expect(parseFrame('glucemia').answerGlucose).toBe(true)
    expect(parseFrame('"carbohidratos"').answerCarbs).toBe(true)
    expect(parseFrame('no tengo 60 carbos').no).toBe(false)
  })
  it('ayuda, nueva operación y cierre', () => {
    expect(parseFrame('ayuda').help).toBe(true)
    expect(parseFrame('nueva comida').newOp).toBe(true)
    expect(parseFrame('cierra la operación').close).toBe(true)
  })
  it('correcciones de glucemia y de cantidad', () => {
    expect(parseFrame('cambia la glucosa a 150').correction).toEqual({ field: 'glucose', value: 150 })
    expect(parseFrame('cambia los panes a 3').correction).toEqual({ field: 'quantity', value: 3, query: 'panes' })
  })
  it('«el pollo tiene 0»', () => {
    expect(parseFrame('el pollo tiene 0').itemCarbs).toEqual({ query: 'pollo', value: 0 })
  })
  it('verbos de comer', () => {
    expect(parseFrame('voy a comer lentejas').eating).toBe(true)
  })
})
