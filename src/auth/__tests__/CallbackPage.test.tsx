import { useHandleSignInCallback } from '@logto/react'
import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { mockLogto, mockSignInCallback } from '@/test/mockLogto'
import { renderWithProviders } from '@/test/renderWithProviders'
import { CallbackPage } from '../CallbackPage'

function Where() {
  const location = useLocation()
  return <div>at {location.pathname + location.search}</div>
}

const routes = (
  <Routes>
    <Route path="/callback" element={<CallbackPage />} />
    <Route path="*" element={<Where />} />
  </Routes>
)

function finishSignIn() {
  const { calls } = vi.mocked(useHandleSignInCallback).mock
  const callback = calls[calls.length - 1]?.[0]
  callback?.()
}

test('after sign in goes to the check-in list', async () => {
  mockLogto()
  mockSignInCallback({ isLoading: true })
  renderWithProviders(routes, { route: '/callback?code=abc' })
  finishSignIn()
  expect(await screen.findByText('at /checkins')).toBeInTheDocument()
})

test('shows the error and a way to sign in again', () => {
  mockLogto()
  mockSignInCallback({ error: new Error('invalid_grant') })
  renderWithProviders(routes, { route: '/callback?code=abc' })
  expect(screen.getByText(/invalid_grant/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Войти ещё раз' })).toBeInTheDocument()
})

test('shows the reason Logto put into the callback url', () => {
  mockLogto()
  mockSignInCallback({ error: new Error('Error found in the callback URI') })
  renderWithProviders(routes, {
    route:
      '/callback?error=invalid_target&error_description=resource+indicator+is+missing%2C+or+unknown',
  })
  expect(screen.getByText(/resource indicator is missing, or unknown/)).toBeInTheDocument()
  expect(screen.getByText(/invalid_target/)).toBeInTheDocument()
})
