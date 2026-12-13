// text.ts — utilidades de texto en español.

// Minúsculas y sin tildes (la ñ pasa a n): sirve para comparar sin importar cómo se escribió
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const UNITS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
}
const TENS: Record<string, number> = {
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
}

// «dos» -> 2, «treinta y cinco» -> 35, «uno y medio» -> 1.5, «media» -> 0.5.
// «once» NO se convierte: en Chile es la comida de la tarde.
export function wordsToNumbers(t: string): string {
  return t
    .replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\s+y\s+(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g,
      (_, d: string, u: string) => String(TENS[d] + UNITS[u]))
    .replace(/\b(ciento|cien)\b/g, '100')
    .replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g, (w) => String(TENS[w]))
    .replace(new RegExp(`\\b(${Object.keys(UNITS).join('|')})\\b`, 'g'), (w) => String(UNITS[w]))
    .replace(/(\d+(?:\.\d+)?)\s+y\s+medi[oa]\b/g, (_, n: string) => String(+n + 0.5))
    .replace(/\bmedi[oa]\b/g, '0.5')
}

// Posibles singulares de una palabra: panes -> pan, yogures -> yogur, arroces -> arroz
export function variants(w: string): string[] {
  const out = new Set([w])
  if (w.endsWith('s')) out.add(w.slice(0, -1))
  if (w.endsWith('es')) out.add(w.slice(0, -2))
  if (w.endsWith('ces')) out.add(w.slice(0, -3) + 'z')
  return [...out]
}

// Distancia de edición con transposición: cuántos errores de tipeo separan dos palabras
export function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}
