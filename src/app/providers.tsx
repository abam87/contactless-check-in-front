import { LogtoProvider, useLogto } from '@logto/react'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRef, useState, type ReactNode } from 'react'
import { ApiError } from '@/api/client'
import { clearReauth, isReauthPending, markReauth, signInRedirectUri } from '@/auth/session'
import { TooltipProvider } from '@/components/ui/tooltip'
import { logtoConfig } from '@/config/logto'

const isClientError = (error: unknown) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500

function QueryProvider({ children }: { children: ReactNode }) {
  const { signIn } = useLogto()
  // QueryClient создаётся один раз, а signIn из контекста Logto может смениться — берём свежий через ref.
  const signInRef = useRef(signIn)
  signInRef.current = signIn

  const [queryClient] = useState(() => {
    const onError = (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) return
      if (isReauthPending()) return // уже входили заново и снова 401: не уходим в петлю, ошибку покажет экран
      markReauth()
      void signInRef.current(signInRedirectUri())
    }
    return new QueryClient({
      queryCache: new QueryCache({ onError, onSuccess: clearReauth }),
      mutationCache: new MutationCache({ onError, onSuccess: clearReauth }),
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          // 4xx повторять бессмысленно; сеть и 5xx — один раз.
          retry: (failureCount, error) => !isClientError(error) && failureCount < 1,
        },
      },
    })
  })

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LogtoProvider config={logtoConfig}>
      <TooltipProvider>
        <QueryProvider>{children}</QueryProvider>
      </TooltipProvider>
    </LogtoProvider>
  )
}
