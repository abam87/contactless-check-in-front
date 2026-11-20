import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 3001, strictPort: true },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    env: {
      TZ: 'UTC', // даты в тестах не зависят от пояса машины
      VITE_API_BASE_URL: 'https://api.test',
      VITE_LOGTO_ENDPOINT: 'https://logto.test',
      VITE_LOGTO_APP_ID: 'test-app',
      VITE_LOGTO_API_RESOURCE: 'https://api.test/api',
    },
  },
})
