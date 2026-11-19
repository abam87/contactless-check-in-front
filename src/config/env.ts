export interface Env {
  VITE_API_BASE_URL: string
  VITE_LOGTO_ENDPOINT: string
  VITE_LOGTO_APP_ID: string
  VITE_LOGTO_API_RESOURCE: string
}

const URL_KEYS = ['VITE_API_BASE_URL', 'VITE_LOGTO_ENDPOINT', 'VITE_LOGTO_API_RESOURCE'] as const

function isUrl(value: string): boolean {
  try {
    new URL(value)
    return true
  } catch {
    return false
  }
}

export function parseEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = []
  const read = (key: keyof Env): string => {
    const value = raw[key]
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${key}: required`)
      return ''
    }
    if ((URL_KEYS as readonly string[]).includes(key) && !isUrl(value)) {
      errors.push(`${key}: must be a URL`)
    }
    return value
  }

  const env: Env = {
    VITE_API_BASE_URL: read('VITE_API_BASE_URL'),
    VITE_LOGTO_ENDPOINT: read('VITE_LOGTO_ENDPOINT'),
    VITE_LOGTO_APP_ID: read('VITE_LOGTO_APP_ID'),
    VITE_LOGTO_API_RESOURCE: read('VITE_LOGTO_API_RESOURCE'),
  }
  if (errors.length > 0) {
    throw new Error(`Invalid environment variables:\n${errors.join('\n')}`)
  }
  return env
}

export const env = parseEnv(import.meta.env)
