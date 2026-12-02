import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useCheckinsQuery } from '@/api/queries'
import { mockLogto } from '@/test/mockLogto'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { Providers } from '../providers'

function CheckinsCount() {
  const query = useCheckinsQuery({})
  if (query.isError) return <div>error</div>
  return <div>{query.data ? `total ${query.data.total}` : 'loading'}</div>
}

const unauthorized = () =>
  server.use(
    http.get(`${API}/checkins`, () =>
      HttpResponse.json({ detail: 'Invalid authentication credentials' }, { status: 401 }),
    ),
  )

test('sends the Logto access token to the API', async () => {
  let auth: string | null = null
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      auth = request.headers.get('Authorization')
      return HttpResponse.json({ items: [], total: 0, limit: 50, offset: 0 })
    }),
  )
  mockLogto({ getAccessToken: vi.fn(async () => 'jwt-from-logto') })
  render(
    <Providers>
      <CheckinsCount />
    </Providers>,
  )
  expect(await screen.findByText('total 0')).toBeInTheDocument()
  expect(auth).toBe('Bearer jwt-from-logto')
})

test('401 from api triggers sign in again', async () => {
  unauthorized()
  const { signIn } = mockLogto({ getAccessToken: vi.fn(async () => 'expired') })
  render(
    <Providers>
      <CheckinsCount />
    </Providers>,
  )
  await waitFor(() => expect(signIn).toHaveBeenCalledWith(`${window.location.origin}/callback`))
})

test('401 right after a re-login does not loop back to Logto', async () => {
  unauthorized()
  sessionStorage.setItem('auth:reauth', '1')
  const { signIn } = mockLogto()
  render(
    <Providers>
      <CheckinsCount />
    </Providers>,
  )
  expect(await screen.findByText('error')).toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
})

test('a successful response clears the re-login guard', async () => {
  sessionStorage.setItem('auth:reauth', '1')
  mockLogto()
  render(
    <Providers>
      <CheckinsCount />
    </Providers>,
  )
  expect(await screen.findByText('total 5')).toBeInTheDocument()
  expect(sessionStorage.getItem('auth:reauth')).toBeNull()
})

test('client errors are not retried', async () => {
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, () => {
      calls += 1
      return HttpResponse.json({ detail: 'bad' }, { status: 422 })
    }),
  )
  mockLogto()
  render(
    <Providers>
      <CheckinsCount />
    </Providers>,
  )
  expect(await screen.findByText('error')).toBeInTheDocument()
  expect(calls).toBe(1)
})
