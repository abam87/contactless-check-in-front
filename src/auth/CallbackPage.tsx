import { useHandleSignInCallback, useLogto } from '@logto/react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { signInRedirectUri, takeReturnPath } from './session'

export function CallbackPage() {
  const navigate = useNavigate()
  const { signIn } = useLogto()
  const { error } = useHandleSignInCallback(() => navigate(takeReturnPath(), { replace: true }))
  // Logto кладёт причину отказа в адрес (`error`, `error_description`), а SDK отдаёт лишь общее
  // «Error found in the callback URI». Показываем настоящую причину, иначе ошибку настройки не найти.
  const [params] = useSearchParams()
  const oidcError = params.get('error')
  const reason = oidcError
    ? `${params.get('error_description') ?? 'без описания'} (${oidcError})`
    : error?.message

  if (error) {
    return (
      <div className="mx-auto max-w-md p-4 pt-16">
        <ErrorMessage
          action={
            <Button
              variant="outline"
              className="self-start"
              onClick={() => void signIn(signInRedirectUri())}
            >
              Войти ещё раз
            </Button>
          }
        >
          Не удалось войти: {reason}
        </ErrorMessage>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner aria-label="Вход" className="size-6 text-muted-foreground" />
    </div>
  )
}
