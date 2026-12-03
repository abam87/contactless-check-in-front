/*
 * Состояние входа между переходами на Logto и обратно. Живёт в sessionStorage: переживает редирект,
 * но не попадает в другие вкладки и пропадает с закрытием вкладки.
 * После входа пользователь всегда попадает на список заездов: страницу, с которой он ушёл на вход,
 * не запоминаем.
 */

const REAUTH = 'auth:reauth'

export const signInRedirectUri = () => `${window.location.origin}/callback`

/*
 * Защита от петли: если API отвечает 401 на свежий токен (например, стенд настроен неверно),
 * повторный вход вернёт сюда же и снова получит 401. Поэтому повторный вход делаем один раз,
 * а флаг снимаем при первом успешном ответе API.
 */
export const isReauthPending = () => sessionStorage.getItem(REAUTH) !== null
export const markReauth = () => sessionStorage.setItem(REAUTH, '1')
export const clearReauth = () => sessionStorage.removeItem(REAUTH)
