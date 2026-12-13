import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
// @ts-expect-error Los componentes JavaScript no tienen declaración de TypeScript.
import { Chatbot, isImportIntent } from '../components/Chatbot/Chatbot'
// @ts-expect-error Los componentes JavaScript no tienen declaración de TypeScript.
import { DragonflyLoader } from '../components/LibelulaLoader/DragonflyLoader'
import {
  MicroDialoguePanel,
  type MicroDialogueContextPayload,
} from '../components/MicroDialoguePanel'
import { CLINICAL_RULES, type MicroDialogueTopic } from '../config/clinicalRules'
import type {
  ActivityEvent,
  ActivityIntensity,
  InsulinEvent,
  InsulinKind,
  IobSummary,
} from '../data/useCareEvents'
import { useCloseOnOutsideOrEscape } from '../hooks/useCloseOnOutsideOrEscape'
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

interface BotMessage {
  id: string
  sender: 'user' | 'bot'
  text: string
  options?: Reply['options']
}

type Reply2 = Reply & { showImporter?: boolean }

const QUICK: Reply['options'] = [
  { id: 'qa:glucose', label: 'Registrar glucemia' },
  { id: 'qa:insulin', label: 'Registrar insulina' },
  { id: 'qa:meal', label: 'Registrar alimentación' },
  { id: 'qa:activity', label: 'Registrar actividad' },
  { id: 'md:menu', label: 'Cambio de rutina' },
]

const IMPORT_TEXT = 'Aquí tienes la tarjeta para cargar tus lecturas desde un archivo CSV:'

function toBotMessages(
  msgs: { role: 'user' | 'assistant'; text: string; options?: Reply['options']; id?: number }[],
  keepOptions: boolean,
): BotMessage[] {
  let lastBot = -1
  msgs.forEach((m, i) => {
    if (m.role === 'assistant') lastBot = i
  })
  return msgs.map((m, i) => ({
    id: `m-${m.id ?? i}-${i}`,
    sender: m.role === 'user' ? 'user' : 'bot',
    text: m.text,
    options: keepOptions && i === lastBot ? m.options : undefined,
  }))
}

function analysisText(
  ops: Operation[],
  readings: GlucoseReading[],
  iob: IobSummary | undefined,
  insulinEvents: InsulinEvent[],
  activityEvents: ActivityEvent[],
  now: Date,
): string {
  const s = buildSummary(ops, readings, now)
  const lines = [
    s.last
      ? `Última glucemia: ${s.last.value} mg/dL (${new Date(s.last.at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })} ${timeLabel(s.last.at)}).`
      : 'Todavía no hay glucemias registradas.',
  ]
  lines.push(
    s.enough
      ? `Últimos 7 días: promedio ${s.average} mg/dL con ${s.count} lecturas; tendencia ${s.trend}.`
      : `Hay ${s.count} lecturas en los últimos 7 días: aún no alcanzan para promedios ni tendencia.`,
  )
  if (s.mealsToday) {
    lines.push(
      `Hoy: ${s.mealsToday} comida${s.mealsToday > 1 ? 's' : ''}${s.carbsToday !== null ? `, ${fmtG(s.carbsToday)} g de HDEC` : ''}.`,
    )
  }
  if (iob) {
    lines.push(`IOB actual: ${iob.valueU} U (${iob.honestNote})`)
  }
  lines.push(
    `Registros en sesión: ${insulinEvents.length} insulina(s) y ${activityEvents.length} actividad(es).`,
  )
  lines.push('Los gráficos y comparaciones detalladas se ven en Analítica.')
  return lines.join('\n')
}

export function ChatHome({
  readyToAnimate,
  foods,
  readings,
  onImportReadings,
  onNavigate,
  theme,
  iob,
  insulinEvents = [],
  activityEvents = [],
  onAddInsulinEvent,
  onAddActivityEvent,
}: {
  readyToAnimate: boolean
  foods: FoodItem[]
  readings: GlucoseReading[]
  onImportReadings: (r: GlucoseReading[]) => void
  onNavigate: (page: 'register' | 'exercises') => void
  theme: 'light' | 'dark'
  iob?: IobSummary
  insulinEvents?: InsulinEvent[]
  activityEvents?: ActivityEvent[]
  onAddInsulinEvent?: (input: {
    kind: InsulinKind
    units: number
    recordedAt?: string
    note?: string
  }) => InsulinEvent | null
  onAddActivityEvent?: (input: {
    name: string
    minutes: number
    intensity: ActivityIntensity
    recordedAt?: string
    note?: string
  }) => ActivityEvent | null
}) {
  const store = useMemo(() => createChatStore(), [])
  const { mood, cooldownUntil, rejectSuggestion, setMoodToday } = useSettings()
  const [ops, setOps] = useState<Operation[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [initial, setInitial] = useState<BotMessage[]>([])
  const [chatKey, setChatKey] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [events, setEvents] = useState<OperationEvent[] | null>([])
  const [error, setError] = useState<string | null>(null)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [savedSignal, setSavedSignal] = useState(0)
  const [contextMenuOpen, setContextMenuOpen] = useState(false)
  const [activeMicroDialogue, setActiveMicroDialogue] = useState<MicroDialogueTopic | null>(null)
  const [contextLogs, setContextLogs] = useState<string[]>([])
  const [quickKind, setQuickKind] = useState<InsulinKind>('rapid')
  const [quickUnits, setQuickUnits] = useState('')
  const [quickActivityName, setQuickActivityName] = useState('')
  const [quickActivityMinutes, setQuickActivityMinutes] = useState('20')
  const [quickActivityIntensity, setQuickActivityIntensity] = useState<ActivityIntensity>('moderate')
  const [showQuickInsulin, setShowQuickInsulin] = useState(false)
  const [showQuickActivity, setShowQuickActivity] = useState(false)
  const contextMenuRef = useRef<HTMLDivElement | null>(null)
  const suggestedCount = useRef(0)

  const closeContextMenu = useCallback(() => {
    setContextMenuOpen(false)
  }, [])

  useCloseOnOutsideOrEscape(contextMenuOpen, closeContextMenu, contextMenuRef)

  const current = ops.find((o) => o.id === currentId) ?? null
  const ctx = (): Ctx => ({ now: new Date(), foods, others: ops.filter((o) => o.id !== currentId) })

  useEffect(() => {
    let cancelled = false
    store
      .listOperations()
      .then((list) => {
        if (!cancelled) setOps(list)
      })
      .catch(() => {
        if (!cancelled) {
          setStorageError(
            'No pude abrir el almacenamiento de este dispositivo. Puedes usar el chat, pero lo que registres no se guardará.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [store])

  useEffect(() => {
    if (!showHistory || !currentId) return
    let cancelled = false
    store
      .getEvents(currentId)
      .then((e) => {
        if (!cancelled) setEvents(e)
      })
      .catch(() => {
        if (!cancelled) setEvents(null)
      })
    return () => {
      cancelled = true
    }
  }, [showHistory, currentId, store, current?.updatedAt])

  async function persist(turn: Turn, userText: string | null, focus = true) {
    let saved = true
    try {
      await store.saveTurn(turn, userText, new Date())
    } catch {
      saved = false
    }
    if (saved) {
      if (turn.operation) setSavedSignal((n) => n + 1)
      setStorageError(null)
    } else {
      setStorageError('No pude guardar este cambio en el dispositivo. Se perderá si cierras la app.')
    }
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
    try {
      msgs = toBotMessages(await store.getMessages(op.id), keep)
    } catch {
      msgs = toBotMessages(
        fallback.map((r) => ({ role: 'assistant' as const, text: r.text, options: r.options })),
        keep,
      )
    }
    setInitial(msgs)
    setCurrentId(op.id)
    setChatKey((k) => k + 1)
  }

  const openOp = ops.find((o) => o.status === 'open')
  const welcome = {
    text: 'Resumen de hoy',
    node: <ChatSummary ops={ops} readings={readings} />,
    options: [
      ...(QUICK ?? []),
      ...(openOp
        ? [{ id: `continue:${openOp.id}`, label: `Continuar: ${openOp.title.slice(0, 28)}` }]
        : []),
    ],
  }

  const openContextTopic = (topic: MicroDialogueTopic) => {
    setActiveMicroDialogue(topic)
    setContextMenuOpen(false)
  }

  const handleMicroDialogueSubmit = (payload: MicroDialogueContextPayload) => {
    const topicLabel =
      payload.topic === 'alcohol'
        ? 'Alcohol'
        : payload.topic === 'out_of_routine_meal'
          ? 'Comida fuera de rutina'
          : 'Ejercicio'
    const parts = [topicLabel]
    if (payload.selectedChip) parts.push(payload.selectedChip)
    if (payload.note) parts.push(`"${payload.note}"`)
    parts.push(payload.onlyLog ? 'Solo registrado' : 'Contexto guardado')

    setContextLogs((prev) => [parts.join(' · '), ...prev].slice(0, 8))
    setActiveMicroDialogue(null)
  }

  const onSendMessage = async (
    text: string,
    meta?: { optionId?: string },
  ): Promise<Reply2[] | null> => {
    const now = new Date()
    const id = meta?.optionId

    if (id?.startsWith('mood:accept:')) {
      const target = id.split(':')[2] as MoodId
      setMoodToday(target)
      return [
        {
          text: `Listo: uso ${MOODS[target].name} por hoy. Cambia cuando quieras desde el selector; las alertas y los cálculos son los mismos en todos los moods.`,
        },
      ]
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
    if (id === 'nav:register' || id === 'nav:exercises') {
      onNavigate(id.slice(4) as 'register' | 'exercises')
      return [{ text: 'Listo, te llevo.' }]
    }
    if (id === 'md:menu') {
      setContextMenuOpen(true)
      return [
        {
          text: 'Elige el contexto desde el chip desplegable «Alcohol / Comida fuera de rutina». Solo guardan contexto para tener data completa, sin modificar cálculos.',
          options: [
            { id: 'md:alcohol', label: 'Microdiálogo: Alcohol' },
            { id: 'md:out_of_routine_meal', label: 'Microdiálogo: Comida fuera de rutina' },
          ],
        },
      ]
    }
    if (id === 'md:alcohol') {
      openContextTopic('alcohol')
      return [
        {
          text: 'Abrí el microdiálogo de alcohol con chips de 1 toque y «Solo registrar». Los umbrales clínicos aún están pendientes de revisión del equipo.',
        },
      ]
    }
    if (id === 'md:out_of_routine_meal') {
      openContextTopic('out_of_routine_meal')
      return [
        {
          text: 'Abrí el microdiálogo de comida fuera de rutina para registrar contexto sin alterar cálculos.',
        },
      ]
    }
    if (id === 'qa:insulin') {
      setShowQuickInsulin((v) => !v)
      return [
        {
          text: iob
            ? `IOB actual: ${iob.valueU} U (${iob.honestNote}). Puedes registrar un evento de insulina aquí o abrir Registrar.`
            : 'Puedes registrar un evento de insulina aquí o abrir Registrar.',
          options: [{ id: 'nav:register', label: 'Abrir Registrar' }],
        },
      ]
    }
    if (id === 'qa:activity') {
      setShowQuickActivity((v) => !v)
      const copilot = CLINICAL_RULES.exerciseCopilot
      return [
        {
          text:
            copilot.enabled && copilot.guidanceText
              ? copilot.guidanceText
              : copilot.honestMissingDataText,
          options: [{ id: 'nav:exercises', label: 'Ver Ejercicios' }],
        },
      ]
    }

    let turn: Turn
    if (id) {
      turn = handleOption(
        current,
        id === 'qa:glucose' ? 'start:glucose' : id === 'qa:meal' ? 'start:meal' : id,
        ctx(),
      )
    } else {
      if (isImportIntent(text)) return [{ text: IMPORT_TEXT, showImporter: true }]
      if (detectContext(text) === 'analysis') {
        const replies: Reply2[] = [
          { text: analysisText(ops, readings, iob, insulinEvents, activityEvents, now) },
        ]
        const last = buildSummary(ops, readings, now).last?.value
        const sug = suggestMood(
          text,
          mood,
          { cooldownUntil, suggestedThisSession: suggestedCount.current },
          now,
          isCriticalGlucose(last),
        )
        if (sug) {
          suggestedCount.current += 1
          replies.push({
            text: `Para revisar esto con más profundidad, ${MOODS[sug.mood].name} (${MOODS[sug.mood].summary.toLowerCase()}) puede servirte. ¿Cambio por hoy? Solo cambia cómo te lo presento: las alertas y los cálculos no cambian.`,
            options: [
              {
                id: `mood:accept:${sug.mood}:${sug.context}`,
                label: `Cambiar a ${MOODS[sug.mood].name} por hoy`,
              },
              { id: `mood:reject:${sug.context}`, label: 'Ahora no' },
            ],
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
    if (t.error) {
      setError(t.error)
      return
    }
    setError(null)
    await persist(t, null)
  }

  const handleQuickInsulinSave = () => {
    if (!onAddInsulinEvent) return
    const parsed = Number(quickUnits)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    onAddInsulinEvent({ kind: quickKind, units: parsed })
    setQuickUnits('')
    setShowQuickInsulin(false)
  }

  const handleQuickActivitySave = () => {
    if (!onAddActivityEvent) return
    const mins = Number(quickActivityMinutes)
    if (!quickActivityName.trim() || !Number.isFinite(mins) || mins <= 0) return
    onAddActivityEvent({
      name: quickActivityName.trim(),
      minutes: mins,
      intensity: quickActivityIntensity,
    })
    setQuickActivityName('')
    setShowQuickActivity(false)
  }

  const readOnly = !current || current.status !== 'open'

  return (
    <div className="page-content chat-home">
      <div className="op-bar">
        <button
          type="button"
          className="secondary-button small-button"
          onClick={() => void newOp()}
        >
          Nueva operación
        </button>
        <button
          type="button"
          className="secondary-button small-button"
          onClick={() => setShowHistory((v) => !v)}
          aria-expanded={showHistory}
        >
          Historial ({ops.length})
        </button>

        <div className="topbar-more" style={{ display: 'inline-flex' }} ref={contextMenuRef}>
          <button
            type="button"
            className="topbar-more-trigger"
            aria-expanded={contextMenuOpen}
            aria-haspopup="menu"
            onClick={() => setContextMenuOpen((o) => !o)}
          >
            <span>Cambio de rutina</span>
            <span className="topbar-more-caret">{contextMenuOpen ? '▴' : '▾'}</span>
          </button>

          {contextMenuOpen && (
            <div className="topbar-more-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className={`topbar-more-item ${activeMicroDialogue === 'alcohol' ? 'active' : ''}`}
                onClick={() => openContextTopic('alcohol')}
              >
                <span>Alcohol</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={`topbar-more-item ${activeMicroDialogue === 'out_of_routine_meal' ? 'active' : ''}`}
                onClick={() => openContextTopic('out_of_routine_meal')}
              >
                <span>Comida fuera de rutina</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {iob && (
        <div className="iob-card">
          <div>
            <span className="iob-label">INSULINA ACTIVA ESTIMADA (IOB)</span>
            <strong>
              {iob.valueU} <small>U</small>
            </strong>
            <p>{iob.honestNote}</p>
          </div>
          <div className="iob-visual">
            <span>
              Insulina: {insulinEvents.length} · Actividad: {activityEvents.length}
            </span>
            <small>
              {CLINICAL_RULES.exerciseCopilot.enabled
                ? 'Copiloto activo'
                : 'Copiloto en espera de reglas clínicas'}
            </small>
          </div>
        </div>
      )}

      {contextLogs.length > 0 && (
        <div className="event-list">
          {contextLogs.map((entry, idx) => (
            <div className="event-row" key={`${entry}-${idx}`}>
              <div>
                <strong>Contexto registrado</strong>
                <small>{entry}</small>
              </div>
            </div>
          ))}
        </div>
      )}

      {showQuickInsulin && (
        <div className="add-food-panel">
          <h3>Registro rápido de insulina</h3>
          <label className="field-label" htmlFor="chat-quick-insulin-kind">
            Tipo
          </label>
          <select
            id="chat-quick-insulin-kind"
            className="text-input"
            value={quickKind}
            onChange={(e) => setQuickKind(e.target.value as InsulinKind)}
          >
            <option value="rapid">Rápida</option>
            <option value="basal">Basal</option>
          </select>
          <label className="field-label" htmlFor="chat-quick-insulin-units">
            Unidades (U)
          </label>
          <input
            id="chat-quick-insulin-units"
            className="text-input"
            type="number"
            min="0.1"
            step="0.5"
            value={quickUnits}
            onChange={(e) => setQuickUnits(e.target.value)}
          />
          <div className="panel-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowQuickInsulin(false)}
            >
              Cerrar
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleQuickInsulinSave}
            >
              Guardar insulina
            </button>
          </div>
        </div>
      )}

      {showQuickActivity && (
        <div className="add-food-panel">
          <h3>Registro rápido de actividad</h3>
          <label className="field-label" htmlFor="chat-quick-activity-name">
            Actividad
          </label>
          <input
            id="chat-quick-activity-name"
            className="text-input"
            placeholder="Ej. Caminata"
            value={quickActivityName}
            onChange={(e) => setQuickActivityName(e.target.value)}
          />
          <label className="field-label" htmlFor="chat-quick-activity-minutes">
            Minutos
          </label>
          <input
            id="chat-quick-activity-minutes"
            className="text-input"
            type="number"
            min="1"
            step="1"
            value={quickActivityMinutes}
            onChange={(e) => setQuickActivityMinutes(e.target.value)}
          />
          <label className="field-label" htmlFor="chat-quick-activity-intensity">
            Intensidad
          </label>
          <select
            id="chat-quick-activity-intensity"
            className="text-input"
            value={quickActivityIntensity}
            onChange={(e) => setQuickActivityIntensity(e.target.value as ActivityIntensity)}
          >
            <option value="low">Baja / suave</option>
            <option value="moderate">Moderada</option>
            <option value="high">Alta</option>
          </select>
          <div className="panel-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowQuickActivity(false)}
            >
              Cerrar
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleQuickActivitySave}
            >
              Guardar actividad
            </button>
          </div>
        </div>
      )}

      {activeMicroDialogue && (
        <MicroDialoguePanel
          topic={activeMicroDialogue}
          onClose={() => setActiveMicroDialogue(null)}
          onSubmitContext={handleMicroDialogueSubmit}
        />
      )}

      {storageError && (
        <p role="alert" className="op-warn">
          {storageError}
        </p>
      )}
      {showHistory && (
        <OperationsPanel
          ops={ops}
          currentId={currentId}
          events={events}
          onSelect={(id) => {
            const op = ops.find((o) => o.id === id)
            if (op) void show(op)
          }}
          onClose={(id) => void closeById(id)}
          onReopen={(id) => void reopenById(id)}
        />
      )}

      {current && (
        <p className="op-meta">
          Operación: <strong>{current.title}</strong> ·{' '}
          {current.status === 'open' ? 'abierta' : 'cerrada'}
          {current.status === 'closed' && (
            <>
              {' '}
              ·{' '}
              <button
                type="button"
                className="text-button"
                onClick={() => void reopenById(current.id)}
              >
                Retomar
              </button>
            </>
          )}
        </p>
      )}

      {loaded ? (
        <Chatbot
          key={chatKey}
          initialMessages={initial}
          readyToAnimate={readyToAnimate}
          existingReadings={readings}
          onImportReadings={onImportReadings}
          onSendMessage={onSendMessage}
          savedSignal={savedSignal}
          welcome={welcome}
          headerExtra={<MoodSwitcher />}
        />
      ) : (
        <div className="chat-loader-wrap">
          <DragonflyLoader theme={theme} text="Preparando tu chat..." />
        </div>
      )}

      {error && (
        <p role="alert" className="op-warn">
          {error}
        </p>
      )}

      {current && (current.meal || current.glucose) && (
        <div className="op-cards">
          {current.status === 'closed' && (
            <p className="op-meta">Operación cerrada: para editarla, retómala.</p>
          )}
          {current.meal && (
            <details className="op-card" open>
              <summary>Comida</summary>
              <MealCard
                key={current.id}
                op={current}
                foods={foods}
                disabled={readOnly}
                onEdit={(e) => void edit(e)}
              />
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