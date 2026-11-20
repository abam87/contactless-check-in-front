import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { CheckinsFilters, UploadDocumentInput } from './checkins'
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

export function useCheckinsQuery(filters: CheckinsFilters) {
  const api = useApi()
  return useQuery({
    queryKey: checkinsKeys.list(filters),
    queryFn: () => api.list(filters),
    placeholderData: (previous) => previous,
    refetchInterval: LIST_REFRESH_MS,
  })
}

export type StatusCounts = Partial<Record<CheckinStatus | 'all', number>>

const COUNTED: (CheckinStatus | 'all')[] = [
  'checkin_on_moderation',
  'docs_waiting',
  'checkin_accepted',
  'checkin_rejected',
  'all',
]

/**
 * Сколько заездов в каждом статусе при текущих отеле и телефоне. Отдельной ручки нет, поэтому это
 * запросы списка с `limit: 1`, из которых берётся только `total`. Статус, открытый в таблице
 * (`open`), не запрашивается: его `total` приходит с основным запросом и передаётся в `openTotal`.
 */
export function useStatusCounts(
  filters: Pick<CheckinsFilters, 'hotelId' | 'guestPhone'>,
  open: CheckinStatus | 'all',
  openTotal: number | undefined,
): StatusCounts {
  const api = useApi()
  const { hotelId, guestPhone } = filters
  return useQueries({
    queries: COUNTED.map((key) => {
      const countFilters: CheckinsFilters = {
        hotelId,
        guestPhone,
        status: key === 'all' ? undefined : key,
        limit: 1,
        offset: 0,
      }
      return {
        queryKey: checkinsKeys.list(countFilters),
        queryFn: () => api.list(countFilters),
        enabled: key !== open,
        refetchInterval: LIST_REFRESH_MS,
      }
    }),
    combine: (results) =>
      Object.fromEntries(
        // Пока таблица новой вкладки грузится, показываем её прежний счётчик из кэша, а не пустоту.
        COUNTED.map((key, index) => [
          key,
          (key === open ? openTotal : undefined) ?? results[index].data?.total,
        ]),
      ) as StatusCounts,
  })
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

/** Справочник почти не меняется: грузим раз за сессию; без ручки на бэкенде не повторяем запрос. */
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
  return useCallback((id: string) => data?.find((hotel) => hotel.id === id)?.name ?? id, [data])
}
