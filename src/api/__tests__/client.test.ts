// @vitest-environment node
// API-тестам не нужен DOM, а jsdom подменяет File/FormData и ломает multipart через fetch из Node.
import { http, HttpResponse } from 'msw'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { ApiError, createApiClient } from '../client'

const client = createApiClient({ baseUrl: 'https://api.test', getToken: async () => 'tok' })

test('adds bearer token and prefix', async () => {
  server.use(
    http.get(`${API}/ping`, ({ request }) =>
      HttpResponse.json({ auth: request.headers.get('Authorization') }),
    ),
  )
  await expect(client.request('/ping')).resolves.toEqual({ auth: 'Bearer tok' })
})

test('sends no authorization header without a token', async () => {
  server.use(
    http.get(`${API}/ping`, ({ request }) =>
      HttpResponse.json({ auth: request.headers.get('Authorization') }),
    ),
  )
  const anonymous = createApiClient({ baseUrl: 'https://api.test', getToken: async () => null })
  await expect(anonymous.request('/ping')).resolves.toEqual({ auth: null })
})

test('401 gets one russian message instead of the backend text', async () => {
  server.use(
    http.get(`${API}/ping`, () =>
      HttpResponse.json({ detail: 'Invalid authentication credentials' }, { status: 401 }),
    ),
  )
  await expect(client.request('/ping')).rejects.toMatchObject({
    name: 'ApiError',
    status: 401,
    detail: 'Сессия истекла, войдите снова',
  })
})

test('throws ApiError with detail string from FastAPI', async () => {
  server.use(
    http.get(`${API}/ping`, () =>
      HttpResponse.json({ detail: 'Check-in not found' }, { status: 404 }),
    ),
  )
  await expect(client.request('/ping')).rejects.toMatchObject({
    name: 'ApiError',
    status: 404,
    detail: 'Check-in not found',
  })
})

test('takes first msg from 422 detail array', async () => {
  server.use(
    http.get(`${API}/ping`, () =>
      HttpResponse.json(
        { detail: [{ loc: [], msg: 'field required', type: 'missing' }] },
        { status: 422 },
      ),
    ),
  )
  const error = await client.request('/ping').catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 422, detail: 'field required' })
})

test('falls back to status text when the error body is not json', async () => {
  server.use(
    http.get(
      `${API}/ping`,
      () => new HttpResponse('oops', { status: 502, statusText: 'Bad Gateway' }),
    ),
  )
  await expect(client.request('/ping')).rejects.toMatchObject({
    status: 502,
    detail: 'Bad Gateway',
  })
})

test('serializes query and skips undefined', async () => {
  let url = ''
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      url = request.url
      return HttpResponse.json({})
    }),
  )
  await client.request('/checkins', { query: { hotel_id: '1', status: undefined, limit: 50 } })
  expect(url.endsWith('/checkins?hotel_id=1&limit=50')).toBe(true)
})

test('sends a plain object body as json', async () => {
  let contentType: string | null = null
  let body: unknown
  server.use(
    http.post(`${API}/echo`, async ({ request }) => {
      contentType = request.headers.get('Content-Type')
      body = await request.json()
      return HttpResponse.json({})
    }),
  )
  await client.request('/echo', { method: 'POST', body: { a: 1 } })
  expect(contentType).toBe('application/json')
  expect(body).toEqual({ a: 1 })
})

test('returns undefined for 204', async () => {
  server.use(http.delete(`${API}/thing`, () => new HttpResponse(null, { status: 204 })))
  await expect(client.request('/thing', { method: 'DELETE' })).resolves.toBeUndefined()
})

test('token failure becomes ApiError 401 so the app sends the user to sign in', async () => {
  const fetchFn = vi.fn<typeof fetch>()
  const expired = createApiClient({
    baseUrl: 'https://api.test',
    getToken: async () => {
      throw new Error('refresh token expired')
    },
    fetchFn,
  })
  await expect(expired.request('/ping')).rejects.toMatchObject({ name: 'ApiError', status: 401 })
  expect(fetchFn).not.toHaveBeenCalled()
})

test('network failure becomes ApiError 0 with a readable message', async () => {
  const offline = createApiClient({
    baseUrl: 'https://api.test',
    getToken: async () => 'tok',
    fetchFn: async () => {
      throw new TypeError('Failed to fetch')
    },
  })
  await expect(offline.request('/ping')).rejects.toMatchObject({
    name: 'ApiError',
    status: 0,
    detail: 'Нет связи с сервером',
  })
})

test('aborted request is rethrown as is, not as a network error', async () => {
  const controller = new AbortController()
  controller.abort()
  const error = await client
    .request('/ping', { signal: controller.signal })
    .catch((e: unknown) => e)
  expect(error).not.toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ name: 'AbortError' })
})
