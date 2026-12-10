/**
 * Типы документов, которые предлагает форма загрузки.
 *
 * Значения `value` — те же, что у видов файла (`KINDS`) в форме гостя на сайте
 * (winterfell-hotels.ru_v2, ветка WFWEB-2350, `vue-front/utils/documents/schema.js`): документ, загруженный
 * гостем, показывается в кабинете с той же подписью. Бэкенд принимает любую строку и список не проверяет,
 * а загрузка на сайте пока работает на заглушках — значения ещё нужно закрепить на бэкенде.
 */
export const DOCUMENT_TYPES = [
  { value: 'passport', label: 'Паспорт' },
  { value: 'registration', label: 'Разворот с пропиской' },
  { value: 'driver_license', label: 'Водительское удостоверение' },
  { value: 'visa', label: 'Виза / Вид на жительство / Разрешение на временное проживание' },
  { value: 'migration_card', label: 'Миграционная карта' },
  { value: 'birth_certificate', label: 'Свидетельство о рождении' },
  { value: 'other', label: 'Дополнительный документ' },
] as const

/** Подпись типа; тип не из списка (его мог прислать сайт) показывается как есть. */
export function documentTypeLabel(value: string): string {
  return DOCUMENT_TYPES.find((type) => type.value === value)?.label ?? value
}

/** Картинку показываем сами (миниатюра, поворот, масштаб); всё остальное — PDF, его открывает браузер. */
export const isImage = (document: { content_type: string }) =>
  document.content_type.startsWith('image/')

// Ограничения те же, что на бэкенде: проверяем до отправки, чтобы не ждать отказа сервера.
// У формы гостя на сайте они другие (JPEG и PNG до 30 МБ) — см. `docs/backend-proposals.md`, пункт 3.12.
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
