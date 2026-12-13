import { MemoryTtlCache } from '../cache'
import { classifyFetchError, createApiError } from '../errors'
import type {
  ApiResult,
  ChatAiProvider,
  ChatCompletionRequest,
  ChatCompletionResponse,
} from '../types'

export interface ChatClientOptions {
  endpointUrl?: string
  providerName?: string
  timeoutMs?: number
  cacheTtlMs?: number
  fetcher?: typeof fetch
  cache?: MemoryTtlCache
}

const DEFAULT_TIMEOUT_MS = 10000
const DEFAULT_CACHE_TTL_MS = 60 * 1000

export function createChatClient(options: ChatClientOptions = {}): ChatAiProvider {
  const endpointUrl = (options.endpointUrl ?? '').trim()
  const providerName = options.providerName ?? 'external-chat-provider'
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
  const fetcher = options.fetcher ?? fetch
  const cache = options.cache ?? new MemoryTtlCache()

  return {
    async completeChat(input: ChatCompletionRequest): Promise<ApiResult<ChatCompletionResponse>> {
      if (!Array.isArray(input.messages) || input.messages.length === 0) {
        return createApiError<ChatCompletionResponse>(
          'invalid_payload',
          'Se requiere al menos un mensaje para consultar al asistente.',
        )
      }

      if (!endpointUrl) {
        return createApiError<ChatCompletionResponse>(
          'unconfigured',
          'El endpoint del proveedor de IA no está configurado.',
        )
      }

      const cacheKey = `chat:${endpointUrl}:${JSON.stringify(input)}`
      const cached = cache.get<ChatCompletionResponse>(cacheKey)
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
        const response = await fetcher(endpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(input),
          signal: controller.signal,
        })

        if (!response.ok) {
          return createApiError<ChatCompletionResponse>(
            'http_error',
            `Error del proveedor de IA (${response.status}).`,
            response.status,
          )
        }

        const raw = (await response.json()) as Record<string, unknown>
        const reply = typeof raw.reply === 'string' ? raw.reply.trim() : ''

        if (!reply) {
          return createApiError<ChatCompletionResponse>(
            'invalid_payload',
            'La respuesta del proveedor de IA no contiene texto válido.',
          )
        }

        const payload: ChatCompletionResponse = {
          reply,
          provider: typeof raw.provider === 'string' ? raw.provider : providerName,
          model: typeof raw.model === 'string' ? raw.model : undefined,
        }

        cache.set(cacheKey, payload, cacheTtlMs)

        return {
          ok: true,
          data: payload,
          fromCache: false,
        }
      } catch (err) {
        return classifyFetchError<ChatCompletionResponse>(
          err,
          'No fue posible conectarse con el proveedor de IA.',
        )
      } finally {
        clearTimeout(timer)
      }
    },
  }
}