import { useEffect } from 'react'
import './chatDrawer.css'

export function ChatDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="chat-drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="chat-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="chat-drawer-header">
          <h3>{title}</h3>
          <button
            type="button"
            className="secondary-button small-button"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
        <div className="chat-drawer-body">{children}</div>
      </aside>
    </div>
  )
}