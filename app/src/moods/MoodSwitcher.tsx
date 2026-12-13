import { MOOD_ORDER, MOODS } from './moods'
import { useSettings } from '../settings/settingsContext'

// Cambio rápido de mood desde el chat, sin explicaciones (la explicación completa está en Mi espacio).
export function MoodSwitcher() {
  const { mood, setMood } = useSettings()
  return (
    <div className="mood-switcher" role="radiogroup" aria-label="Mood de Libélula">
      {MOOD_ORDER.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={mood === id} className={`mood-pill ${mood === id ? 'is-active' : ''}`}
          style={{ '--mood-color': MOODS[id].color } as React.CSSProperties} onClick={() => setMood(id)} title={MOODS[id].summary}>
          {MOODS[id].name}
        </button>
      ))}
    </div>
  )
}
