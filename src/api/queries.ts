import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { CheckinsFilters, UploadDocumentInput } from './checkins'
import type { CheckinStatusUpdateIn } from './types'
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
