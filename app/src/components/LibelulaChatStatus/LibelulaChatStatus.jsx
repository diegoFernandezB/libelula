import React from 'react'
import { DragonflyAnimated } from '../LibelulaAnimada'

export function LibelulaChatStatus({
  isTyping = false,
  text = 'Analizando tu mensaje...',
}) {
  return (
    <div
      className="df-chat-status"
      role="status"
      aria-live="polite"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 12px',
        borderRadius: '12px',
        background: 'var(--surface-soft)',
        color: 'var(--muted)',
        fontSize: '12px',
      }}
    >
      <DragonflyAnimated
        size={30}
        active={isTyping}
        mood={isTyping ? 'thinking' : 'calm'}
      />
      <span>{isTyping ? text : 'Listo para conversar'}</span>
    </div>
  )
}