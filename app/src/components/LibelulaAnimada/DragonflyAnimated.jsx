import React from 'react'
import { useSettings } from '../../settings/settingsContext'
import './DragonflyAnimated.css'

const PERSONAS = ['luk', 'glik', 'gluk']
const ACTIVITIES = ['calm', 'thinking', 'burst']

// mood: personalidad de Libélula (luk | glik | gluk). Si no se indica, usa el mood activo de la app.
// activity: estado del momento (calm | thinking | burst).
// Compatibilidad: si mood trae calm/thinking/burst (uso anterior), se interpreta como activity.
export function DragonflyAnimated({
  size = 40,
  src = '/libelula.png',
  active = true,
  mood,
  activity,
  label = '',
  className = '',
}) {
  const { mood: appMood } = useSettings()
  const persona = PERSONAS.includes(mood) ? mood : appMood
  const act = ACTIVITIES.includes(activity) ? activity : ACTIVITIES.includes(mood) ? mood : 'calm'

  const classes = [
    'df-anim-root',
    `df-persona-${persona}`,
    `df-activity-${act}`,
    active ? 'is-active' : 'is-paused',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      className={classes}
      style={{ '--df-size': typeof size === 'number' ? `${size}px` : size }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <span className="df-anim-stage">
        <img src={src} alt="" aria-hidden="true" className="df-anim-layer df-wing-left" />
        <img src={src} alt="" aria-hidden="true" className="df-anim-layer df-wing-right" />
        <img src={src} alt="" aria-hidden="true" className="df-anim-layer df-body-center" />
      </span>
    </span>
  )
}
