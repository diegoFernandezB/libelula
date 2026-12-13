export type ApiProviderKind = 'exercises' | 'chat'

export type ApiErrorCode =
  | 'network_error'
  | 'timeout'
  | 'http_error'
  | 'invalid_payload'
  | 'unconfigured'

export interface ApiResult<T> {
  ok: boolean
  data?: T
  fromCache?: boolean
  error?: {
    code: ApiErrorCode
    message: string
    status?: number
  }
}

export interface ExerciseCatalogItem {
  id: string
  name: string
  category?: string
  muscles?: string[]
  equipment?: string[]
}

export interface ExerciseSearchQuery {
  query: string
  limit?: number
}

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatContextSnapshot {
  mood?: string
  iobU?: number | null
  lastGlucoseMgDl?: number | null
  hasCareParameters?: boolean
}

export interface ChatCompletionRequest {
  messages: ChatMessageInput[]
  context?: ChatContextSnapshot
}

export interface ChatCompletionResponse {
  reply: string
  provider: string
  model?: string
}

export interface ExerciseProvider {
  searchExercises(input: ExerciseSearchQuery): Promise<ApiResult<ExerciseCatalogItem[]>>
}

export interface ChatAiProvider {
  completeChat(input: ChatCompletionRequest): Promise<ApiResult<ChatCompletionResponse>>
}