import React, { useCallback, useEffect, useRef, useState } from 'react'
import { LibelulaChatStatus } from '../LibelulaChatStatus'
import { LibelulaEmptyState } from '../LibelulaEmptyState'
import { LibelulaConfirmBadge } from '../LibelulaConfirmBadge'
import { GlucoseCsvImporter } from '../GlucoseCsvImporter/GlucoseCsvImporter'
import './Chatbot.css'

export function isImportIntent(text) {
  return /(cargar|importar|csv|glucometro|glucómetro|subir.*datos|cargar.*datos)/i.test(text)
}

const IMPORT_TEXT = 'Aquí tienes la tarjeta para cargar tus lecturas desde un archivo CSV:'

// onSendMessage(texto, meta) puede devolver: un texto, una respuesta { text, options, showImporter }
// o una lista de respuestas. meta = { optionId } cuando el usuario pulsa un botón de respuesta.
function normalizeReplies(reply, userText) {
  if (Array.isArray(reply)) return reply.filter((r) => r && r.text)
  if (reply && typeof reply === 'object' && reply.text) return [reply]
  if (typeof reply === 'string' && reply) return [{ text: reply }]
  if (isImportIntent(userText)) return [{ text: IMPORT_TEXT, showImporter: true }]
  return [
    { text: `Recibí tu consulta sobre "${userText}". ¿Quieres que lo guarde o lo revisemos en detalle?` },
  ]
}

export function Chatbot({
  initialMessages = [],
  readyToAnimate = true,
  existingReadings = [],
  onImportReadings,
  onSendMessage,
  savedSignal = 0, // cambia cada vez que algo se guardó de verdad: muestra la insignia
  welcome = null, // { text, node, options }: lo primero que dice Libélula tras la animación inicial
  headerExtra = null, // por ejemplo el cambio rápido de mood
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [inputValue, setInputValue] = useState('')
  const [isBotTyping, setIsBotTyping] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const feedRef = useRef(null)
  const inputRef = useRef(null)
  const replyTimeoutRef = useRef(null)
  const welcomeRef = useRef(welcome)

  useEffect(() => {
    welcomeRef.current = welcome
  }, [welcome])

  useEffect(() => {
    const el = feedRef.current
    if (!el || typeof el.scrollTo !== 'function') return
    el.scrollTo({ top: el.scrollHeight, behavior: 'auto' })
  }, [messages, isBotTyping])

  useEffect(() => {
    if (!isBotTyping) {
      inputRef.current?.focus()
    }
  }, [isBotTyping])

  // La insignia solo aparece cuando algo se guardó en el dispositivo
  useEffect(() => {
    if (!savedSignal) return undefined
    setShowConfirm(true)
    const t = setTimeout(() => setShowConfirm(false), 2400)
    return () => clearTimeout(t)
  }, [savedSignal])

  useEffect(() => {
    return () => {
      if (replyTimeoutRef.current) clearTimeout(replyTimeoutRef.current)
    }
  }, [])

  // Termina la animación inicial: Libélula presenta el resumen dentro de la conversación
  const handleFlightComplete = useCallback(() => {
    const w = welcomeRef.current
    if (!w) return
    setMessages((prev) =>
      prev.length > 0
        ? prev
        : [{ id: 'welcome', sender: 'bot', text: w.text || 'Resumen de hoy', node: w.node, options: w.options }],
    )
  }, [])

  const triggerReply = async (userText, meta) => {
    setIsBotTyping(true)

    if (typeof onSendMessage === 'function') {
      try {
        const replies = normalizeReplies(await onSendMessage(userText, meta), userText)
        const stamp = Date.now()
        setMessages((prev) => [
          ...prev,
          ...replies.map((r, i) => ({
            id: `bot-${stamp}-${i}`,
            sender: 'bot',
            text: r.text,
            options: r.options,
            showImporter: !!r.showImporter,
          })),
        ])
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text: 'Hubo un problema al procesar tu mensaje. Inténtalo de nuevo.',
            showImporter: false,
          },
        ])
      } finally {
        setIsBotTyping(false)
      }
      return
    }

    replyTimeoutRef.current = setTimeout(() => {
      const wantsImport = isImportIntent(userText)
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: wantsImport ? IMPORT_TEXT : `Analicé "${userText}". Todo listo para continuar cuando quieras.`,
          showImporter: wantsImport,
        },
      ])
      setIsBotTyping(false)
    }, 1100)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed || isBotTyping) return

    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, sender: 'user', text: trimmed }])
    setInputValue('')
    triggerReply(trimmed)
  }

  // Botón de respuesta rápida: se muestra como mensaje del usuario y se envía su id
  const handleOption = (option) => {
    if (isBotTyping) return
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, sender: 'user', text: option.label }])
    triggerReply(option.label, { optionId: option.id })
    inputRef.current?.focus()
  }

  return (
    <section className="chat-panel" aria-label="Asistente Libélula">
      <div className="chat-header">
        <div>
          <h2>Asistente</h2>
          <p>Consulta tus registros o pide ayuda rápida</p>
        </div>

        <div className="chat-header-actions">
          {headerExtra}
          <LibelulaConfirmBadge visible={showConfirm} message="Guardado en tu dispositivo" />
        </div>
      </div>

      <div className="chat-feed" ref={feedRef}>
        {messages.length === 0 ? (
          <div className="chat-empty-wrap">
            <LibelulaEmptyState startFlight={readyToAnimate} onFlightComplete={handleFlightComplete} />
          </div>
        ) : (
          <div className="chat-messages" role="log" aria-live="polite">
            {messages.map((msg, index) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.sender === 'user' ? 'is-user' : 'is-bot'} ${msg.node ? 'has-node' : ''}`}
              >
                {msg.node ? msg.node : <span>{msg.text}</span>}

                {msg.sender === 'bot' && msg.showImporter && (
                  <GlucoseCsvImporter existingReadings={existingReadings} onImportReadings={onImportReadings} />
                )}

                {msg.sender === 'bot' &&
                  msg.options?.length > 0 &&
                  index === messages.length - 1 &&
                  !isBotTyping && (
                    <div className="chat-options">
                      {msg.options.map((option) => (
                        <button key={option.id} type="button" className="chat-option" onClick={() => handleOption(option)}>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {isBotTyping && (
              <div className="chat-typing-row">
                <LibelulaChatStatus isTyping={true} text="Libélula está pensando..." />
              </div>
            )}
          </div>
        )}
      </div>

      <form className="chat-composer" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          className="text-input chat-input"
          placeholder="Escribe un mensaje..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isBotTyping}
          aria-label="Mensaje para el asistente"
        />
        <button type="submit" className="primary-button small-button" disabled={!inputValue.trim() || isBotTyping}>
          Enviar
        </button>
      </form>
    </section>
  )
}
