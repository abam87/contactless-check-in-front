import { appendReason, REJECT_REASONS } from '../rejectReasons'

test('reasons are exactly the ones from the spec', () => {
  expect(REJECT_REASONS).toEqual([
    'Фото размытое или нечитаемое',
    'Документ виден не полностью',
    'Нет разворота с фото',
    'Нет страницы с регистрацией',
    'Данные в документе не совпадают с бронью',
    'Срок действия документа истёк',
  ])
})

test('appendReason fills an empty comment and appends to a typed one on a new line', () => {
  expect(appendReason('', 'Нет разворота с фото')).toBe('Нет разворота с фото')
  expect(appendReason('  ', 'Нет разворота с фото')).toBe('Нет разворота с фото')
  expect(appendReason('Проверьте', 'Нет разворота с фото')).toBe('Проверьте\nНет разворота с фото')
})

test('appendReason does not add the same reason twice', () => {
  const once = appendReason('Проверьте', 'Нет разворота с фото')
  expect(appendReason(once, 'Нет разворота с фото')).toBe(once)
})
