// appRules.ts — valores que puedes cambiar a mano. Cada uno indica qué hace.
// Los valores clínicos NO los define Libélula: deben venir de tu equipo tratante.

// ── Resumen del Home ─────────────────────────────────────────────
/** EDITAR AQUÍ: mínimo de lecturas para mostrar promedios y tendencia. Con menos, el resumen dice «datos insuficientes». */
export const MIN_READINGS_FOR_STATS = 10
/** EDITAR AQUÍ: días que abarca el promedio del resumen. */
export const STATS_WINDOW_DAYS = 7
/** EDITAR AQUÍ: cambio (en %) entre las últimas lecturas y las anteriores para hablar de «sube» o «baja». Menos que esto = «estable». */
export const TREND_THRESHOLD_PCT = 10

// ── Alertas críticas (suspenden las sugerencias de mood) ──────────
/** EDITAR AQUÍ: bajo este valor (mg/dL) la glucemia se trata como alerta crítica. Hoy usa el mismo 70 del núcleo de cálculo. */
export const CRITICAL_LOW_MGDL = 70
/** EDITAR AQUÍ: sobre este valor (mg/dL) la glucemia se trata como alerta crítica. Valor provisorio: confírmalo con tu equipo. */
export const CRITICAL_HIGH_MGDL = 300

// ── Moods ─────────────────────────────────────────────────────────
/** EDITAR AQUÍ: horas sin volver a sugerir un mood en el mismo contexto tras rechazar una sugerencia. */
export const MOOD_SUGGESTION_COOLDOWN_HOURS = 48
/** EDITAR AQUÍ: máximo de sugerencias de mood por sesión. */
export const MOOD_MAX_SUGGESTIONS_PER_SESSION = 1
