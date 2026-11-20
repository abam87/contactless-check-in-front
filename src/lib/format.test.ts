import { formatDateTime } from './format'

test('formats an ISO date as dd.MM.yyyy HH:mm in the local time zone', () => {
  // Тесты идут в UTC (см. vite.config.ts)
  expect(formatDateTime('2026-11-21T14:00:00Z')).toBe('21.11.2026 14:00')
})

test('returns a dash for a broken date instead of throwing', () => {
  expect(formatDateTime('not a date')).toBe('—')
})
