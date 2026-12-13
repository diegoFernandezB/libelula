import { describe, expect, it } from 'vitest'
import { detectContext, isCriticalGlucose, rejectionCooldown, suggestMood, type SuggestionState } from './suggest'

const now = new Date('2026-12-08T15:00:00Z')
const fresh = (): SuggestionState => ({ cooldownUntil: {}, suggestedThisSession: 0 })

describe('suggestMood', () => {
  it('al revisar un informe o una tendencia sugiere Glik', () => {
    expect(suggestMood('quiero ver el informe de la semana', 'luk', fresh(), now, false)).toEqual({ mood: 'glik', context: 'analysis' })
    expect(detectContext('muéstrame la tendencia')).toBe('analysis')
  })
  it('no sugiere lo que ya está activo ni textos sin relación', () => {
    expect(suggestMood('informe semanal', 'glik', fresh(), now, false)).toBeNull()
    expect(suggestMood('mi glucosa está en 145', 'luk', fresh(), now, false)).toBeNull()
  })
  it('máximo una sugerencia por sesión', () => {
    expect(suggestMood('informe', 'luk', { cooldownUntil: {}, suggestedThisSession: 1 }, now, false)).toBeNull()
  })
  it('48 h de espera tras rechazar, y vuelve a sugerir después', () => {
    const until = rejectionCooldown(now)
    expect(new Date(until).getTime() - now.getTime()).toBe(48 * 3600000)
    const st = { cooldownUntil: { analysis: until }, suggestedThisSession: 0 }
    expect(suggestMood('informe', 'luk', st, new Date(now.getTime() + 47 * 3600000), false)).toBeNull()
    expect(suggestMood('informe', 'luk', st, new Date(now.getTime() + 49 * 3600000), false)).not.toBeNull()
  })
  it('con una alerta crítica no sugiere nada', () => {
    expect(suggestMood('informe', 'luk', fresh(), now, true)).toBeNull()
    expect(isCriticalGlucose(65)).toBe(true)
    expect(isCriticalGlucose(120)).toBe(false)
    expect(isCriticalGlucose(null)).toBe(false)
  })
})
