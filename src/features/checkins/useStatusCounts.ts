import { useQueries } from '@tanstack/react-query'
import type { CheckinsFilters } from '@/api/checkins'
import { checkinsListOptions } from '@/api/queries'
import { useApi } from '@/api/useApi'
import { CHECKIN_STATUSES, type StatusTab } from './statuses'

export type StatusCounts = Partial<Record<StatusTab, number>>

/**
 * Сколько заездов на каждой вкладке при текущих отеле и телефоне. Ручки счётчиков у бэкенда нет
 * (`docs/backend-proposals.md`, пункт 3.8), поэтому по каждому статусу запрашивается его первая
 * страница — тот же запрос, что делает таблица. Он даёт и число (`total`), и готовые строки: вкладка
 * открывается из кэша, без ожидания сети. Открытая вкладка (`open`) здесь не запрашивается, её число
 * берётся из `openTotal`. «Все» — сумма четырёх статусов, отдельного запроса для неё нет.
 */
export function useStatusCounts(
  filters: CheckinsFilters,
  open: StatusTab,
  openTotal: number | undefined,
): StatusCounts {
  const api = useApi()
  const { hotelId, guestPhone, limit } = filters

  const pages = useQueries({
    queries: CHECKIN_STATUSES.map((status) => ({
      ...checkinsListOptions(api, { status, hotelId, guestPhone, limit, offset: 0 }),
      enabled: status !== open,
    })),
  })

  // Пока таблица новой вкладки грузится, показываем прежнее число из кэша, а не пустоту.
  const countOf = (tab: StatusTab, cached: number | undefined) =>
    (tab === open ? openTotal : undefined) ?? cached

  const byStatus = CHECKIN_STATUSES.map((status, index) =>
    countOf(status, pages[index].data?.total),
  )
  // Сумма только когда известны все четыре числа: неполная сумма выглядела бы как настоящая.
  const sum = byStatus.every((count) => count !== undefined)
    ? byStatus.reduce((total, count) => total + count, 0)
    : undefined

  return {
    all: countOf('all', sum),
    ...Object.fromEntries(CHECKIN_STATUSES.map((status, index) => [status, byStatus[index]])),
  }
}
