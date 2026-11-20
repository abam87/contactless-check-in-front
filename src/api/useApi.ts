import { useLogto } from '@logto/react'
import { useMemo } from 'react'
import { env } from '@/config/env'
import { checkinsApi, type CheckinsApi } from './checkins'
import { createApiClient } from './client'

/** API с JWT текущего пользователя. Хук Logto не бросает на ошибке токена, а отдаёт undefined: тогда запрос уйдёт без токена и вернёт 401. */
export function useApi(): CheckinsApi {
  const { getAccessToken } = useLogto()
  return useMemo(
    () =>
      checkinsApi(
        createApiClient({
          baseUrl: env.VITE_API_BASE_URL,
          getToken: () => getAccessToken(env.VITE_LOGTO_API_RESOURCE),
        }),
      ),
    [getAccessToken],
  )
}
