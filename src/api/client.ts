export const API_PREFIX = '/api/v1/contactless_checkin'

/**
 * Ошибка запроса к API: HTTP-статус и текст для пользователя из `detail` FastAPI.
 * `status: 0` — запрос не дошёл до сервера, `401` — ещё и когда не удалось получить токен.
 */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(`API ${status}: ${detail}`)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

/** Текст для любого 401: бэкенд отвечает по-английски, а причина для пользователя одна. */
export const SESSION_EXPIRED = 'Сессия истекла, войдите снова'

export type GetToken = () => Promise<string | null | undefined>

export type Query = Record<string, string | number | undefined>

export type RequestOptions = Omit<RequestInit, 'body'> & {
  query?: Query
  /** Обычный объект уходит JSON, `FormData` как есть (multipart с boundary ставит сам fetch). */
  body?: BodyInit | object | null
}

export interface ApiClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>
}

export interface ApiClientOptions {
  baseUrl: string
  getToken: GetToken
  fetchFn?: typeof fetch
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  )
}

/** FastAPI отдаёт `detail` строкой для HTTPException и массивом для ошибок валидации (422). */
async function readDetail(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json()
    if (data && typeof data === 'object' && 'detail' in data) {
      const { detail } = data
      if (typeof detail === 'string') return detail
      if (Array.isArray(detail) && typeof detail[0]?.msg === 'string') return detail[0].msg
    }
  } catch {
    // тело не JSON: прокси, таймаут, HTML-страница ошибки
  }
  return response.statusText || `HTTP ${response.status}`
}

export function createApiClient({
  baseUrl,
  getToken,
  fetchFn = (...args) => fetch(...args),
}: ApiClientOptions): ApiClient {
  return {
    async request<T>(
      path: string,
      { query, body, headers: initHeaders, ...init }: RequestOptions = {},
    ): Promise<T> {
      const url = new URL(baseUrl.replace(/\/+$/, '') + API_PREFIX + path)
      for (const [key, value] of Object.entries(query ?? {})) {
        if (value !== undefined) url.searchParams.set(key, String(value))
      }

      const headers = new Headers(initHeaders)
      let token: string | null | undefined
      try {
        token = await getToken()
      } catch {
        // Сессия Logto истекла или отозвана: та же обработка, что у 401 от API, — повторный вход.
        throw new ApiError(401, SESSION_EXPIRED)
      }
      if (token) headers.set('Authorization', `Bearer ${token}`)

      let payload: BodyInit | null | undefined
      if (body == null || isRawBody(body)) {
        payload = body
      } else {
        headers.set('Content-Type', 'application/json')
        payload = JSON.stringify(body)
      }

      let response: Response
      try {
        response = await fetchFn(url, { ...init, headers, body: payload })
      } catch (error) {
        // Отмену (TanStack Query отменяет устаревшие запросы) отдаём как есть, это не сбой.
        if (error instanceof DOMException && error.name === 'AbortError') throw error
        // Нет сети, CORS, DNS: fetch не различает их и бросает TypeError.
        throw new ApiError(0, 'Нет связи с сервером')
      }
      if (response.status === 401) throw new ApiError(401, SESSION_EXPIRED)
      if (!response.ok) throw new ApiError(response.status, await readDetail(response))
      if (response.status === 204) return undefined as T
      return (await response.json()) as T
    },
  }
}
