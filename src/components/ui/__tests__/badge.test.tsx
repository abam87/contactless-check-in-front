import { render, screen } from '@testing-library/react'
import { Badge } from '../badge'

test('warning variant uses soft status tokens', () => {
  render(<Badge variant="warning">На проверке</Badge>)
  expect(screen.getByText('На проверке')).toHaveClass('bg-warning-soft', 'text-warning-foreground')
})
