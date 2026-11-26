import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { CheckinsFilters, UploadDocumentInput } from './checkins'
import { ApiError } from './client'
import type { CheckinStatus, CheckinStatusUpdateIn } from './types'
import { useApi } from './useApi'

export const checkinsKeys = {
  all: ['checkins'] as const,
  lists: () => [...checkinsKeys.all, 'list'] as const,
  list: (filters: CheckinsFilters) => [...checkinsKeys.lists(), filters] as const,
  detail: (bookingId: string) => [...checkinsKeys.all, 'detail', bookingId] as const,
}

export const hotelsKeys = { all: ['hotels'] as const }

/** Как часто список перечитывается сам, пока вкладка на экране: новые заезды на проверке появляются без перезагрузки. */
export const LIST_REFRESH_MS = 60_000

/** С неработающей сессией опрашивать бэкенд бессмысленно: после 401 автообновление ждёт нового входа. */
function pollInterval(error: unknown): number | false {
  return error instanceof ApiError && error.status === 401 ? false : LIST_REFRESH_MS
}

export function useCheckinsQuery(filters: CheckinsFilters) {
  const api = useApi()
  return useQuery({
    queryKey: checkinsKeys.list(filters),
    queryFn: () => api.list(filters),
    placeholderData: (previous) => previous,
    refetchInterval: (query) => pollInterval(query.state.error),
  })
}

export type StatusCounts = Partial<Record<CheckinStatus | 'all', number>>

const STATUSES: CheckinStatus[] = [
  'checkin_on_moderation',
  'docs_waiting',
  'checkin_accepted',
  'checkin_rejected',
]

/**
 * Сколько заездов в каждом статусе при текущих отеле и телефоне. Ручки счётчиков у бэкенда нет
 * (`docs/backend-proposals.md`, пункт 3.8), поэтому по каждому статусу запрашивается его первая
 * страница — тот же запрос, что делает таблица. Он даёт и число (`total`), и готовые строки: вкладка
 * открывается из кэша, без ожидания сети. Статус, открытый в таблице (`open`), здесь не запрашивается,
 * его число берётся из `openTotal`. «Все» — сумма четырёх статусов, отдельного запроса для неё нет.
 */
export function useStatusCounts(
  filters: Pick<CheckinsFilters, 'hotelId' | 'guestPhone' | 'limit'>,
  open: CheckinStatus | 'all',
  openTotal: number | undefined,
): StatusCounts {
  const api = useApi()
  const { hotelId, guestPhone, limit } = filters

  const pages = useQueries({
    queries: STATUSES.map((status) => {
      const pageFilters: CheckinsFilters = { status, hotelId, guestPhone, limit, offset: 0 }
      return {
        queryKey: checkinsKeys.list(pageFilters),
        queryFn: () => api.list(pageFilters),
        enabled: status !== open,
        refetchInterval: (query: { state: { error: unknown } }) => pollInterval(query.state.error),
      }
    }),
  })

  const counts: StatusCounts = {}
  STATUSES.forEach((status, index) => {
    // Пока таблица новой вкладки грузится, показываем прежнее число из кэша, а не пустоту.
    counts[status] = (status === open ? openTotal : undefined) ?? pages[index].data?.total
  })
  const known = STATUSES.map((status) => counts[status])
  counts.all =
    (open === 'all' ? openTotal : undefined) ??
    (known.every((count) => count !== undefined)
      ? known.reduce<number>((sum, count) => sum + (count ?? 0), 0)
      : undefined)
  return counts
}

export function useCheckinQuery(bookingId: string) {
  const api = useApi()
  return useQuery({ queryKey: checkinsKeys.detail(bookingId), queryFn: () => api.get(bookingId) })
}

export function useUpdateStatusMutation(bookingId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CheckinStatusUpdateIn) => api.updateStatus(bookingId, body),
    onSuccess: (checkin) => {
      queryClient.setQueryData(checkinsKeys.detail(bookingId), checkin)
      return queryClient.invalidateQueries({ queryKey: checkinsKeys.all })
    },
  })
}

export function useUploadDocumentMutation(bookingId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UploadDocumentInput) => api.uploadDocument(bookingId, input),
    // Загрузка может сменить статус (docs_waiting -> on_moderation), поэтому обновляем и список.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: checkinsKeys.all }),
  })
}

/** Справочник почти не меняется: грузим раз за сессию; при ошибке не повторяем, фильтр переходит на поле «ID отеля». */
export function useHotelsQuery() {
  const api = useApi()
  return useQuery({
    queryKey: hotelsKeys.all,
    queryFn: () => api.listHotels(),
    staleTime: Infinity,
    retry: false,
  })
}

/** Название отеля по id; пока справочник не загружен или отеля в нём нет — сам id. */
export function useHotelName(): (id: string) => string {
  const { data } = useHotelsQuery()
  return useCallback(
    (id: string) => data?.find((hotel) => hotel.hotel_id === id)?.name ?? id,
    [data],
  )
}
