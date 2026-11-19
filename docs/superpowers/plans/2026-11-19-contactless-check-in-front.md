# Contactless check-in front Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Кабинет паспортистки для проверки документов онлайн-заселения поверх API `contactless-check-in`, со входом через Logto.

**Architecture:** SPA на Vite + React, собирается статикой и раздаётся nginx. Авторизация и токен к API через `@logto/react`, данные через TanStack Query поверх тонкого fetch-клиента с типами из OpenAPI. UI-кит перенесён из сайта `wf_frontend_next` (shadcn/ui, Tailwind 4, токены и шрифты).

**Tech Stack:** Vite 6, React 19, TypeScript strict, React Router 7, TanStack Query 5, `@logto/react`, Tailwind 4 (`@tailwindcss/vite`), `radix-ui`, `class-variance-authority`, lucide-react, date-fns, zod, Vitest, Testing Library, MSW, openapi-typescript.

**Spec:** `docs/superpowers/specs/2026-11-19-contactless-check-in-front-design.md`

## Global Constraints

- Node 20.11, Vite 6. Не поднимать Vite до 7 без перехода на Node 22.
- TypeScript strict, `npm run typecheck` без ошибок после каждой задачи.
- API префикс `/api/v1/contactless_checkin`, типы только из `src/api/schema.d.ts`, руками схему не править.
- Токен к API только из `useLogto().getAccessToken(env.VITE_LOGTO_API_RESOURCE)`. Никаких ключей сервиса в коде и env.
- Все тексты интерфейса на русском, подписи статусов и типов документов ровно как в спеке.
- UI-компоненты берутся из `src/components/ui`, перенесённых с сайта. Код компонентов с сайта не переписывать, кроме `link.tsx`.
- Переносимый код с сайта лежит в `/Users/zhukovskaya/WebstormProjects/wf_frontend_next/src`.
- Коммиты conventional commits, в конце сообщения строка `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

- Истёкший или отозванный токен: API отвечает 401, пользователь должен уйти на вход в Logto, а не увидеть пустой экран. Тест в Task 4.
- Два сотрудника модерируют один заезд: второй получает 409 и видит «Статус уже изменён другим сотрудником», карточка перечитывается. Тест в Task 6.
- Файл больше 10 МБ или не PDF/JPEG/PNG: понятное сообщение и до отправки, и при 413/415 от сервера. Тест в Task 7.
- `room_id: null` и `hotel_id` без названия в `VITE_HOTELS`: показываем «Не назначен» и сырой id, не падаем. Тесты в Task 5 и Task 6.
- Эндпоинта ссылки на документ на бэкенде ещё нет: 404 или 405 показывают «Просмотр недоступен», остальная карточка работает. Тест в Task 8.

---

### Task 1: Инструменты, Tailwind, тесты, env

**Files:**
- Modify: `package.json`, `vite.config.ts`, `tsconfig.app.json`, `tsconfig.json`
- Create: `.env.example`, `src/config/env.ts`, `src/config/hotels.ts`, `src/test/setup.ts`
- Delete: `src/App.css`, `src/index.css`, `src/assets/react.svg`, `public/vite.svg`
- Test: `src/config/env.test.ts`, `src/config/hotels.test.ts`

**Interfaces:**
- Produces: `parseEnv(raw: Record<string, unknown>): Env` и `env: Env` в `src/config/env.ts`, где `Env = {VITE_API_BASE_URL: string; VITE_LOGTO_ENDPOINT: string; VITE_LOGTO_APP_ID: string; VITE_LOGTO_API_RESOURCE: string; VITE_HOTELS: string}`.
- Produces: `parseHotels(json: string): Record<string, string>` и `hotelName(id: string): string` в `src/config/hotels.ts`.
- Produces: alias `@/*` -> `src/*`, vitest с jsdom и `src/test/setup.ts`, скрипты `test`, `test:watch`, `typecheck`, `api:types`.

- [ ] **Step 1: Установить зависимости**

```bash
npm i react-router-dom@^7 @tanstack/react-query@^5 @logto/react@^4 radix-ui@^1 class-variance-authority clsx tailwind-merge@^3 lucide-react date-fns@^4 zod@^3
npm i -D tailwindcss@^4 @tailwindcss/vite@^4 vitest@^3 jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw@^2 openapi-typescript@^7 @types/node
```

- [ ] **Step 2: Настроить `vite.config.ts`, tsconfig и скрипты**

`vite.config.ts`: плагины `react()`, `tailwindcss()`; `resolve.alias['@'] = path.resolve(__dirname, 'src')`; блок `test: {environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts']}` (импортировать `defineConfig` из `vitest/config`). В `tsconfig.app.json` добавить `"baseUrl": "."`, `"paths": {"@/*": ["src/*"]}`, `"types": ["vitest/globals", "@testing-library/jest-dom"]`. Скрипты: `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc -p tsconfig.app.json --noEmit"`, `"api:types": "openapi-typescript https://contactless.wf-hotels.ru/api/v1/openapi.json -o src/api/schema.d.ts"`.

`src/test/setup.ts`: `import '@testing-library/jest-dom/vitest'` и `afterEach(cleanup)`. MSW-сервер добавится в Task 3.

- [ ] **Step 3: Написать падающие тесты env и hotels**

```ts
// src/config/env.test.ts
import {parseEnv} from './env'
const valid = {VITE_API_BASE_URL: 'https://contactless.wf-hotels.ru', VITE_LOGTO_ENDPOINT: 'https://auth.example.com', VITE_LOGTO_APP_ID: 'app', VITE_LOGTO_API_RESOURCE: 'https://contactless.wf-hotels.ru/api'}
test('parses valid env and defaults VITE_HOTELS to {}', () => {
	expect(parseEnv(valid).VITE_HOTELS).toBe('{}')
})
test('throws when VITE_LOGTO_APP_ID is missing', () => {
	expect(() => parseEnv({...valid, VITE_LOGTO_APP_ID: undefined})).toThrow(/VITE_LOGTO_APP_ID/)
})
```

```ts
// src/config/hotels.test.ts
import {parseHotels, hotelName} from './hotels'
test('parses hotels json', () => {
	expect(parseHotels('{"1": "Винтерфелл Арбат"}')).toEqual({'1': 'Винтерфелл Арбат'})
})
test('invalid json gives empty map', () => {
	expect(parseHotels('oops')).toEqual({})
})
test('unknown id falls back to the id itself', () => {
	expect(hotelName('42')).toBe('42')
})
```

- [ ] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули `./env` и `./hotels` не найдены.

- [ ] **Step 5: Реализовать `src/config/env.ts` и `src/config/hotels.ts`**

`env.ts`: zod-схема с `z.string().url()` для трёх URL, `z.string().min(1)` для app id, `VITE_HOTELS: z.string().default('{}')`; `parseEnv` вызывает `safeParse` и бросает `Error` с перечислением полей из `issues`; `export const env = parseEnv(import.meta.env)`.
`hotels.ts`: `parseHotels` через `JSON.parse` в try/catch с проверкой, что результат объект строк; `HOTELS = parseHotels(env.VITE_HOTELS)`; `hotelName(id) = HOTELS[id] ?? id`.

- [ ] **Step 6: `.env.example` и чистка шаблона**

`.env.example` с пятью переменными и комментариями, `VITE_API_BASE_URL=https://contactless.wf-hotels.ru`. Удалить `App.css`, `index.css`, svg из шаблона; в `index.html` поставить `lang="ru"`, `<title>Бесконтактное заселение</title>` и убрать ссылку на `vite.svg`; `src/App.tsx` временно возвращает `<main>Contactless check-in</main>`; в `src/main.tsx` убрать импорт `index.css`.

- [ ] **Step 7: Проверить тесты, типы, сборку**

Run: `npm test && npm run typecheck && npm run build`
Expected: тесты PASS, typecheck без ошибок, в `dist/` есть `index.html`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: tooling, tailwind, vitest, env config"
```

---

### Task 2: Перенос UI-кита с сайта

**Files:**
- Create: `src/components/ui/*.tsx` (копии с сайта), `src/components/ui/link.tsx` (новый), `src/lib/utils.ts`, `src/styles/globals.css`, `src/fonts/ProximaNova-{Regular,Semibold,Bold}.woff2`
- Modify: `src/main.tsx`
- Test: `src/components/ui/button.test.tsx`, `src/components/ui/link.test.tsx`

**Interfaces:**
- Produces: компоненты `Button`, `Badge`, `Card`, `Dialog`, `Input`, `Label`, `NativeSelect`, `Select`, `Skeleton`, `Spinner`, `Switch`, `Table`, `Tabs`, `Textarea`, `Tooltip`, `Popover`, `Checkbox`, `RadioGroup`, `Accordion` с теми же пропсами, что на сайте; `Link` с пропсами `color | variant | size | underline` + атрибуты `<a>`; `cn()`.
- Produces: токены Tailwind `brand`, `primary`, `foreground`, `muted`, `border`, `success`, `destructive`, utility `shadow-card`, шрифт `font-proxima`.

- [ ] **Step 1: Скопировать файлы с сайта**

Из `wf_frontend_next/src/components/ui/` скопировать все `.tsx`, кроме `link.tsx`, `date-picker.tsx`, `day-picker-theme.ts`. Скопировать `wf_frontend_next/src/lib/utils.ts` как есть. Скопировать три файла `ProximaNova-*.woff2` из `wf_frontend_next/src/fonts/`.

- [ ] **Step 2: Написать падающие тесты**

```tsx
// src/components/ui/button.test.tsx
import {render, screen} from '@testing-library/react'
import {Button} from './button'
test('renders a disabled button', () => {
	render(<Button disabled>Принять</Button>)
	expect(screen.getByRole('button', {name: 'Принять'})).toBeDisabled()
})
```

```tsx
// src/components/ui/link.test.tsx
import {render, screen} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {Link} from './link'
test('internal href renders a router link', () => {
	render(<MemoryRouter><Link href="/checkins">Заезды</Link></MemoryRouter>)
	expect(screen.getByRole('link', {name: 'Заезды'})).toHaveAttribute('href', '/checkins')
})
test('external href renders a plain anchor with target', () => {
	render(<Link href="https://example.com" target="_blank">Сайт</Link>)
	expect(screen.getByRole('link', {name: 'Сайт'})).toHaveAttribute('target', '_blank')
})
```

- [ ] **Step 3: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, `./link` не найден, `./button` падает на `@/lib/utils`, пока нет alias-резолва в tsx (или проходит, если alias уже есть, тогда падает только link).

- [ ] **Step 4: Написать `src/components/ui/link.tsx` и `src/styles/globals.css`**

`link.tsx`: те же `linkVariants` (cva) и тип `LinkProps`, что на сайте; `href` начинающийся с `/` рендерит `react-router-dom` `Link` с `to={href}`, иначе `<a>`.

`globals.css`: `@import "tailwindcss";` затем блок `@theme` с токенами из `wf_frontend_next/src/globals.scss` (цвета `--color-brand` … `--color-destructive`, размеры `--text-xxs`, `--text-tiny`, `--text-3_5xl`, `--text-10xl`, `--font-proxima: 'Proxima Nova', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`); три `@font-face` для `Proxima Nova` 400/600/700 с `font-display: swap`; `@utility shadow-card` как на сайте; `body {background-color: #fcfcfc; font-size: 14px; font-family: var(--font-proxima)}`; блок автозаполнения `input:-webkit-autofill` с сайта. В `main.tsx` импортировать `@/styles/globals.css`.

- [ ] **Step 5: Проверить**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS, в `dist/assets` есть css со строкой `--color-brand`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: port shadcn ui kit and theme tokens from the site"
```

---

### Task 3: API-клиент и типы из OpenAPI

**Files:**
- Create: `src/api/schema.d.ts` (генерация), `src/api/types.ts`, `src/api/client.ts`, `src/api/checkins.ts`, `src/test/msw/server.ts`, `src/test/msw/handlers.ts`, `src/test/fixtures/checkins.ts`
- Modify: `src/test/setup.ts`
- Test: `src/api/client.test.ts`, `src/api/checkins.test.ts`

**Interfaces:**
- Produces в `types.ts`: `CheckinOut`, `CheckinWithDocumentsOut`, `CheckinDocumentOut`, `CheckinPageOut`, `CheckinStatusUpdateIn`, `CheckinStatus` как `components['schemas'][...]` из `schema.d.ts`.
- Produces в `client.ts`: `class ApiError extends Error {status: number; detail: string}`; `type GetToken = () => Promise<string | null>`; `interface ApiClient {request<T>(path: string, init?: RequestInit & {query?: Record<string, string | number | undefined>}): Promise<T>}`; `createApiClient(opts: {baseUrl: string; getToken: GetToken; fetchFn?: typeof fetch}): ApiClient`.
- Produces в `checkins.ts`: `interface CheckinsFilters {hotelId?: string; guestPhone?: string; status?: CheckinStatus; limit?: number; offset?: number}`; `checkinsApi(client: ApiClient)` с методами `list(filters): Promise<CheckinPageOut>`, `get(bookingId: string): Promise<CheckinWithDocumentsOut>`, `updateStatus(bookingId: string, body: CheckinStatusUpdateIn): Promise<CheckinWithDocumentsOut>`, `uploadDocument(bookingId: string, input: {documentType: string; file: File}): Promise<CheckinDocumentOut>`, `getDocumentUrl(bookingId: string, s3Key: string): Promise<{url: string}>`; `type CheckinsApi = ReturnType<typeof checkinsApi>`.
- Produces в тестах: `server` MSW с `handlers`, `fixtures.checkins: CheckinWithDocumentsOut[]` по одному заезду на статус, `fixtures.page(items)`.

- [ ] **Step 1: Сгенерировать схему**

Run: `npm run api:types`
Expected: появился `src/api/schema.d.ts` с `CheckinStatus` и четырьмя путями `/api/v1/contactless_checkin/...`. Если сеть недоступна, скопировать `openapi.json` локально и сгенерировать из файла, результат тот же.

- [ ] **Step 2: Поднять MSW в тестах**

`src/test/msw/server.ts`: `setupServer(...handlers)`. В `setup.ts`: `beforeAll(() => server.listen({onUnhandledRequest: 'error'}))`, `afterEach(() => server.resetHandlers())`, `afterAll(() => server.close())`. Базовый URL в тестах `https://api.test`. Фикстуры: `booking_id` валидные uuid, `hotel_id: '1'`, у одного заезда `room_id: null`, у `checkin_rejected` заполнен `status_comment`, у `checkin_on_moderation` два документа (`image/jpeg` и `application/pdf`). Хендлеры: GET list (фильтрует фикстуры по query), GET detail (404 для неизвестного id), PATCH status (409, если статус не `checkin_on_moderation`), POST documents (возвращает `CheckinDocumentOut`), GET documents/url (возвращает `{url: 'https://files.test/doc'}`).

- [ ] **Step 3: Написать падающие тесты клиента**

```ts
// src/api/client.test.ts
test('adds bearer token and prefix', async () => {
	// server.use(http.get('https://api.test/api/v1/contactless_checkin/ping', ({request}) => HttpResponse.json({auth: request.headers.get('Authorization')})))
	// createApiClient({baseUrl: 'https://api.test', getToken: async () => 'tok'}).request('/ping') -> {auth: 'Bearer tok'}
})
test('throws ApiError with detail string on 401', async () => {
	// 401 {detail: 'Invalid authentication credentials'} -> rejects ApiError {status: 401, detail: 'Invalid authentication credentials'}
})
test('takes first msg from 422 detail array', async () => {
	// 422 {detail: [{loc: [], msg: 'field required', type: 'missing'}]} -> detail 'field required'
})
test('serializes query and skips undefined', async () => {
	// request('/checkins', {query: {hotel_id: '1', status: undefined, limit: 50}}) -> url ends with '?hotel_id=1&limit=50'
})
```

```ts
// src/api/checkins.test.ts
test('list maps filters to query params', async () => {
	// list({hotelId: '1', status: 'checkin_on_moderation', offset: 50}) -> запрос содержит hotel_id=1&status=checkin_on_moderation&offset=50&limit=50
})
test('uploadDocument sends multipart with document_type and file', async () => {
	// перехватить request.formData(): get('document_type') === 'passport_main', get('file') instanceof File
})
test('updateStatus returns ApiError 409 for already moderated', async () => {
	// updateStatus(acceptedId, {status: 'checkin_accepted', comment: null}) -> rejects ApiError {status: 409}
})
```

- [ ] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули `./client`, `./checkins` не найдены.

- [ ] **Step 5: Реализовать `client.ts` и `checkins.ts`**

`client.ts`: константа `API_PREFIX = '/api/v1/contactless_checkin'`; URL собирается `new URL(baseUrl + API_PREFIX + path)`, query через `searchParams.set` для значений `!== undefined`; заголовок `Authorization: Bearer <token>` если токен есть; тело-объект (не `FormData`) сериализуется в JSON с `Content-Type: application/json`; при `!response.ok` читается JSON, `detail` строка или `detail[0].msg`, иначе `response.statusText`, бросается `ApiError`; статус 204 возвращает `undefined as T`. `checkins.ts`: `list` подставляет `limit` по умолчанию 50 и `offset` 0; `uploadDocument` формирует `FormData` с полями `document_type` и `file`; `getDocumentUrl` вызывает `GET /checkins/${bookingId}/documents/url` с query `s3_key`.

- [ ] **Step 6: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: typed api client over openapi schema with msw tests"
```

---

### Task 4: Logto, маршруты, каркас приложения

**Files:**
- Create: `src/config/logto.ts`, `src/api/useApi.ts`, `src/api/queries.ts`, `src/auth/RequireAuth.tsx`, `src/auth/CallbackPage.tsx`, `src/components/layout/AppShell.tsx`, `src/components/common/ErrorMessage.tsx`, `src/components/common/EmptyState.tsx`, `src/app/providers.tsx`, `src/app/router.tsx`, `src/features/checkins/CheckinsPage.tsx` (заглушка), `src/features/checkin/CheckinPage.tsx` (заглушка), `src/test/mockLogto.ts`, `src/test/renderWithProviders.tsx`
- Modify: `src/App.tsx`
- Test: `src/auth/RequireAuth.test.tsx`, `src/app/providers.test.tsx`

**Interfaces:**
- Consumes: `checkinsApi`, `ApiError` из Task 3; `env` из Task 1.
- Produces: `logtoConfig: LogtoConfig` (`endpoint`, `appId`, `resources: [env.VITE_LOGTO_API_RESOURCE]`, `scopes: [UserScope.Profile, UserScope.Email]`).
- Produces: `useApi(): CheckinsApi`, клиент мемоизирован, `getToken = () => getAccessToken(env.VITE_LOGTO_API_RESOURCE)`.
- Produces в `queries.ts`: `checkinsKeys = {all: ['checkins'], list: (f: CheckinsFilters) => [...], detail: (id: string) => [...]}`; хуки `useCheckinsQuery(filters)`, `useCheckinQuery(bookingId)`, `useUpdateStatusMutation(bookingId)` (инвалидирует `checkinsKeys.all`), `useUploadDocumentMutation(bookingId)` (инвалидирует `detail`), `useDocumentUrlQuery(bookingId, s3Key, enabled: boolean)`.
- Produces: `RequireAuth` (рендерит `<Outlet/>`), `CallbackPage`, `AppShell` (шапка «Бесконтактное заселение», имя пользователя, «Выйти», `<Outlet/>` в `main.mx-auto.max-w-6xl.p-4`), `Providers({children})`, `router`.
- Produces в тестах: `mockLogto(overrides: Partial<ReturnType<typeof useLogto>>)` через `vi.mock('@logto/react')`; `renderWithProviders(ui, {route?: string})` с `MemoryRouter` и свежим `QueryClient` без retry.

- [ ] **Step 1: Написать падающие тесты**

```tsx
// src/auth/RequireAuth.test.tsx
test('redirects unauthenticated user to Logto sign in with /callback', async () => {
	const signIn = vi.fn()
	mockLogto({isAuthenticated: false, isLoading: false, signIn})
	renderWithProviders(<Routes><Route element={<RequireAuth/>}><Route path="/" element={<div>secret</div>}/></Route></Routes>)
	await waitFor(() => expect(signIn).toHaveBeenCalledWith(`${window.location.origin}/callback`))
	expect(screen.queryByText('secret')).not.toBeInTheDocument()
})
test('renders outlet when authenticated', () => { /* isAuthenticated: true -> 'secret' виден */ })
test('shows spinner while loading', () => { /* isLoading: true -> role="status" */ })
```

```tsx
// src/app/providers.test.tsx
test('401 from api triggers sign in again', async () => {
	// mockLogto({isAuthenticated: true, getAccessToken: async () => 'expired', signIn})
	// server.use(GET list -> 401); рендер компонента с useCheckinsQuery({}) внутри Providers
	// await waitFor(() => expect(signIn).toHaveBeenCalled())
})
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули не найдены.

- [ ] **Step 3: Реализовать auth, providers, router**

`RequireAuth`: `useLogto()`; `isLoading` -> `<Spinner role="status"/>`; `!isAuthenticated` -> `useEffect(() => signIn(origin + '/callback'))`, возвращает `null`; иначе `<Outlet/>`. `CallbackPage`: `useHandleSignInCallback(() => navigate('/checkins', {replace: true}))`, при `error` показывает `ErrorMessage` с текстом ошибки и ссылкой «Войти ещё раз». `Providers`: снаружи `LogtoProvider config={logtoConfig}`, внутри компонент `QueryProvider`, который создаёт `QueryClient` один раз через `useState` с `QueryCache({onError})` и `MutationCache({onError})`: если `error instanceof ApiError && error.status === 401` -> `signIn(origin + '/callback')`; `defaultOptions.queries = {retry: 1, staleTime: 30_000}`. `router`: `createBrowserRouter([{path: '/callback', element: <CallbackPage/>}, {element: <RequireAuth/>, children: [{element: <AppShell/>, children: [{index: true, element: <Navigate to="/checkins" replace/>}, {path: 'checkins', element: <CheckinsPage/>}, {path: 'checkins/:bookingId', element: <CheckinPage/>}]}]}, {path: '*', element: <EmptyState title="Страница не найдена"/>}])`. `AppShell`: имя из `fetchUserInfo()` (`name ?? username ?? email`), кнопка «Выйти» -> `signOut(window.location.origin)`. Заглушки страниц возвращают заголовок.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: logto auth, query provider, router and app shell"
```

---

### Task 5: Список заездов

**Files:**
- Create: `src/features/checkins/statuses.ts`, `src/features/checkins/StatusBadge.tsx`, `src/features/checkins/useCheckinsFilters.ts`, `src/features/checkins/CheckinFilters.tsx`, `src/features/checkins/CheckinsTable.tsx`, `src/components/common/Pagination.tsx`, `src/lib/format.ts`
- Modify: `src/features/checkins/CheckinsPage.tsx`
- Test: `src/features/checkins/statuses.test.ts`, `src/features/checkins/useCheckinsFilters.test.tsx`, `src/features/checkins/CheckinsPage.test.tsx`

**Interfaces:**
- Consumes: `useCheckinsQuery`, `hotelName`, UI-кит.
- Produces: `STATUS_LABELS: Record<CheckinStatus, string>` ровно: `docs_waiting: 'Ждём документы'`, `checkin_on_moderation: 'На проверке'`, `checkin_accepted: 'Принят'`, `checkin_rejected: 'Отклонён'`; `STATUS_OPTIONS` для селекта с первым пунктом `{value: '', label: 'Все'}`; `StatusBadge({status})`.
- Produces: `PAGE_SIZE = 50`; `useCheckinsFilters(): {filters: CheckinsFilters; page: number; setFilter(name: 'status' | 'hotel' | 'phone', value: string): void; setPage(page: number): void}`, состояние в `useSearchParams`, смена фильтра сбрасывает `page` на 1, статус по умолчанию `checkin_on_moderation`, если параметра `status` нет в URL (пустая строка `status=` означает «Все»).
- Produces: `formatDateTime(iso: string): string` в формате `dd.MM.yyyy HH:mm` (date-fns, локаль `ru`); `Pagination({total, page, pageSize, onChange})` с текстом `«{from}–{to} из {total}»`.

- [ ] **Step 1: Написать падающие тесты**

```ts
// statuses.test.ts
test('labels cover all statuses', () => {
	expect(Object.keys(STATUS_LABELS).sort()).toEqual(['checkin_accepted', 'checkin_on_moderation', 'checkin_rejected', 'docs_waiting'])
	expect(STATUS_LABELS.checkin_on_moderation).toBe('На проверке')
})
```

```tsx
// useCheckinsFilters.test.tsx  (renderHook внутри MemoryRouter с initialEntries)
test('defaults to on_moderation when status param absent', () => { /* filters.status === 'checkin_on_moderation', offset 0 */ })
test('empty status param means all', () => { /* route '/checkins?status=' -> filters.status undefined */ })
test('page 3 gives offset 100 and setFilter resets page', () => { /* '/checkins?page=3' -> offset 100; setFilter('hotel','1') -> page 1 */ })
```

```tsx
// CheckinsPage.test.tsx
test('renders rows from api with hotel name, dates and status label', async () => {
	// VITE_HOTELS в тесте: vi.mock('@/config/hotels') -> hotelName('1') === 'Винтерфелл Арбат'
	// ждём строку с guest_name фикстуры, в ней 'Винтерфелл Арбат', 'На проверке', дата в формате dd.MM.yyyy
})
test('unknown hotel id is shown as is', async () => { /* фикстура с hotel_id '77' -> текст '77' */ })
test('changing status filter updates url and request', async () => {
	// выбрать в селекте 'Принят' -> location.search содержит status=checkin_accepted и в таблице только принятый заезд
})
test('shows empty state when no items', async () => { /* server.use(list -> page([])) -> 'Заездов не найдено' */ })
test('row click navigates to detail', async () => { /* клик по строке -> location.pathname === `/checkins/${booking_id}` */ })
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Реализовать**

`CheckinFilters`: `NativeSelect` статуса (`STATUS_OPTIONS`), `NativeSelect` отеля (пункт «Все отели» + `Object.entries(HOTELS)`), форма с `Input` телефона (placeholder «+79991234567, точное совпадение») и кнопкой «Найти», submit вызывает `setFilter('phone', value.trim())`. `CheckinsTable`: `Table` из UI-кита, колонки «Гость», «Телефон», «Отель», «Заезд», «Выезд», «Статус»; `isLoading` -> 5 строк `Skeleton`; пустой список -> `EmptyState title="Заездов не найдено"`; строка `onClick -> navigate(`/checkins/${booking_id}`)`, `className="cursor-pointer hover:bg-muted"`. `CheckinsPage`: заголовок «Заезды», фильтры, таблица, `Pagination`, ошибка запроса -> `ErrorMessage` с `error.detail`.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: check-ins list with filters, pagination and status badges"
```

---

### Task 6: Карточка заезда и смена статуса

**Files:**
- Create: `src/features/checkin/CheckinInfo.tsx`, `src/features/checkin/StatusActions.tsx`
- Modify: `src/features/checkin/CheckinPage.tsx`
- Test: `src/features/checkin/CheckinPage.test.tsx`, `src/features/checkin/StatusActions.test.tsx`

**Interfaces:**
- Consumes: `useCheckinQuery`, `useUpdateStatusMutation`, `StatusBadge`, `formatDateTime`, `hotelName`, `Dialog`, `Textarea`, `Button`.
- Produces: `CheckinInfo({checkin: CheckinWithDocumentsOut})`; `StatusActions({checkin})`, рендерит `null`, если `checkin.status !== 'checkin_on_moderation'`.
- Produces: место под документы: `CheckinPage` рендерит `<DocumentsSection checkin={checkin}/>` из `src/features/documents/DocumentsSection.tsx` (появится в Task 7), до этого временная заглушка внутри `CheckinPage`.

- [ ] **Step 1: Написать падающие тесты**

```tsx
// CheckinPage.test.tsx
test('shows guest info, room fallback and status comment', async () => {
	// фикстура с room_id null -> 'Не назначен'; rejected фикстура -> виден status_comment
})
test('shows not found for unknown id', async () => { /* route '/checkins/<random uuid>' -> 'Заезд не найден' */ })
```

```tsx
// StatusActions.test.tsx
test('accept sends accepted status with null comment and refreshes', async () => {
	// перехват PATCH body: {status: 'checkin_accepted', comment: null}; после ответа бейдж 'Принят', кнопок нет
})
test('reject requires a comment', async () => {
	// клик «Отклонить» -> диалог; кнопка подтверждения disabled пока textarea пуста; после ввода -> PATCH {status: 'checkin_rejected', comment: 'Фото нечитаемое'}
})
test('409 shows conflict message and refetches', async () => {
	// server.use(PATCH -> 409); клик «Принять» -> текст 'Статус уже изменён другим сотрудником'; GET detail вызван повторно
})
test('hidden when status is not on moderation', () => { /* accepted -> queryByRole('button', {name: 'Принять'}) null */ })
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Реализовать**

`CheckinPage`: `useParams`, `useCheckinQuery`; `isLoading` -> `Skeleton`; `ApiError 404` -> `EmptyState title="Заезд не найден"` со ссылкой «К списку»; иначе `Card` с заголовком `guest_name` + `StatusBadge`, `CheckinInfo`, секция документов, `StatusActions`. `CheckinInfo`: `dl` с «Телефон», «Почта», «Отель» (`hotelName`), «Номер» (`room_id ?? 'Не назначен'`), «Заезд», «Выезд», «Комментарий» (только если `status_comment`). `StatusActions`: кнопки «Принять» и «Отклонить»; «Отклонить» открывает `Dialog` с `Textarea maxLength={2000}` и кнопкой «Отклонить заезд», `disabled` при пустом `trim()`; `mutate` с `onError`: `ApiError 409` -> сообщение «Статус уже изменён другим сотрудником» и `queryClient.invalidateQueries(checkinsKeys.detail(id))`, иначе `ErrorMessage` с `detail`.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: check-in details with accept and reject actions"
```

---

### Task 7: Загрузка документа

**Files:**
- Create: `src/features/documents/documentTypes.ts`, `src/features/documents/UploadDocumentForm.tsx`, `src/features/documents/DocumentsSection.tsx`, `src/features/documents/DocumentsList.tsx`
- Modify: `src/features/checkin/CheckinPage.tsx` (подключить `DocumentsSection`)
- Test: `src/features/documents/documentTypes.test.ts`, `src/features/documents/UploadDocumentForm.test.tsx`

**Interfaces:**
- Consumes: `useUploadDocumentMutation`.
- Produces: `DOCUMENT_TYPES = [{value: 'passport_main', label: 'Паспорт, разворот с фото'}, {value: 'passport_registration', label: 'Паспорт, регистрация'}, {value: 'other', label: 'Другой документ'}] as const`; `documentTypeLabel(value: string): string` (неизвестный тип возвращает сам `value`); `ACCEPTED_MIME = ['application/pdf', 'image/jpeg', 'image/png']`; `MAX_FILE_SIZE = 10 * 1024 * 1024`; `validateFile(file: File): string | null` с текстами «Файл больше 10 МБ» и «Поддерживаются PDF, JPG и PNG».
- Produces: `UploadDocumentForm({bookingId})`; `DocumentsSection({checkin})` = заголовок «Документы», `DocumentsList`, `UploadDocumentForm`; `DocumentsList({checkin})` в этой задаче без просмотра: тип, имя файла, при пустом списке «Документов пока нет».

- [ ] **Step 1: Написать падающие тесты**

```ts
// documentTypes.test.ts
test('validateFile rejects big and unsupported files', () => {
	expect(validateFile(new File([new Uint8Array(MAX_FILE_SIZE + 1)], 'a.pdf', {type: 'application/pdf'}))).toBe('Файл больше 10 МБ')
	expect(validateFile(new File(['x'], 'a.gif', {type: 'image/gif'}))).toBe('Поддерживаются PDF, JPG и PNG')
	expect(validateFile(new File(['x'], 'a.jpg', {type: 'image/jpeg'}))).toBeNull()
})
test('unknown document type label falls back to value', () => { expect(documentTypeLabel('visa')).toBe('visa') })
```

```tsx
// UploadDocumentForm.test.tsx
test('submits multipart with chosen type and file, then list refreshes', async () => {
	// выбрать 'passport_registration', загрузить jpg через userEvent.upload, клик «Загрузить»
	// перехваченная formData: document_type 'passport_registration'; после успеха GET detail вызван снова, инпут файла очищен
})
test('client-side validation blocks oversize file', async () => { /* 'Файл больше 10 МБ', запрос не отправлен */ })
test('server 415 shows unsupported message', async () => { /* server.use(POST -> 415) -> 'Поддерживаются PDF, JPG и PNG' */ })
test('server 413 shows size message', async () => { /* 413 -> 'Файл больше 10 МБ' */ })
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Реализовать**

`UploadDocumentForm`: `NativeSelect` типа (по умолчанию `passport_main`), `Input type="file" accept={ACCEPTED_MIME.join(',')}`, кнопка «Загрузить» `disabled` без файла или во время `isPending`; перед `mutate` вызвать `validateFile`; `onError`: 413 -> «Файл больше 10 МБ», 415 -> «Поддерживаются PDF, JPG и PNG», иначе `detail`; `onSuccess` сбрасывает форму. Подключить `DocumentsSection` в `CheckinPage`.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: upload check-in documents with client and server validation"
```

---

### Task 8: Просмотр документа

**Files:**
- Create: `src/features/documents/DocumentViewer.tsx`
- Modify: `src/features/documents/DocumentsList.tsx`
- Test: `src/features/documents/DocumentsList.test.tsx`

**Interfaces:**
- Consumes: `useDocumentUrlQuery(bookingId, s3Key, enabled)`, `Dialog`, `Spinner`, `documentTypeLabel`.
- Produces: `DocumentViewer({bookingId, document: CheckinDocumentOut, open, onOpenChange})`: `content_type` с префиксом `image/` -> `<img alt={filename}>`, `application/pdf` -> `<iframe title={filename}>`, ошибка 404 или 405 -> текст «Просмотр недоступен: сервер пока не отдаёт ссылки на файлы», другая ошибка -> `ErrorMessage`.
- Produces: в `DocumentsList` у каждой строки кнопка «Открыть», запрос ссылки выполняется только при открытом диалоге (`enabled: open`).

- [ ] **Step 1: Написать падающие тесты**

```tsx
// DocumentsList.test.tsx
test('lists documents with type labels', async () => { /* 'Паспорт, разворот с фото', имя файла */ })
test('opening an image document renders img with presigned url', async () => {
	// клик «Открыть» у jpeg -> img src 'https://files.test/doc'; запрос url содержит s3_key документа
})
test('pdf renders iframe', async () => { /* iframe title === filename */ })
test('404 from url endpoint shows unavailable message', async () => { /* server.use(GET url -> 404) -> 'Просмотр недоступен' */ })
test('url is not requested until dialog opens', async () => { /* счётчик вызовов хендлера 0 после рендера списка */ })
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Реализовать `DocumentViewer`, кнопки в `DocumentsList`**

Диалог на всю ширину `max-w-4xl`, тело `min-h-[60vh]`; `isLoading` -> `Spinner`; `img` с `className="max-h-[75vh] mx-auto object-contain"`; `iframe` с `className="w-full h-[75vh]"`.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: document viewer over presigned urls"
```

---

### Task 9: Docker, CI, README

**Files:**
- Create: `Dockerfile`, `nginx.conf`, `.dockerignore`, `.github/workflows/ci.yml`
- Modify: `README.md`

**Interfaces:**
- Consumes: `npm run build`, переменные из `.env.example`.
- Produces: образ, раздающий `dist/` на порту 80 с fallback на `index.html`; CI на push и PR: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

- [ ] **Step 1: `Dockerfile` и `nginx.conf`**

Стадия build на `node:22-alpine`: `COPY package*.json`, `npm ci`, `COPY . .`, `ARG` и `ENV` для пяти `VITE_*`, `npm run build`. Стадия run на `nginx:1.27-alpine`: `COPY nginx.conf /etc/nginx/conf.d/default.conf`, `COPY --from=build /app/dist /usr/share/nginx/html`. `nginx.conf`: `listen 80`, `root /usr/share/nginx/html`, `location / { try_files $uri /index.html; }`, `location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }`, `gzip on` для `text/css application/javascript application/json`. `.dockerignore`: `node_modules`, `dist`, `.env*`, `docs`.

- [ ] **Step 2: Проверить образ**

Run: `docker build --build-arg VITE_API_BASE_URL=https://contactless.wf-hotels.ru --build-arg VITE_LOGTO_ENDPOINT=https://auth.example.com --build-arg VITE_LOGTO_APP_ID=app --build-arg VITE_LOGTO_API_RESOURCE=https://contactless.wf-hotels.ru/api -t contactless-check-in-front . && docker run --rm -d -p 8089:80 --name ccf contactless-check-in-front && curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8089/checkins/abc; docker rm -f ccf`
Expected: сборка успешна, curl печатает `200` (fallback на index.html).

- [ ] **Step 3: CI и README**

`.github/workflows/ci.yml`: `actions/checkout@v4`, `actions/setup-node@v4` с `node-version: 22` и `cache: npm`, шаги `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. `README.md`: назначение, запуск (`cp .env.example .env.local`, `npm i`, `npm run dev`), команды, настройка Logto (создать SPA-приложение, redirect URI `http://localhost:5173/callback` и прод, post sign-out URI, API resource с индикатором `https://contactless.wf-hotels.ru/api`), раздел «Зависимости от бэкенда» со ссылкой на спеку.

- [ ] **Step 4: Проверить**

Run: `npm run lint && npm run typecheck && npm test && npm run build`
Expected: всё PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: docker image, nginx config, ci workflow and readme"
```
