import { MemoryTtlCache } from '../cache'
import { classifyFetchError, createApiError } from '../errors'
import type {
  ApiResult,
  ExerciseCatalogItem,
  ExerciseProvider,
  ExerciseSearchQuery,
} from '../types'

export interface ExerciseClientOptions {
  baseUrl?: string
  timeoutMs?: number
  cacheTtlMs?: number
  fetcher?: typeof fetch
  cache?: MemoryTtlCache
}

const DEFAULT_TIMEOUT_MS = 6000
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000

export function createExerciseClient(options: ExerciseClientOptions = {}): ExerciseProvider {
  const baseUrl = (options.baseUrl ?? '').trim().replace(/\/+$/, '')
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
  const fetcher = options.fetcher ?? fetch
  const cache = options.cache ?? new MemoryTtlCache()

  return {
    async searchExercises(input: ExerciseSearchQuery): Promise<ApiResult<ExerciseCatalogItem[]>> {
      const normalizedQuery = input.query.trim().toLowerCase()
      const limit = input.limit ?? 20

      if (!normalizedQuery) {
        return createApiError<ExerciseCatalogItem[]>(
          'invalid_payload',
          'Debes indicar un término de búsqueda para ejercicios.',
        )
      }

      if (!baseUrl) {
        return createApiError<ExerciseCatalogItem[]>(
          'unconfigured',
          'La URL del servicio de ejercicios no está configurada.',
        )
      }

      const cacheKey = `exercises:${baseUrl}:${normalizedQuery}:${limit}`
      const cached = cache.get<ExerciseCatalogItem[]>(cacheKey)
      if (cached) {
        return {
          ok: true,
          data: cached,
          fromCache: true,
        }
      }

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)

      try {
        const url = `${baseUrl}?q=${encodeURIComponent(normalizedQuery)}&limit=${limit}`
        const response = await fetcher(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })

        if (!response.ok) {
          return createApiError<ExerciseCatalogItem[]>(
            'http_error',
            `Error al consultar el catálogo de ejercicios (${response.status}).`,
            response.status,
          )
        }

        const raw = (await response.json()) as unknown
        if (!Array.isArray(raw)) {
          return createApiError<ExerciseCatalogItem[]>(
            'invalid_payload',
            'La respuesta del servicio de ejercicios no tiene el formato esperado.',
          )
        }

        const items: ExerciseCatalogItem[] = raw
          .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
          .map((item, idx) => ({
            id: String(item.id ?? idx),
            name: String(item.name ?? ''),
            category: typeof item.category === 'string' ? item.category : undefined,
            muscles: Array.isArray(item.muscles) ? item.muscles.map(String) : undefined,
            equipment: Array.isArray(item.equipment) ? item.equipment.map(String) : undefined,
          }))
          .filter((item) => item.name.length > 0)

        cache.set(cacheKey, items, cacheTtlMs)

        return {
          ok: true,
          data: items,
          fromCache: false,
        }
      } catch (err) {
        return classifyFetchError<ExerciseCatalogItem[]>(
          err,
          'No fue posible conectarse al servicio de ejercicios.',
        )
      } finally {
        clearTimeout(timer)
      }
    },
  }
}