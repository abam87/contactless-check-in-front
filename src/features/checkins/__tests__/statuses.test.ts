import { STATUS_LABELS, STATUS_TABS, STATUS_VARIANTS } from '../statuses'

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

test('tabs start with "all"', () => {
  expect(STATUS_TABS[0]).toEqual({ value: 'all', label: 'Все' })
  expect(STATUS_TABS).toHaveLength(5)
})
