import { useLogto } from '@logto/react'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { rememberReturnPath, signInRedirectUri } from './session'

export function RequireAuth() {
  const { isAuthenticated, isLoading, error, signIn } = useLogto()
  const location = useLocation()
  // StrictMode вызывает эффекты дважды; второй signIn перезаписал бы PKCE-состояние первого.
  const redirecting = useRef(false)

  useEffect(() => {
    if (isLoading || isAuthenticated || error || redirecting.current) return
    redirecting.current = true
    rememberReturnPath(location.pathname + location.search)
    void signIn(signInRedirectUri())
  }, [isLoading, isAuthenticated, error, signIn, location])

  // Если signIn упал (Logto недоступен, неверный VITE_LOGTO_ENDPOINT), SDK ставит error и оставляет
  // isLoading = true, то есть без этой ветки был бы вечный спиннер. После входа ошибки Logto
  // (например, токен не обновился) экран не прячут: их ловит обработка 401.
  if (error && !isAuthenticated) {
    return (
      <div className="mx-auto max-w-md p-4 pt-16">
        <ErrorMessage
          action={
            <Button
              variant="outline"
              className="self-start"
              onClick={() => window.location.reload()}
            >
              Попробовать ещё раз
            </Button>
          }
        >
          Не удалось связаться с сервером входа: {error.message}
        </ErrorMessage>
      </div>
    )
  }

  // Сначала вход, потом isLoading: SDK поднимает isLoading на время каждого getAccessToken, то есть при
  // каждом запросе к API. Спиннер вместо страницы размонтировал бы её вместе с введённым текстом.
  if (isAuthenticated) return <Outlet />
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner aria-label="Загрузка" className="size-6 text-muted-foreground" />
      </div>
    )
  }
  return null
}
