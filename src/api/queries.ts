import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { CheckinsApi, CheckinsFilters, UploadDocumentInput } from './checkins'
import { ApiError } from './client'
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

/** Запрос страницы списка. Один для таблицы и счётчиков вкладок, чтобы они делили кэш. */
export function checkinsListOptions(api: CheckinsApi, filters: CheckinsFilters) {
  return queryOptions({
    queryKey: checkinsKeys.list(filters),
    queryFn: () => api.list(filters),
    // С неработающей сессией опрашивать бэкенд бессмысленно: после 401 автообновление ждёт нового входа.
    refetchInterval: (query) =>
      query.state.error instanceof ApiError && query.state.error.status === 401
        ? false
        : LIST_REFRESH_MS,
  })
}

export function useCheckinsQuery(filters: CheckinsFilters) {
  const api = useApi()
  return useQuery({ ...checkinsListOptions(api, filters), placeholderData: (previous) => previous })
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

/**
 * Загрузка одного файла. Кэш здесь не обновляется: файлов может быть несколько, и карточку нужно
 * перечитать один раз, после последнего — это делает `useRefreshCheckins`.
 */
export function useUploadDocumentMutation(bookingId: string) {
  const api = useApi()
  return useMutation({
    mutationFn: (input: UploadDocumentInput) => api.uploadDocument(bookingId, input),
  })
}

/** Перечитать карточку и список: загрузка документов может сменить статус (docs_waiting -> on_moderation). */
export function useRefreshCheckins() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: checkinsKeys.all })
}

/** Справочник почти не меняется: грузим раз за сессию. Без него в таблице id отелей, а фильтра по отелю нет. */
export function useHotelsQuery() {
  const api = useApi()
  return useQuery({
    queryKey: hotelsKeys.all,
    queryFn: () => api.listHotels(),
    staleTime: Infinity,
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
