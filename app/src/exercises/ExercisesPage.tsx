import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon, PageHeading } from '../components/ui'
import {
  createExerciseClient,
  MemoryTtlCache,
  type ApiErrorCode,
  type ExerciseCatalogItem,
} from '../api'

export interface ExercisesPageProps {
  apiBaseUrl?: string
}

const MIN_QUERY_LENGTH = 2

export function ExercisesPage({ apiBaseUrl }: ExercisesPageProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ExerciseCatalogItem[]>([])
  const [fromCache, setFromCache] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorCode, setErrorCode] = useState<ApiErrorCode | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const sharedCache = useMemo(() => new MemoryTtlCache(), [])
  const resolvedBaseUrl = useMemo(() => {
    if (typeof apiBaseUrl === 'string' && apiBaseUrl.trim()) {
      return apiBaseUrl.trim()
    }
    const envUrl =
      typeof import.meta !== 'undefined' &&
      typeof import.meta.env !== 'undefined' &&
      typeof import.meta.env.VITE_EXERCISES_API_URL === 'string'
        ? import.meta.env.VITE_EXERCISES_API_URL
        : ''
    return envUrl.trim()
  }, [apiBaseUrl])

  const client = useMemo(
    () =>
      createExerciseClient({
        baseUrl: resolvedBaseUrl,
        cache: sharedCache,
        cacheTtlMs: 5 * 60 * 1000,
        timeoutMs: 6000,
      }),
    [resolvedBaseUrl, sharedCache],
  )

  const runSearch = useCallback(
    async (term: string, signalCancelled: () => boolean) => {
      const trimmed = term.trim()
      if (trimmed.length < MIN_QUERY_LENGTH) {
        setResults([])
        setFromCache(false)
        setErrorCode(null)
        setErrorMessage(null)
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorCode(null)
      setErrorMessage(null)

      const res = await client.searchExercises({ query: trimmed, limit: 20 })
      if (signalCancelled()) return

      setIsLoading(false)
      if (!res.ok) {
        setResults([])
        setFromCache(false)
        setErrorCode(res.error?.code ?? 'network_error')
        setErrorMessage(res.error?.message ?? 'No fue posible obtener los ejercicios.')
        return
      }

      setResults(res.data ?? [])
      setFromCache(Boolean(res.fromCache))
    },
    [client],
  )

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      void runSearch(query, () => cancelled)
    }, 250)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, reloadNonce, runSearch])

  const handleRetry = () => {
    setReloadNonce((n) => n + 1)
  }

  const handleClearCache = () => {
    sharedCache.clear()
    setFromCache(false)
    setReloadNonce((n) => n + 1)
  }

  const trimmedQuery = query.trim()

  return (
    <div className="page-content narrow-content">
      <PageHeading
        eyebrow="EJERCICIOS"
        title="Catálogo de ejercicios"
        description="Busca movimientos y actividades para explorar opciones generales."
      />

      <div role="note" className="dose-placeholder">
        <span className="info-mark">i</span>
        <div>
          <strong>Aviso de seguridad clínica</strong>
          <p>
            No indica cuánto ni cuándo ejercitarte. Este catálogo solo lista ejercicios de
            referencia y no calcula ajustes de insulina o carbohidratos.
          </p>
        </div>
      </div>

      <div className="add-food-panel">
        <label className="field-label" htmlFor="exercise-search-input">
          Buscar ejercicio (mínimo {MIN_QUERY_LENGTH} letras)
        </label>
        <input
          id="exercise-search-input"
          className="text-input"
          type="search"
          placeholder="Ej. caminata, bicicleta, yoga"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="panel-actions">
          <button
            type="button"
            className="secondary-button small-button"
            onClick={handleRetry}
            disabled={isLoading || trimmedQuery.length < MIN_QUERY_LENGTH}
          >
            Reintentar
          </button>
          <button
            type="button"
            className="secondary-button small-button"
            onClick={handleClearCache}
            disabled={isLoading}
          >
            Limpiar caché
          </button>
        </div>

        {trimmedQuery.length < MIN_QUERY_LENGTH && (
          <p className="op-meta">Escribe al menos 2 letras para buscar.</p>
        )}

        {isLoading && <p className="op-meta">Buscando ejercicios...</p>}

        {!isLoading && errorMessage && (
          <div role="alert" className="op-warn">
            <strong>
              {errorCode === 'unconfigured'
                ? 'Servicio de ejercicios sin configurar'
                : 'No se pudo completar la búsqueda'}
            </strong>
            <p>{errorMessage}</p>
          </div>
        )}

        {!isLoading && !errorMessage && trimmedQuery.length >= MIN_QUERY_LENGTH && (
          <>
            <p className="op-meta">
              {results.length} resultado{results.length === 1 ? '' : 's'}
              {fromCache ? ' · Desde caché' : ' · Consulta en vivo'}
            </p>

            {results.length === 0 ? (
              <p className="op-meta">No se encontraron ejercicios para «{trimmedQuery}».</p>
            ) : (
              <div className="event-list">
                {results.map((item) => (
                  <div className="event-row" key={item.id}>
                    <span className="event-icon meal">
                      <Icon>activity</Icon>
                    </span>
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {[
                          item.category,
                          item.muscles && item.muscles.length > 0
                            ? `Músculos: ${item.muscles.join(', ')}`
                            : null,
                          item.equipment && item.equipment.length > 0
                            ? `Equipo: ${item.equipment.join(', ')}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Detalle general'}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}