import React, { useCallback, useEffect, useRef, useState } from 'react'
import { LibelulaChatStatus } from '../LibelulaChatStatus'
import { LibelulaEmptyState } from '../LibelulaEmptyState'
import { LibelulaConfirmBadge } from '../LibelulaConfirmBadge'
import { GlucoseCsvImporter } from '../GlucoseCsvImporter/GlucoseCsvImporter'
import './Chatbot.css'

const SUGGESTED_PROMPTS = [
  'Resumen de mis registros de hoy',
  'Quiero cargar los datos',
  'Revisar tendencia reciente',
]

function isImportIntent(text) {
  return /(cargar|importar|csv|glucometro|glucómetro|subir.*datos|cargar.*datos)/i.test(text)
}

export function Chatbot({
  initialMessages = [],
  readyToAnimate = true,
  existingReadings = [],
  onImportReadings,
  onSendMessage,
  onSaveSummary,
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [inputValue, setInputValue] = useState('')
  const [isBotTyping, setIsBotTyping] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  const feedRef = useRef(null)
  const inputRef = useRef(null)
  const replyTimeoutRef = useRef(null)
  const confirmTimeoutRef = useRef(null)

  useEffect(() => {
    if (!readyToAnimate || messages.length > 0) {
      setShowSuggestions(false)
    }
  }, [readyToAnimate, messages.length])

  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, isBotTyping])

  useEffect(() => {
    if (!isBotTyping) {
      inputRef.current?.focus()
    }
  }, [isBotTyping])

  useEffect(() => {
    return () => {
      if (replyTimeoutRef.current) clearTimeout(replyTimeoutRef.current)
      if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current)
    }
  }, [])

  const handleFlightComplete = useCallback(() => {
    setShowSuggestions(true)
  }, [])

  const triggerReply = async (userText) => {
    setIsBotTyping(true)
    const wantsImport = isImportIntent(userText)

    if (typeof onSendMessage === 'function') {
      try {
        const externalReply = await onSendMessage(userText)
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text:
              externalReply ||
              (wantsImport
                ? 'Aquí tienes la tarjeta para cargar tus lecturas desde un archivo CSV:'
                : `Recibí tu consulta sobre "${userText}". ¿Quieres que lo guarde o lo revisemos en detalle?`),
            showImporter: wantsImport,
          },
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
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: wantsImport
            ? 'Aquí tienes la tarjeta para cargar tus lecturas desde un archivo CSV:'
            : `Analicé "${userText}". Todo listo para continuar cuando quieras.`,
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

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    }

    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    triggerReply(trimmed)
  }

  const handleSuggestion = (promptText) => {
    if (isBotTyping) return
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: promptText,
    }
    setMessages((prev) => [...prev, userMsg])
    triggerReply(promptText)
    inputRef.current?.focus()
  }

  const handleSaveLast = () => {
    if (messages.length === 0) return
    if (typeof onSaveSummary === 'function') {
      onSaveSummary(messages)
    }
    setShowConfirm(true)
    if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current)
    confirmTimeoutRef.current = setTimeout(() => {
      setShowConfirm(false)
    }, 2400)
  }

  return (
    <section className="chat-panel" aria-label="Asistente Libélula">
      <div className="chat-header">
        <div>
          <h2>Asistente</h2>
          <p>Consulta tus registros o pide ayuda rápida</p>
        </div>
        <div className="chat-header-actions">
          <LibelulaConfirmBadge
            visible={showConfirm}
            message="Conversación guardada"
          />
          {messages.length > 0 && (
            <button
              type="button"
              className="secondary-button small-button"
              onClick={handleSaveLast}
            >
              Guardar nota
            </button>
          )}
        </div>
      </div>

      <div className="chat-feed" ref={feedRef}>
        {messages.length === 0 ? (
          <div className="chat-empty-wrap">
            <LibelulaEmptyState
              startFlight={readyToAnimate}
              onFlightComplete={handleFlightComplete}
            />

            <div
              className={`chat-suggestions ${showSuggestions ? 'is-visible' : ''}`}
              aria-hidden={!showSuggestions}
            >
              
            </div>
          </div>
        ) : (
          <div className="chat-messages" role="log" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.sender === 'user' ? 'is-user' : 'is-bot'}`}
              >
                <span>{msg.text}</span>
                {msg.sender === 'bot' && msg.showImporter && (
                  <GlucoseCsvImporter
                    existingReadings={existingReadings}
                    onImportReadings={onImportReadings}
                  />
                )}
              </div>
            ))}

            {isBotTyping && (
              <div className="chat-typing-row">
                <LibelulaChatStatus
                  isTyping={true}
                  text="Libélula está pensando..."
                />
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
        <button
          type="submit"
          className="primary-button small-button"
          disabled={!inputValue.trim() || isBotTyping}
        >
          Enviar
        </button>
      </form>
    </section>
  )
}