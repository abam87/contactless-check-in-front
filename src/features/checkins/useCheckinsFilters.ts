import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { CheckinsFilters } from '@/api/checkins'
import type { CheckinStatus } from '@/api/types'
import { isCheckinStatus } from './statuses'

export const PAGE_SIZE = 50
export const DEFAULT_STATUS: CheckinStatus = 'checkin_on_moderation'

export type FilterName = 'status' | 'hotel' | 'phone'

/** Нет параметра — статус по умолчанию; пустой `status=` — «Все»; мусор в адресе — тоже по умолчанию. */
function parseStatus(raw: string | null): CheckinStatus | undefined {
  if (raw === '') return undefined
  return raw !== null && isCheckinStatus(raw) ? raw : DEFAULT_STATUS
}

function parsePage(raw: string | null): number {
  return raw !== null && /^[1-9]\d*$/.test(raw) ? Number(raw) : 1
}

/** Фильтры и страница списка живут в адресной строке: ссылкой можно поделиться, «назад» возвращает выборку. */
export function useCheckinsFilters() {
  const [params, setParams] = useSearchParams()

  const status = parseStatus(params.get('status'))
  const hotelId = params.get('hotel') || undefined
  const guestPhone = params.get('phone') || undefined
  const page = parsePage(params.get('page'))

  const filters: CheckinsFilters = useMemo(
    () => ({ status, hotelId, guestPhone, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    [status, hotelId, guestPhone, page],
  )

  /** Несколько фильтров одним переходом: два `setParams` подряд затёрли бы друг друга. */
  const setFilters = useCallback(
    (patch: Partial<Record<FilterName, string>>) => {
      setParams((previous) => {
        const next = new URLSearchParams(previous)
        for (const [name, value] of Object.entries(patch)) {
          // Пустой статус значит «Все» и должен остаться в адресе, иначе вернётся статус по умолчанию.
          if (value || name === 'status') next.set(name, value)
          else next.delete(name)
        }
        next.delete('page')
        return next
      })
    },
    [setParams],
  )

  const setFilter = useCallback(
    (name: FilterName, value: string) => setFilters({ [name]: value }),
    [setFilters],
  )

  const setPage = useCallback(
    (nextPage: number) => {
      setParams((previous) => {
        const next = new URLSearchParams(previous)
        if (nextPage > 1) next.set('page', String(nextPage))
        else next.delete('page')
        return next
      })
    },
    [setParams],
  )

  return { filters, page, setFilter, setFilters, setPage }
}
