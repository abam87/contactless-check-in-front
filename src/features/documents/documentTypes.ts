/**
 * Типы документов, которые предлагает форма загрузки. Подписи взяты из макета формы гостя
 * («Онлайн-регистрация» в Figma: кадры «документы - рф», «документы - иностранцы», «документы - дети»).
 * Значения `value` заданы здесь: в макете только подписи, бэкенд принимает любую строку, а сайт
 * документы пока не загружает — их нужно согласовать с бэкендом и сайтом.
 */
export const DOCUMENT_TYPES = [
  { value: 'passport', label: 'Паспорт' },
  { value: 'passport_registration', label: 'Разворот с пропиской' },
  { value: 'visa', label: 'Виза / Вид на жительство / Разрешение на временное проживание' },
  { value: 'migration_card', label: 'Миграционная карта' },
  { value: 'birth_certificate', label: 'Свидетельство о рождении' },
] as const

/** Подпись типа; тип не из списка (его мог прислать сайт) показывается как есть. */
export function documentTypeLabel(value: string): string {
  return DOCUMENT_TYPES.find((type) => type.value === value)?.label ?? value
}

// Ограничения те же, что на бэкенде: проверяем до отправки, чтобы не ждать отказа сервера.
export const ACCEPTED_MIME = ['application/pdf', 'image/jpeg', 'image/png']
export const MAX_FILE_SIZE = 10 * 1024 * 1024

export const FILE_TOO_LARGE = 'Файл больше 10 МБ'
export const FILE_UNSUPPORTED = 'Поддерживаются PDF, JPG и PNG'

/** Текст ошибки или `null`, если файл можно отправлять. */
export function validateFile(file: File): string | null {
  if (!ACCEPTED_MIME.includes(file.type)) return FILE_UNSUPPORTED
  if (file.size > MAX_FILE_SIZE) return FILE_TOO_LARGE
  return null
}
