import { useLogto } from '@logto/react'
import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'

/** Имя из ID-токена: те же поля, что у userinfo, но без запроса к Logto. */
function useUserName() {
  const { getIdTokenClaims } = useLogto()
  const [name, setName] = useState<string>()
  useEffect(() => {
    let active = true
    void getIdTokenClaims().then((claims) => {
      if (active) setName(claims?.name ?? claims?.username ?? claims?.email ?? undefined)
    })
    return () => {
      active = false
    }
  }, [getIdTokenClaims])
  return name
}

export function AppShell() {
  const { signOut } = useLogto()
  const name = useUserName()

  return (
    <div className="min-h-screen">
      <header className="bg-header text-header-foreground">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-6">
          <Link
            href="/checkins"
            variant="muted"
            className="text-lg font-semibold text-header-foreground hover:text-header-foreground focus-visible:ring-white/60"
          >
            Бесконтактное заселение
          </Link>
          <div className="flex items-center gap-2">
            {name && <span className="text-header-muted">{name}</span>}
            <Button
              variant="ghost"
              size="sm"
              className="text-base font-semibold text-header-foreground hover:bg-white/15 hover:text-header-foreground focus-visible:ring-white/60"
              onClick={() => void signOut(window.location.origin)}
            >
              Выйти
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">
        <Outlet />
      </main>
    </div>
  )
}
