import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { resetMockDb } from './msw/handlers'
import { server } from './msw/server'

// Logto в тестах не ходит в сеть: хуки подменяются, значения задаёт mockLogto().
vi.mock('@logto/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@logto/react')>()),
  LogtoProvider: ({ children }: { children: React.ReactNode }) => children,
  useLogto: vi.fn(),
  useHandleSignInCallback: vi.fn(),
}))

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetMockDb()
  globalThis.sessionStorage?.clear() // нет в среде node (тесты API)
})
afterAll(() => server.close())
