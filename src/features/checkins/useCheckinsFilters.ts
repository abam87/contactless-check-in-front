import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PAGE_SIZE, type CheckinsFilters } from '@/api/checkins'
import { isCheckinStatus, type StatusTab } from './statuses'

export const DEFAULT_TAB: StatusTab = 'checkin_on_moderation'

export type FilterName = 'hotel' | 'phone'

/** Нет параметра — вкладка по умолчанию; пустой `status=` — «Все»; мусор в адресе — тоже по умолчанию. */
function parseTab(raw: string | null): StatusTab {
  if (raw === '') return 'all'
  return raw !== null && isCheckinStatus(raw) ? raw : DEFAULT_TAB
}

function parsePage(raw: string | null): number {
  return raw !== null && /^[1-9]\d*$/.test(raw) ? Number(raw) : 1
}

/** Вкладка, фильтры и страница списка живут в адресной строке: ссылкой можно поделиться, «назад» возвращает выборку. */
export function useCheckinsFilters() {
  const [params, setParams] = useSearchParams()

  const tab = parseTab(params.get('status'))
  const hotelId = params.get('hotel') || undefined
  const guestPhone = params.get('phone') || undefined
  const page = parsePage(params.get('page'))

  const filters: CheckinsFilters = useMemo(
    () => ({
      status: tab === 'all' ? undefined : tab,
      hotelId,
      guestPhone,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    [tab, hotelId, guestPhone, page],
  )

  /** Все переходы списка — правка текущего адреса; два `setParams` подряд затёрли бы друг друга. */
  const updateParams = useCallback(
    (change: (next: URLSearchParams) => void) => {
      setParams((previous) => {
        const next = new URLSearchParams(previous)
        change(next)
        return next
      })
    },
    [setParams],
  )

  /** Новая выборка начинается с первой страницы. */
  const setTab = useCallback(
    (nextTab: StatusTab) =>
      updateParams((next) => {
        // «Все» пишется пустым `status=`: без параметра вернулась бы вкладка по умолчанию.
        next.set('status', nextTab === 'all' ? '' : nextTab)
        next.delete('page')
      }),
    [updateParams],
  )

  /** Несколько фильтров одним переходом; пустое значение убирает фильтр из адреса. */
  const setFilters = useCallback(
    (patch: Partial<Record<FilterName, string>>) =>
      updateParams((next) => {
        for (const [name, value] of Object.entries(patch)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        next.delete('page')
      }),
    [updateParams],
  )

  const setPage = useCallback(
    (nextPage: number) =>
      updateParams((next) => {
        if (nextPage > 1) next.set('page', String(nextPage))
        else next.delete('page')
      }),
    [updateParams],
  )

  return { filters, tab, page, setTab, setFilters, setPage }
}
