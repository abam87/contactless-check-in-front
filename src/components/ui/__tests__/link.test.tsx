import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Link } from '../link'

test('internal href renders a router link', () => {
  render(
    <MemoryRouter>
      <Link href="/checkins">Заезды</Link>
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Заезды' })).toHaveAttribute('href', '/checkins')
})

test('external href renders a plain anchor with target', () => {
  render(
    <Link href="https://example.com" target="_blank">
      Сайт
    </Link>,
  )
  expect(screen.getByRole('link', { name: 'Сайт' })).toHaveAttribute('target', '_blank')
})
