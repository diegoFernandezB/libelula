import type { ApiErrorCode, ApiResult } from './types'

export function createApiError<T>(
  code: ApiErrorCode,
  message: string,
  status?: number,
): ApiResult<T> {
  return {
    ok: false,
    error: {
      code,
      message,
      status,
    },
  }
}

export function classifyFetchError<T>(err: unknown, fallbackMessage: string): ApiResult<T> {
  if (err instanceof Error && err.name === 'AbortError') {
    return createApiError<T>('timeout', 'La solicitud superó el tiempo de espera.')
  }
  if (err instanceof Error && err.message) {
    return createApiError<T>('network_error', fallbackMessage)
  }
  return createApiError<T>('network_error', fallbackMessage)
}