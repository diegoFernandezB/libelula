import { createContext, useContext } from 'react'
import { DEFAULT_MOOD, type MoodId } from '../moods/moods'

export type Theme = 'system' | 'light' | 'dark'
export type Motion = 'system' | 'reduced'

export interface AppSettings {
  loaded: boolean
  theme: Theme
  setTheme: (t: Theme) => void
  motion: Motion
  setMotion: (m: Motion) => void
  mood: MoodId // mood activo (el de hoy, si aceptaste una sugerencia temporal; si no, el permanente)
  baseMood: MoodId // mood permanente
  moodToday: boolean // el mood activo es temporal, solo por hoy
  setMood: (m: MoodId) => void // cambio manual: permanente
  setMoodToday: (m: MoodId) => void // aceptar una sugerencia: solo por hoy
  cooldownUntil: Record<string, string>
  rejectSuggestion: (context: string, until: string) => void
  storageError: boolean
}

export const defaultSettings: AppSettings = {
  loaded: false, theme: 'system', setTheme: () => {}, motion: 'system', setMotion: () => {},
  mood: DEFAULT_MOOD, baseMood: DEFAULT_MOOD, moodToday: false, setMood: () => {}, setMoodToday: () => {},
  cooldownUntil: {}, rejectSuggestion: () => {}, storageError: false,
}

export const SettingsContext = createContext<AppSettings>(defaultSettings)
export const useSettings = () => useContext(SettingsContext)
