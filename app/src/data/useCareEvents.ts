import { useCallback, useEffect, useMemo, useState } from 'react'

export type InsulinKind = 'rapid' | 'basal'
export type ActivityIntensity = 'low' | 'moderate' | 'high'

export interface InsulinEvent {
  id: string
  kind: InsulinKind
  units: number
  recordedAt: string
  active: boolean
  note?: string
}

export interface ActivityEvent {
  id: string
  name: string
  minutes: number
  intensity: ActivityIntensity
  recordedAt: string
  note?: string
}

export interface IobSummary {
  valueU: number
  activeBolusCount: number
  hasData: boolean
  isEstimated: boolean
  durationHours: number
  honestNote: string
}

const DEFAULT_IOB_DURATION_HOURS = 4
const IOB_REFRESH_INTERVAL_MS = 60_000

export function computeActiveBolusIob(
  events: InsulinEvent[],
  nowMs: number,
  durationHours: number = DEFAULT_IOB_DURATION_HOURS,
): IobSummary {
  if (durationHours <= 0) {
    return {
      valueU: 0,
      activeBolusCount: 0,
      hasData: false,
      isEstimated: false,
      durationHours: DEFAULT_IOB_DURATION_HOURS,
      honestNote: 'Sin registros de insulina rápida todavía.',
    }
  }

  const rapidEvents = events.filter(
    (item) => item.kind === 'rapid' && item.active && Number.isFinite(item.units) && item.units > 0,
  )

  if (rapidEvents.length === 0) {
    return {
      valueU: 0,
      activeBolusCount: 0,
      hasData: false,
      isEstimated: false,
      durationHours,
      honestNote: 'Sin registros de insulina rápida todavía.',
    }
  }

  let total = 0
  let activeCount = 0
  const durationMs = durationHours * 3600 * 1000

  for (const item of rapidEvents) {
    const eventMs = new Date(item.recordedAt).getTime()
    if (!Number.isFinite(eventMs)) continue
    const elapsedMs = nowMs - eventMs
    if (elapsedMs >= 0 && elapsedMs < durationMs) {
      const remainingFraction = 1 - elapsedMs / durationMs
      total += item.units * remainingFraction
      activeCount += 1
    }
  }

  const rounded = Math.round(total * 10000) / 10000

  return {
    valueU: rounded,
    activeBolusCount: activeCount,
    hasData: true,
    isEstimated: activeCount > 0,
    durationHours,
    honestNote:
      activeCount > 0
        ? `IOB estimado sobre ${activeCount} registro(s) de rápida en ventana de ${durationHours} h.`
        : 'Sin bolos rápidos dentro de la ventana activa.',
  }
}

export function useCareEvents(iobDurationHours: number = DEFAULT_IOB_DURATION_HOURS) {
  const [insulinEvents, setInsulinEvents] = useState<InsulinEvent[]>([])
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([])
  const [nowMs, setNowMs] = useState<number>(0)

  useEffect(() => {
    const syncClock = () => {
      setNowMs(new Date().getTime())
    }

    syncClock()
    const intervalId = window.setInterval(syncClock, IOB_REFRESH_INTERVAL_MS)
    return () => window.clearInterval(intervalId)
  }, [])

  const addInsulinEvent = useCallback(
    (input: { kind: InsulinKind; units: number; recordedAt?: string; note?: string }) => {
      if (!Number.isFinite(input.units) || input.units <= 0) return null
      const timestampMs = new Date().getTime()
      const created: InsulinEvent = {
        id: `ins-${timestampMs}-${Math.random().toString(36).slice(2, 7)}`,
        kind: input.kind,
        units: input.units,
        recordedAt: input.recordedAt ?? new Date(timestampMs).toISOString(),
        active: true,
        note: input.note?.trim() || undefined,
      }
      setNowMs(timestampMs)
      setInsulinEvents((current) => [created, ...current])
      return created
    },
    [],
  )

  const addActivityEvent = useCallback(
    (input: {
      name: string
      minutes: number
      intensity: ActivityIntensity
      recordedAt?: string
      note?: string
    }) => {
      if (!input.name.trim() || !Number.isFinite(input.minutes) || input.minutes <= 0) {
        return null
      }
      const timestampMs = new Date().getTime()
      const created: ActivityEvent = {
        id: `act-${timestampMs}-${Math.random().toString(36).slice(2, 7)}`,
        name: input.name.trim(),
        minutes: input.minutes,
        intensity: input.intensity,
        recordedAt: input.recordedAt ?? new Date(timestampMs).toISOString(),
        note: input.note?.trim() || undefined,
      }
      setNowMs(timestampMs)
      setActivityEvents((current) => [created, ...current])
      return created
    },
    [],
  )

  const removeInsulinEvent = useCallback((id: string) => {
    setInsulinEvents((current) => current.filter((item) => item.id !== id))
  }, [])

  const removeActivityEvent = useCallback((id: string) => {
    setActivityEvents((current) => current.filter((item) => item.id !== id))
  }, [])

  const iob = useMemo(
    () => computeActiveBolusIob(insulinEvents, nowMs, iobDurationHours),
    [insulinEvents, nowMs, iobDurationHours],
  )

  return {
    insulinEvents,
    activityEvents,
    iob,
    addInsulinEvent,
    addActivityEvent,
    removeInsulinEvent,
    removeActivityEvent,
  }
}