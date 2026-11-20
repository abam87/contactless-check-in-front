import { STATUS_LABELS, STATUS_OPTIONS, STATUS_VARIANTS } from './statuses'

test('labels cover all statuses', () => {
  expect(Object.keys(STATUS_LABELS).sort()).toEqual([
    'checkin_accepted',
    'checkin_on_moderation',
    'checkin_rejected',
    'docs_waiting',
  ])
  expect(STATUS_LABELS.checkin_on_moderation).toBe('На проверке')
})

test('every status has a badge variant', () => {
  expect(Object.keys(STATUS_VARIANTS).sort()).toEqual(Object.keys(STATUS_LABELS).sort())
})

test('select options start with "all"', () => {
  expect(STATUS_OPTIONS[0]).toEqual({ value: '', label: 'Все' })
  expect(STATUS_OPTIONS).toHaveLength(5)
})
