import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { mockLogto } from '@/test/mockLogto'
import { renderWithProviders } from '@/test/renderWithProviders'
import { AppShell } from '../AppShell'

const routes = (
  <Routes>
    <Route element={<AppShell />}>
      <Route path="/checkins" element={<div>page</div>} />
    </Route>
  </Routes>
)

test('shows the title, the user name and the page', async () => {
  mockLogto()
  renderWithProviders(routes, { route: '/checkins' })
  expect(screen.getByText('Winterfell')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Бесконтактное заселение/ })).toHaveAttribute(
    'href',
    '/checkins',
  )
  expect(await screen.findByText('Мария Паспортистка')).toBeInTheDocument()
  expect(screen.getByText('page')).toBeInTheDocument()
})

test('falls back to username and email when there is no name', async () => {
  mockLogto({
    getIdTokenClaims: vi.fn(async () => ({
      sub: 'u',
      iss: 'i',
      aud: 'a',
      exp: 0,
      iat: 0,
      email: 'p@example.com',
    })),
  })
  renderWithProviders(routes, { route: '/checkins' })
  expect(await screen.findByText('p@example.com')).toBeInTheDocument()
})

test('sign out returns to the site root', async () => {
  const { signOut } = mockLogto()
  renderWithProviders(routes, { route: '/checkins' })
  await userEvent.click(screen.getByRole('button', { name: 'Выйти' }))
  expect(signOut).toHaveBeenCalledWith(window.location.origin)
})
