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
  mood: MoodId
  baseMood: MoodId
  moodToday: boolean
  setMood: (m: MoodId) => void
  setMoodToday: (m: MoodId) => void
  cooldownUntil: Record<string, string>
  rejectSuggestion: (context: string, until: string) => void
  profileName: string
  setProfileName: (name: string) => void
  profileAvatar: string | null
  setProfileAvatar: (avatar: string | null) => void
  storageError: boolean
}

export const defaultSettings: AppSettings = {
  loaded: false,
  theme: 'system',
  setTheme: () => {},
  motion: 'system',
  setMotion: () => {},
  mood: DEFAULT_MOOD,
  baseMood: DEFAULT_MOOD,
  moodToday: false,
  setMood: () => {},
  setMoodToday: () => {},
  cooldownUntil: {},
  rejectSuggestion: () => {},
  profileName: '',
  setProfileName: () => {},
  profileAvatar: null,
  setProfileAvatar: () => {},
  storageError: false,
}

export const SettingsContext = createContext<AppSettings>(defaultSettings)
export const useSettings = () => useContext(SettingsContext)