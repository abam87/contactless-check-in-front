import { format, isValid } from 'date-fns'

/** Дата и время в часовом поясе браузера. Битая дата не должна ронять таблицу. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return isValid(date) ? format(date, 'dd.MM.yyyy HH:mm') : '—'
}
