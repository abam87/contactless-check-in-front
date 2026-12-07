import { DOCUMENT_TYPES, documentTypeLabel, MAX_FILE_SIZE, validateFile } from '../documentTypes'

const file = (name: string, type: string, size = 1) =>
  new File([new Uint8Array(size)], name, { type })

test('validateFile accepts PDF, JPEG and PNG up to the size limit', () => {
  expect(validateFile(file('a.pdf', 'application/pdf'))).toBeNull()
  expect(validateFile(file('a.png', 'image/png'))).toBeNull()
  expect(validateFile(file('a.jpg', 'image/jpeg', MAX_FILE_SIZE))).toBeNull()
})

test('validateFile rejects a file over 10 MB', () => {
  expect(validateFile(file('a.pdf', 'application/pdf', MAX_FILE_SIZE + 1))).toBe(
    'Файл больше 10 МБ',
  )
})

test('validateFile rejects other formats', () => {
  expect(validateFile(file('a.gif', 'image/gif'))).toBe('Поддерживаются PDF, JPG и PNG')
  expect(validateFile(file('a.heic', ''))).toBe('Поддерживаются PDF, JPG и PNG')
})

test('documentTypeLabel names known types and falls back to the raw value', () => {
  expect(documentTypeLabel('passport')).toBe('Паспорт')
  expect(documentTypeLabel('passport_main')).toBe('passport_main')
})

test('type values are the same as the file kinds of the guest form on the site', () => {
  expect(DOCUMENT_TYPES.map((type) => type.value)).toEqual([
    'passport',
    'registration',
    'driver_license',
    'visa',
    'migration_card',
    'birth_certificate',
    'other',
  ])
  expect(documentTypeLabel('registration')).toBe('Разворот с пропиской')
  expect(documentTypeLabel('driver_license')).toBe('Водительское удостоверение')
  expect(documentTypeLabel('other')).toBe('Дополнительный документ')
})
