import React, { useEffect, useState } from 'react'
import { DragonflyAnimated } from '../LibelulaAnimada'

export function LibelulaConfirmBadge({
  visible = false,
  message = 'Registro guardado',
  burstMs = 1400,
}) {
  const [isBursting, setIsBursting] = useState(false)

  useEffect(() => {
    if (!visible) return
    setIsBursting(true)
    const timer = setTimeout(() => setIsBursting(false), burstMs)
    return () => clearTimeout(timer)
  }, [visible, burstMs])

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '9px',
        padding: '8px 13px',
        borderRadius: '999px',
        background: 'var(--teal-soft)',
        color: 'var(--teal)',
        fontSize: '12px',
        fontWeight: 600,
      }}
    >
      <DragonflyAnimated
        size={28}
        active={true}
        mood={isBursting ? 'burst' : 'calm'}
      />
      <span>{message}</span>
    </div>
  )
}