import { formatDate, formatDateTime, formatTime, relativeDay } from '../format'

// Тесты идут в UTC (см. vite.config.ts)
test('formats an ISO date in the local time zone', () => {
  expect(formatDateTime('2026-11-21T14:00:00Z')).toBe('21.11.2026 14:00')
  expect(formatDate('2026-11-21T14:00:00Z')).toBe('21.11.2026')
  expect(formatTime('2026-11-21T14:00:00Z')).toBe('14:00')
})

test('returns a dash for a broken date instead of throwing', () => {
  expect(formatDateTime('not a date')).toBe('—')
  expect(relativeDay('not a date')).toBe('')
})

test.each([
  ['2026-11-20T23:30:00Z', 'сегодня'],
  ['2026-11-21T00:10:00Z', 'завтра'],
  ['2026-11-19T10:00:00Z', 'вчера'],
  ['2026-11-22T14:00:00Z', 'через 2 дня'],
  ['2026-11-25T14:00:00Z', 'через 5 дней'],
  ['2026-12-11T14:00:00Z', 'через 21 день'],
  ['2026-12-01T14:00:00Z', 'через 11 дней'],
  ['2026-11-17T14:00:00Z', '3 дня назад'],
])('relativeDay(%s) is "%s" by calendar day, not by 24 hours', (iso, expected) => {
  expect(relativeDay(iso, new Date('2026-11-20T08:00:00Z'))).toBe(expected)
})
