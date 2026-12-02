import { render, screen } from '@testing-library/react'
import { Button } from '../button'

test('renders a disabled button', () => {
  render(<Button disabled>Принять</Button>)
  expect(screen.getByRole('button', { name: 'Принять' })).toBeDisabled()
})
