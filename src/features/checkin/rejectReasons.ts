/** Типовые причины отклонения (спека, «Карточка»). Список зашит во фронт, API для него нет. */
export const REJECT_REASONS: readonly string[] = [
  'Фото размытое или нечитаемое',
  'Документ виден не полностью',
  'Нет разворота с фото',
  'Нет страницы с регистрацией',
  'Данные в документе не совпадают с бронью',
  'Срок действия документа истёк',
]

/** В пустой комментарий причина ставится как есть, в непустой — с новой строки; повторно та же не добавляется. */
export function appendReason(comment: string, reason: string): string {
  const text = comment.trim()
  if (!text) return reason
  if (text.split('\n').includes(reason)) return comment
  return `${text}\n${reason}`
}
