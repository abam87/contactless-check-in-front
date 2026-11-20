/*
 * Состояние входа между переходами на Logto и обратно. Живёт в sessionStorage: переживает редирект,
 * но не попадает в другие вкладки и пропадает с закрытием вкладки.
 */

const RETURN_TO = 'auth:returnTo'
const REAUTH = 'auth:reauth'
const DEFAULT_PATH = '/checkins'

export const signInRedirectUri = () => `${window.location.origin}/callback`

/** Запомнить страницу, которую открывали до входа, чтобы вернуть на неё после /callback. */
export function rememberReturnPath(path: string) {
  sessionStorage.setItem(RETURN_TO, path)
}

/** Забрать запомненную страницу. Только путь внутри сайта: `//host` и абсолютные URL отбрасываются. */
export function takeReturnPath(): string {
  const path = sessionStorage.getItem(RETURN_TO)
  sessionStorage.removeItem(RETURN_TO)
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/callback')) {
    return DEFAULT_PATH
  }
  return path
}

/*
 * Защита от петли: если API отвечает 401 на свежий токен (например, бэкенд ещё не проверяет JWT от Logto),
 * повторный вход вернёт сюда же и снова получит 401. Поэтому повторный вход делаем один раз,
 * а флаг снимаем при первом успешном ответе API.
 */
export const isReauthPending = () => sessionStorage.getItem(REAUTH) !== null
export const markReauth = () => sessionStorage.setItem(REAUTH, '1')
export const clearReauth = () => sessionStorage.removeItem(REAUTH)
