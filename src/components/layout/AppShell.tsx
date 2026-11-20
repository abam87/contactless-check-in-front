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
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/checkins" variant="muted" className="font-semibold text-foreground">
            Бесконтактное заселение
          </Link>
          <div className="flex items-center gap-3">
            {name && <span className="text-muted-foreground">{name}</span>}
            <Button variant="ghost" size="sm" onClick={() => void signOut(window.location.origin)}>
              Выйти
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">
        <Outlet />
      </main>
    </div>
  )
}
