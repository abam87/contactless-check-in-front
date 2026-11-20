import { differenceInCalendarDays, format, isValid } from 'date-fns'

const DASH = '—'

function formatWith(iso: string, pattern: string): string {
  const date = new Date(iso)
  return isValid(date) ? format(date, pattern) : DASH
}

/** Дата и время в часовом поясе браузера. Битая дата не должна ронять таблицу. */
export const formatDateTime = (iso: string) => formatWith(iso, 'dd.MM.yyyy HH:mm')
export const formatDate = (iso: string) => formatWith(iso, 'dd.MM.yyyy')
export const formatTime = (iso: string) => formatWith(iso, 'HH:mm')

/** «1 день», «2 дня», «5 дней». */
function days(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} день`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} дня`
  return `${count} дней`
}

/** Насколько близко дата к сегодняшнему дню по календарю: «сегодня», «завтра», «через 3 дня», «2 дня назад». */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  if (!isValid(date)) return ''
  const diff = differenceInCalendarDays(date, now)
  if (diff === 0) return 'сегодня'
  if (diff === 1) return 'завтра'
  if (diff === -1) return 'вчера'
  return diff > 0 ? `через ${days(diff)}` : `${days(-diff)} назад`
}
