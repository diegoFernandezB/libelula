// moods.ts — definición de Libélula Moods. Para cambiar colores, ritmos o textos, edita este archivo.
// Los moods son formas de expresarse: los tres comparten las mismas reglas de seguridad,
// cálculos, información y privacidad. Ninguno oculta información relevante para la seguridad.

export type MoodId = 'luk' | 'glik' | 'gluk'
export const DEFAULT_MOOD: MoodId = 'luk'

export interface MoodSpec {
  id: MoodId
  name: string
  focus: string
  summary: string // una línea para el cambio rápido
  tone: string
  visual: string
  ui: string
  color: string // destello de la libélula (EDITAR AQUÍ)
  flapSeconds: number // ritmo del aleteo en calma (EDITAR AQUÍ)
  example: string // ¿cómo estuvo tu glucosa durante la semana?
}

export const MOODS: Record<MoodId, MoodSpec> = {
  luk: {
    id: 'luk', name: 'Luk', focus: 'Equilibrio', summary: 'Equilibrado y claro',
    tone: 'Sobrio, sereno, claro y constante, sin sobrecarga.',
    visual: 'Alas translúcidas con destello ámbar y aleteo pausado y estable.',
    ui: 'Vista balanceada: datos esenciales con un contexto breve.',
    color: '#E6A15C', flapSeconds: 2.8,
    example: 'Un resumen con el promedio, los valores relevantes y una conclusión breve.',
  },
  glik: {
    id: 'glik', name: 'Glik', focus: 'Agilidad', summary: 'Ágil y analítico',
    tone: 'Preciso, directo y analítico; breve, con tendencias, diferencias y señales.',
    visual: 'Nervaduras marcadas, destello cian eléctrico y giros breves y rápidos.',
    ui: 'Cabina de vuelo: síntesis compacta, indicadores y comparaciones rápidas.',
    color: '#22B8CF', flapSeconds: 1.1,
    example: 'Una gráfica semanal con promedios, variabilidad, distribución y comparación con períodos anteriores.',
  },
  gluk: {
    id: 'gluk', name: 'Gluk', focus: 'Contención', summary: 'Cercano y calmo',
    tone: 'Empático, cálido y pausado; paso a paso y sin presión.',
    visual: 'Brillo difuso cálido (miel y terracota) y una cadencia amplia y serena.',
    ui: 'Baja fricción: más espacio y menos métricas secundarias a la vista.',
    color: '#D98A6C', flapSeconds: 3.6,
    example: 'Una explicación de cómo fue la semana, destacando los cambios importantes con una gráfica sencilla.',
  },
}

export const MOOD_ORDER: MoodId[] = ['luk', 'glik', 'gluk']
export const isMoodId = (v: unknown): v is MoodId => v === 'luk' || v === 'glik' || v === 'gluk'
