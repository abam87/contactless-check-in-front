import { parseEnv } from '../env'

const valid = {
  VITE_API_BASE_URL: 'https://contactless.wf-hotels.ru',
  VITE_LOGTO_ENDPOINT: 'https://auth.example.com',
  VITE_LOGTO_APP_ID: 'app',
  VITE_LOGTO_API_RESOURCE: 'https://contactless.wf-hotels.ru/api',
}

test('parses valid env', () => {
  expect(parseEnv(valid)).toEqual(valid)
})

test('throws when VITE_LOGTO_APP_ID is missing', () => {
  expect(() => parseEnv({ ...valid, VITE_LOGTO_APP_ID: undefined })).toThrow(/VITE_LOGTO_APP_ID/)
})

test('throws when a URL variable is not a URL', () => {
  expect(() => parseEnv({ ...valid, VITE_API_BASE_URL: 'contactless' })).toThrow(
    /VITE_API_BASE_URL: must be a URL/,
  )
})
