import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_MOOD, isMoodId, type MoodId } from '../moods/moods'
import { appDb } from '../storage/db'
import { SettingsContext, type AppSettings, type Motion, type Theme } from './settingsContext'

const endOfToday = () => {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d.toISOString()
}

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system')
  const [motion, setMotionState] = useState<Motion>('system')
  const [baseMood, setBaseMood] = useState<MoodId>(DEFAULT_MOOD)
  const [override, setOverride] = useState<{ mood: MoodId; until: string } | null>(null)
  const [cooldownUntil, setCooldown] = useState<Record<string, string>>({})
  const [profileName, setProfileNameState] = useState('')
  const [profileAvatar, setProfileAvatarState] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [storageError, setStorageError] = useState(false)

  const save = useCallback((key: string, value: unknown) => {
    appDb.settings.put({ key, value }).catch(() => setStorageError(true))
  }, [])

  useEffect(() => {
    let cancelled = false
    appDb.settings
      .toArray()
      .then((rows) => {
        if (cancelled) return
        const get = (k: string) => rows.find((r) => r.key === k)?.value
        const t = get('theme')
        if (t === 'light' || t === 'dark' || t === 'system') setThemeState(t)
        const m = get('motion')
        if (m === 'reduced' || m === 'system') setMotionState(m)
        const b = get('mood')
        if (isMoodId(b)) setBaseMood(b)
        const o = get('moodOverride') as { mood?: unknown; until?: unknown } | undefined
        if (
          o &&
          isMoodId(o.mood) &&
          typeof o.until === 'string' &&
          new Date(o.until).getTime() > Date.now()
        ) {
          setOverride({ mood: o.mood, until: o.until })
        }
        const c = get('moodCooldown')
        if (c && typeof c === 'object') setCooldown(c as Record<string, string>)
        const pn = get('profileName')
        if (typeof pn === 'string') setProfileNameState(pn)
        const pa = get('profileAvatar')
        if (typeof pa === 'string' && pa.startsWith('data:image/')) setProfileAvatarState(pa)
      })
      .catch(() => {
        if (!cancelled) setStorageError(true)
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AppSettings>(
    () => ({
      loaded,
      theme,
      motion,
      baseMood,
      cooldownUntil,
      profileName,
      profileAvatar,
      storageError,
      mood: override ? override.mood : baseMood,
      moodToday: !!override,
      setTheme: (t) => {
        setThemeState(t)
        save('theme', t)
      },
      setMotion: (m) => {
        setMotionState(m)
        save('motion', m)
      },
      setMood: (m) => {
        setBaseMood(m)
        setOverride(null)
        save('mood', m)
        save('moodOverride', null)
      },
      setMoodToday: (m) => {
        const o = { mood: m, until: endOfToday() }
        setOverride(o)
        save('moodOverride', o)
      },
      rejectSuggestion: (context, until) => {
        setCooldown((prev) => {
          const next = { ...prev, [context]: until }
          save('moodCooldown', next)
          return next
        })
      },
      setProfileName: (name) => {
        const cleaned = name.trim().slice(0, 40)
        setProfileNameState(cleaned)
        save('profileName', cleaned)
      },
      setProfileAvatar: (avatar) => {
        setProfileAvatarState(avatar)
        save('profileAvatar', avatar)
      },
    }),
    [
      loaded,
      theme,
      motion,
      baseMood,
      override,
      cooldownUntil,
      profileName,
      profileAvatar,
      storageError,
      save,
    ],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}