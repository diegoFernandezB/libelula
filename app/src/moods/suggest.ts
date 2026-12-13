// suggest.ts — cuándo Libélula puede SUGERIR otro mood. Nunca lo cambia sin tu autorización.
import { CRITICAL_HIGH_MGDL, CRITICAL_LOW_MGDL, MOOD_MAX_SUGGESTIONS_PER_SESSION, MOOD_SUGGESTION_COOLDOWN_HOURS } from '../config/appRules'
import type { MoodId } from './moods'

export type MoodContextKey = 'analysis'

export interface SuggestionState {
  cooldownUntil: Record<string, string> // contexto -> hasta cuándo no volver a sugerir
  suggestedThisSession: number
}

// Texto que indica que el usuario está revisando información extensa o tendencias
const ANALYSIS = /\b(informe|reporte|tendencias?|gr[aá]fic[ao]s?|semana|semanal|mensual|promedios?|comparaci[oó]n|variabilidad)\b/i

export function detectContext(text: string): MoodContextKey | null {
  return ANALYSIS.test(text) ? 'analysis' : null
}

// Ante una alerta crítica se suspenden las sugerencias y se prioriza la lectura directa
export function isCriticalGlucose(value: number | null | undefined): boolean {
  return typeof value === 'number' && (value < CRITICAL_LOW_MGDL || value > CRITICAL_HIGH_MGDL)
}

export interface Suggestion { mood: MoodId; context: MoodContextKey }

export function suggestMood(
  text: string, current: MoodId, state: SuggestionState, now: Date, criticalAlert: boolean,
): Suggestion | null {
  if (criticalAlert) return null
  if (state.suggestedThisSession >= MOOD_MAX_SUGGESTIONS_PER_SESSION) return null
  const context = detectContext(text)
  if (!context) return null
  const until = state.cooldownUntil[context]
  if (until && new Date(until).getTime() > now.getTime()) return null
  const mood: MoodId = 'glik' // revisar información extensa: máxima profundidad analítica
  return mood === current ? null : { mood, context }
}

export function rejectionCooldown(now: Date): string {
  return new Date(now.getTime() + MOOD_SUGGESTION_COOLDOWN_HOURS * 3600000).toISOString()
}
