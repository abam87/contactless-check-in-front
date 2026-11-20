import { UserScope, type LogtoConfig } from '@logto/react'
import { env } from './env'

export const logtoConfig: LogtoConfig = {
  endpoint: env.VITE_LOGTO_ENDPOINT,
  appId: env.VITE_LOGTO_APP_ID,
  resources: [env.VITE_LOGTO_API_RESOURCE],
  scopes: [UserScope.Profile, UserScope.Email],
}
