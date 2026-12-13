import { useEffect, useMemo, useRef, useState } from 'react'
// @ts-expect-error Los componentes JavaScript no tienen declaración de TypeScript.
import { Chatbot, isImportIntent } from '../components/Chatbot/Chatbot'
// @ts-expect-error Los componentes JavaScript no tienen declaración de TypeScript.
import { DragonflyLoader } from '../components/LibelulaLoader/DragonflyLoader'
import { MoodSwitcher } from '../moods/MoodSwitcher'
import { MOODS, type MoodId } from '../moods/moods'
import { detectContext, isCriticalGlucose, rejectionCooldown, suggestMood } from '../moods/suggest'
import { useSettings } from '../settings/settingsContext'
import type { FoodItem } from '../types'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'
import { ChatSummary } from './ChatSummary'
import { GlucoseCard } from './components/GlucoseCard'
import { MealCard } from './components/MealCard'
import { OperationsPanel } from './components/OperationsPanel'
import {
  applyCardEdit, closeOperation, handleOption, handleText, reopenOperation,
  type CardEdit, type Ctx, type Turn,
} from './dialog'
import { fmtG } from './meal'
import { createChatStore } from './store'
import { buildSummary } from './summaryData'
import { timeLabel } from './format'
import type { Operation, OperationEvent, Reply } from './types'
import './ops.css'

interface BotMessage { id: string; sender: 'user' | 'bot'; text: string; options?: Reply['options'] }
type Reply2 = Reply & { showImporter?: boolean }

const QUICK: Reply['options'] = [
  { id: 'qa:glucose', label: 'Registrar glucemia' },
  { id: 'qa:insulin', label: 'Registrar insulina' },
  { id: 'qa:meal', label: 'Registrar alimentación' },
  { id: 'qa:activity', label: 'Registrar actividad' },
]
const IMPORT_TEXT = 'Aquí tienes la tarjeta para cargar tus lecturas desde un archivo CSV:'

function toBotMessages(msgs: { role: 'user' | 'assistant'; text: string; options?: Reply['options']; id?: number }[], keepOptions: boolean): BotMessage[] {
  let lastBot = -1
  msgs.forEach((m, i) => { if (m.role === 'assistant') lastBot = i })
  return msgs.map((m, i) => ({
    id: `m-${m.id ?? i}-${i}`, sender: m.role === 'user' ? 'user' : 'bot', text: m.text,
    options: keepOptions && i === lastBot ? m.options : undefined,
  }))
}

// Respuesta a «¿cómo voy esta semana?»: solo lo que hay registrado, sin inferir nada
function analysisText(ops: Operation[], readings: GlucoseReading[], now: Date): string {
  const s = buildSummary(ops, readings, now)
  const lines = [s.last ? `Última glucemia: ${s.last.value} mg/dL (${new Date(s.last.at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })} ${timeLabel(s.last.at)}).` : 'Todavía no hay glucemias registradas.']
  lines.push(s.enough ? `Últimos 7 días: promedio ${s.average} mg/dL con ${s.count} lecturas; tendencia ${s.trend}.` : `Hay ${s.count} lecturas en los últimos 7 días: aún no alcanzan para promedios ni tendencia.`)
  if (s.mealsToday) lines.push(`Hoy: ${s.mealsToday} comida${s.mealsToday > 1 ? 's' : ''}${s.carbsToday !== null ? `, ${fmtG(s.carbsToday)} g de HDEC` : ''}.`)
  lines.push('Los gráficos y comparaciones detalladas se ven en Analítica.')
  return lines.join('\n')
}

export function ChatHome({ readyToAnimate, foods, readings, onImportReadings, onNavigate, theme }: {
  readyToAnimate: boolean
  foods: FoodItem[]
  readings: GlucoseReading[]
  onImportReadings: (r: GlucoseReading[]) => void
  onNavigate: (page: 'register' | 'exercises') => void
  theme: 'light' | 'dark'
}) {
  const store = useMemo(() => createChatStore(), [])
  const { mood, cooldownUntil, rejectSuggestion, setMoodToday } = useSettings()
  const [ops, setOps] = useState<Operation[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [initial, setInitial] = useState<BotMessage[]>([])
  const [chatKey, setChatKey] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [showOps, setShowOps] = useState(false)
  const [events, setEvents] = useState<OperationEvent[] | null>([])
  const [error, setError] = useState<string | null>(null)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [savedSignal, setSavedSignal] = useState(0)
  const suggestedCount = useRef(0)

  const current = ops.find((o) => o.id === currentId) ?? null
  const ctx = (): Ctx => ({ now: new Date(), foods, others: ops.filter((o) => o.id !== currentId) })

  // Carga inicial: solo las operaciones. La conversación empieza limpia, con el resumen del día.
  useEffect(() => {
    let cancelled = false
    store.listOperations()
      .then((list) => { if (!cancelled) setOps(list) })
      .catch(() => { if (!cancelled) setStorageError('No pude abrir el almacenamiento de este dispositivo. Puedes usar el chat, pero lo que registres no se guardará.') })
      .finally(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [store])

  useEffect(() => {
    if (!showOps || !currentId) return
    let cancelled = false
    store.getEvents(currentId).then((e) => { if (!cancelled) setEvents(e) }).catch(() => { if (!cancelled) setEvents(null) })
    return () => { cancelled = true }
  }, [showOps, currentId, store, current?.updatedAt])

  async function persist(turn: Turn, userText: string | null, focus = true) {
    let saved = true
    try { await store.saveTurn(turn, userText, new Date()) } catch { saved = false }
    if (saved) { if (turn.operation) setSavedSignal((n) => n + 1); setStorageError(null) }
    else setStorageError('No pude guardar este cambio en el dispositivo. Se perderá si cierras la app.')
    const touched = [...turn.extra, ...(turn.operation ? [turn.operation] : [])]
    setOps((prev) => {
      const m = new Map(prev.map((o) => [o.id, o]))
      touched.forEach((o) => m.set(o.id, o))
      return [...m.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    })
    if (turn.operation && focus) setCurrentId(turn.operation.id)
  }

  async function show(op: Operation, fallback: Reply[] = []) {
    setError(null)
    let msgs: BotMessage[]
    const keep = op.status === 'open' && !!op.pending
    try { msgs = toBotMessages(await store.getMessages(op.id), keep) }
    catch { msgs = toBotMessages(fallback.map((r) => ({ role: 'assistant' as const, text: r.text, options: r.options })), keep) }
    setInitial(msgs)
    setCurrentId(op.id)
    setChatKey((k) => k + 1)
  }

  const openOp = ops.find((o) => o.status === 'open')
  const welcome = {
    text: 'Resumen de hoy',
    node: <ChatSummary ops={ops} readings={readings} />,
    options: [...(QUICK ?? []), ...(openOp ? [{ id: `continue:${openOp.id}`, label: `Continuar: ${openOp.title.slice(0, 28)}` }] : [])],
  }

  // Mensajes escritos en el Chatbot y botones de respuesta
  const onSendMessage = async (text: string, meta?: { optionId?: string }): Promise<Reply2[] | null> => {
    const now = new Date()
    const id = meta?.optionId

    // Cambio de mood: siempre con tu autorización
    if (id?.startsWith('mood:accept:')) {
      const target = id.split(':')[2] as MoodId
      setMoodToday(target)
      return [{ text: `Listo: uso ${MOODS[target].name} por hoy. Cambia cuando quieras desde el selector; las alertas y los cálculos son los mismos en todos los moods.` }]
    }
    if (id?.startsWith('mood:reject:')) {
      rejectSuggestion(id.split(':')[2], rejectionCooldown(now))
      return [{ text: 'De acuerdo, sigo como estoy. No vuelvo a sugerirlo por 48 horas.' }]
    }
    if (id?.startsWith('continue:')) {
      const op = ops.find((o) => o.id === id.slice(9))
      if (op) await show(op)
      return null
    }
    if (id === 'nav:register' || id === 'nav:exercises') { onNavigate(id.slice(4) as 'register' | 'exercises'); return [{ text: 'Listo, te llevo.' }] }
    if (id === 'qa:insulin') {
      return [{ text: 'El registro de insulina en el chat se agrega en la próxima etapa, junto con la IOB. Hoy no se guarda nada de insulina desde aquí.', options: [{ id: 'nav:register', label: 'Abrir Registrar' }] }]
    }
    if (id === 'qa:activity') {
      return [{ text: 'El registro de actividad se agrega en la próxima etapa. Mientras tanto puedes explorar ejercicios en la sección Ejercicios.', options: [{ id: 'nav:exercises', label: 'Ver Ejercicios' }] }]
    }

    let turn: Turn
    if (id) turn = handleOption(current, id === 'qa:glucose' ? 'start:glucose' : id === 'qa:meal' ? 'start:meal' : id, ctx())
    else {
      if (isImportIntent(text)) return [{ text: IMPORT_TEXT, showImporter: true }]
      if (detectContext(text) === 'analysis') {
        const replies: Reply2[] = [{ text: analysisText(ops, readings, now) }]
        const last = buildSummary(ops, readings, now).last?.value
        const sug = suggestMood(text, mood, { cooldownUntil, suggestedThisSession: suggestedCount.current }, now, isCriticalGlucose(last))
        if (sug) {
          suggestedCount.current += 1
          replies.push({
            text: `Para revisar esto con más profundidad, ${MOODS[sug.mood].name} (${MOODS[sug.mood].summary.toLowerCase()}) puede servirte. ¿Cambio por hoy? Solo cambia cómo te lo presento: las alertas y los cálculos no cambian.`,
            options: [{ id: `mood:accept:${sug.mood}:${sug.context}`, label: `Cambiar a ${MOODS[sug.mood].name} por hoy` }, { id: `mood:reject:${sug.context}`, label: 'Ahora no' }],
          })
        }
        return replies
      }
      turn = handleText(current, text, ctx())
    }
    await persist(turn, text)
    return turn.replies
  }

  const newOp = async () => {
    const t = handleText(current, 'nueva operación', ctx())
    await persist(t, null)
    if (t.operation) await show(t.operation, t.replies)
  }
  const closeById = async (id: string) => {
    const op = ops.find((o) => o.id === id)
    if (!op) return
    const t = closeOperation(op, ctx())
    await persist(t, null, id === currentId)
    if (id === currentId && t.operation) await show(t.operation, t.replies)
  }
  const reopenById = async (id: string) => {
    const op = ops.find((o) => o.id === id)
    if (!op) return
    const t = reopenOperation(op, ctx())
    await persist(t, null)
    if (t.operation) await show(t.operation, t.replies)
  }
  const edit = async (ed: CardEdit) => {
    if (!current) return
    const t = applyCardEdit(current, ed, ctx())
    if (t.error) { setError(t.error); return }
    setError(null)
    await persist(t, null)
  }

  const readOnly = !current || current.status !== 'open'

  return (
    <div className="page-content chat-home">
      <div className="op-bar">
        <button type="button" className="secondary-button small-button" onClick={() => void newOp()}>Nueva operación</button>
        <button type="button" className="secondary-button small-button" onClick={() => setShowOps((v) => !v)} aria-expanded={showOps}>
          Operaciones ({ops.length})
        </button>
      </div>

      {storageError && <p role="alert" className="op-warn">{storageError}</p>}
      {showOps && (
        <OperationsPanel ops={ops} currentId={currentId} events={events}
          onSelect={(id) => { const op = ops.find((o) => o.id === id); if (op) void show(op) }}
          onClose={(id) => void closeById(id)} onReopen={(id) => void reopenById(id)} />
      )}

      {current && (
        <p className="op-meta">
          Operación: <strong>{current.title}</strong> · {current.status === 'open' ? 'abierta' : 'cerrada'}
          {current.status === 'closed' && <> · <button type="button" className="text-button" onClick={() => void reopenById(current.id)}>Retomar</button></>}
        </p>
      )}

      {loaded
        ? <Chatbot key={chatKey} initialMessages={initial} readyToAnimate={readyToAnimate}
            existingReadings={readings} onImportReadings={onImportReadings}
            onSendMessage={onSendMessage} savedSignal={savedSignal} welcome={welcome} headerExtra={<MoodSwitcher />} />
        : <div className="chat-loader-wrap"><DragonflyLoader theme={theme} text="Preparando tu chat..." /></div>}

      {error && <p role="alert" className="op-warn">{error}</p>}

      {current && (current.meal || current.glucose) && (
        <div className="op-cards">
          {current.status === 'closed' && <p className="op-meta">Operación cerrada: para editarla, retómala.</p>}
          {current.meal && (
            <details className="op-card" open>
              <summary>Comida</summary>
              <MealCard key={current.id} op={current} foods={foods} disabled={readOnly} onEdit={(e) => void edit(e)} />
            </details>
          )}
          {current.glucose && (
            <details className="op-card" open>
              <summary>Glucemia</summary>
              <GlucoseCard op={current} disabled={readOnly} onEdit={(e) => void edit(e)} />
            </details>
          )}
        </div>
      )}
    </div>
  )
}
