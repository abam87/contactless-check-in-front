import { useHandleSignInCallback, useLogto } from '@logto/react'
import { vi } from 'vitest'

type Logto = ReturnType<typeof useLogto>
type Callback = ReturnType<typeof useHandleSignInCallback>

/** `@logto/react` подменён в `setup.ts`; здесь задаём, что вернёт `useLogto` в тесте. */
export function mockLogto(overrides: Partial<Logto> = {}): Logto {
  const logto = {
    isAuthenticated: true,
    isLoading: false,
    error: undefined,
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    getAccessToken: vi.fn(async () => 'test-token'),
    getIdTokenClaims: vi.fn(async () => ({
      sub: 'user-1',
      iss: 'https://logto.test/oidc',
      aud: 'test-app',
      exp: 0,
      iat: 0,
      name: 'Мария Паспортистка',
    })),
    ...overrides,
  } as Logto
  vi.mocked(useLogto).mockReturnValue(logto)
  return logto
}

export function mockSignInCallback(result: Partial<Callback> = {}) {
  vi.mocked(useHandleSignInCallback).mockReturnValue({
    isLoading: false,
    isAuthenticated: false,
    error: undefined,
    ...result,
  })
}
