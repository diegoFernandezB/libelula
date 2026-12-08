import React from 'react'
import './DragonflyAnimated.css'

export function DragonflyAnimated({
  size = 40,
  src = '/libelula.png',
  active = true,
  mood = 'calm',
  label = '',
  className = '',
}) {
  const classes = [
    'df-anim-root',
    `df-mood-${mood}`,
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