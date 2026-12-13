import { useCallback, useEffect, useState } from 'react'
import { appDb } from '../storage/db'
import type { GlucoseReading } from '../utils/GlucoseCsvImporter'

const byDate = (a: GlucoseReading, b: GlucoseReading) => b.recordedAt.localeCompare(a.recordedAt)

// Lecturas importadas: se guardan en el dispositivo y se comparten entre Home y Registrar.
export function useGlucoseReadings() {
  const [readings, setReadings] = useState<GlucoseReading[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    appDb.glucoseReadings.toArray()
      .then((rows) => { if (!cancelled) setReadings(rows.sort(byDate)) })
      .catch(() => { if (!cancelled) setError('No pude leer las lecturas guardadas en este dispositivo.') })
      .finally(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [])

  const importReadings = useCallback(async (incoming: GlucoseReading[]) => {
    setReadings((cur) => {
      const m = new Map(cur.map((r) => [r.id, r]))
      incoming.forEach((r) => m.set(r.id, r))
      return [...m.values()].sort(byDate)
    })
    try { await appDb.glucoseReadings.bulkPut(incoming); setError(null) }
    catch { setError('No pude guardar las lecturas importadas. Se perderán si cierras la app.') }
  }, [])

  return { readings, loaded, error, importReadings }
}
