import React from 'react'
import './DragonflyLoader.css'

export function DragonflyLoader({ theme = 'light', text = 'Cargando...' }) {
  return (
    <div className="loader-overlay" data-theme={theme} role="status" aria-live="polite">
      <div className="loader-aura" />

      <div className="loader-stage">
        <img
          src="/libelula.png"
          alt=""
          aria-hidden="true"
          className="loader-layer loader-wing-left"
        />
        <img
          src="/libelula.png"
          alt=""
          aria-hidden="true"
          className="loader-layer loader-wing-right"
        />
        <img
          src="/libelula.png"
          alt={text}
          className="loader-layer loader-body-center"
        />
      </div>

      {text && <span className="loader-label">{text}</span>}
    </div>
  )
}