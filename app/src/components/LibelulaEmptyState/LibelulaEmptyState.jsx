import React, { useEffect, useRef, useState } from 'react'
import { DragonflyAnimated } from '../LibelulaAnimada'
import './LibelulaEmptyState.css'

export function LibelulaEmptyState({
  startFlight = true,
  onFlightComplete,
  flightDurationMs = 1500,
  perchDelayMs = 320,
}) {
  const [phase, setPhase] = useState('perched')

  const perchTimerRef = useRef(null)
  const settleTimerRef = useRef(null)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onFlightComplete)

  useEffect(() => {
    onCompleteRef.current = onFlightComplete
  }, [onFlightComplete])

  useEffect(() => {
    if (!startFlight) {
      setPhase('perched')
      return
    }

    completedRef.current = false
    setPhase('perched')

    perchTimerRef.current = setTimeout(() => {
      setPhase('flying')
    }, perchDelayMs)

    settleTimerRef.current = setTimeout(() => {
      setPhase('settled')
      if (!completedRef.current) {
        completedRef.current = true
        onCompleteRef.current?.()
      }
    }, perchDelayMs + flightDurationMs)

    return () => {
      if (perchTimerRef.current) clearTimeout(perchTimerRef.current)
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current)
    }
  }, [startFlight, perchDelayMs, flightDurationMs])

  const isActive = phase === 'flying' || phase === 'settled'
  const flightMood = phase === 'flying' ? 'thinking' : 'calm'

  return (
    <div className={`df-flight-stage is-${phase}`}>
      <div className="df-flight-anchor">
        <div className="df-flight-scale-box">
          <DragonflyAnimated
            size={112}
            active={isActive}
            mood={flightMood}
            className="df-flight-mascot"
          />
        </div>
      </div>
    </div>
  )
}