import { screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { mockLogto } from '@/test/mockLogto'
import { renderWithProviders } from '@/test/renderWithProviders'
import { RequireAuth } from '../RequireAuth'

const protectedRoutes = (
  <Routes>
    <Route element={<RequireAuth />}>
      <Route path="/checkins/:id" element={<div>secret</div>} />
    </Route>
  </Routes>
)

test('redirects unauthenticated user to Logto sign in with /callback', async () => {
  const { signIn } = mockLogto({ isAuthenticated: false })
  renderWithProviders(protectedRoutes, { route: '/checkins/42?tab=docs' })
  await waitFor(() => expect(signIn).toHaveBeenCalledWith(`${window.location.origin}/callback`))
  expect(signIn).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('secret')).not.toBeInTheDocument()
})

test('remembers the requested page to return to after sign in', async () => {
  mockLogto({ isAuthenticated: false })
  renderWithProviders(protectedRoutes, { route: '/checkins/42?tab=docs' })
  await waitFor(() => expect(sessionStorage.getItem('auth:returnTo')).toBe('/checkins/42?tab=docs'))
})

test('renders outlet when authenticated', () => {
  mockLogto({ isAuthenticated: true })
  renderWithProviders(protectedRoutes, { route: '/checkins/42' })
  expect(screen.getByText('secret')).toBeInTheDocument()
})

test('shows spinner while loading', () => {
  const { signIn } = mockLogto({ isLoading: true, isAuthenticated: false })
  renderWithProviders(protectedRoutes, { route: '/checkins/42' })
  expect(screen.getByRole('status')).toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
})

test('shows an error instead of an endless spinner when Logto cannot be reached', () => {
  // так SDK ведёт себя, если signIn упал: error задан, isLoading остаётся true
  const { signIn } = mockLogto({
    isAuthenticated: false,
    isLoading: true,
    error: new TypeError('Failed to fetch'),
  })
  renderWithProviders(protectedRoutes, { route: '/checkins/42' })
  expect(screen.getByRole('alert')).toHaveTextContent('Не удалось связаться с сервером входа')
  expect(screen.getByRole('alert')).toHaveTextContent('Failed to fetch')
  expect(screen.getByRole('button', { name: 'Попробовать ещё раз' })).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
})

test('a Logto error after sign in does not hide the app', () => {
  // например, не обновился токен: этим займётся обработка 401, экран не прячем
  mockLogto({ isAuthenticated: true, error: new Error('refresh failed') })
  renderWithProviders(protectedRoutes, { route: '/checkins/42' })
  expect(screen.getByText('secret')).toBeInTheDocument()
})

test('a signed-in page stays mounted while Logto fetches a token', () => {
  // SDK поднимает isLoading на время каждого getAccessToken, то есть при каждом запросе к API.
  // Спиннер вместо страницы размонтировал бы её и стёр введённый текст и состояние.
  mockLogto({ isAuthenticated: true, isLoading: true })
  renderWithProviders(protectedRoutes, { route: '/checkins/42' })
  expect(screen.getByText('secret')).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
