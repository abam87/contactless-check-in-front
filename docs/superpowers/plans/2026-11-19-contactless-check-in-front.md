# Contactless check-in front Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Кабинет паспортистки для проверки документов онлайн-заселения поверх API `contactless-check-in`, со входом через Logto.

**Architecture:** SPA на Vite + React, собирается статикой и раздаётся nginx. Авторизация и токен к API через `@logto/react`, данные через TanStack Query поверх тонкого fetch-клиента с типами из OpenAPI. UI-кит свой: компоненты shadcn/ui, сгенерированные CLI, и собственная спокойная тема на Tailwind 4 (раздел «Визуальный стиль» в спеке).

**Tech Stack:** Vite 7, Vitest 5, React 19, TypeScript strict, React Router 7, TanStack Query 5, `@logto/react`, Tailwind 4 (`@tailwindcss/vite`), `radix-ui`, `class-variance-authority`, `@fontsource-variable/inter`, lucide-react, date-fns, Vitest, Testing Library, MSW, openapi-typescript.

**Spec:** `docs/superpowers/specs/2026-11-19-contactless-check-in-front-design.md`

## Global Constraints

- Node 22 (`.nvmrc`), Vite 7. Перед командами `nvm use`.
- TypeScript strict, `npm run typecheck` без ошибок после каждой задачи.
- Форматирование Prettier в стиле шаблона Vite (`.prettierrc.json`: 2 пробела, одинарные кавычки, без точек с запятой, висячие запятые, ширина 100). После каждой задачи `npm run format` и `npm run format:check`. `docs/` и сгенерированный `schema.d.ts` не форматируются.
- API префикс `/api/v1/contactless_checkin`, типы только из `src/api/schema.d.ts`, руками схему не править.
- Токен к API только из `useLogto().getAccessToken(env.VITE_LOGTO_API_RESOURCE)`. Никаких ключей сервиса в коде и env.
- Все тексты интерфейса на русском, подписи статусов и типов документов ровно как в спеке.
- UI-компоненты берутся из `src/components/ui` (shadcn/ui). Цвета только через токены темы из `globals.css`, без захардкоженных hex и ярких классов Tailwind (`bg-red-500` и т. п.) в фичах.
- С сайта `wf_frontend_next` ничего не переносить.
- Коммиты conventional commits, в конце сообщения строка `Co-Authored-By` текущей модели.
- Коммитить только по просьбе пользователя. Шаги «Commit» ниже выполнять, когда пользователь попросит; до этого изменения остаются в рабочей копии.
- Журнал задач `docs/task-log.md`: в сообщении коммита задачи строка `Task: N`; после коммита дописать в журнал строку (дата, задача, хеш, что сделано, какие проверки прошли, известные проблемы) и закоммитить `docs: log task N`. Найденную позже ошибку записывать к задаче, где она появилась, со ссылкой на коммит-исправление.

## Review Focus

- Истёкший или отозванный токен: API отвечает 401, пользователь должен уйти на вход в Logto, а не увидеть пустой экран. Тест в Task 4.
- Два сотрудника модерируют один заезд: второй получает 409 и видит «Статус уже изменён другим сотрудником», карточка перечитывается. Тест в Task 6.
- Файл больше 10 МБ или не PDF/JPEG/PNG: понятное сообщение и до отправки, и при 413/415 от сервера. Тест в Task 7.
- `room_id: null`, `hotel_id`, которого нет в `/hotels`, и недоступная ручка `/hotels`: показываем «Не назначен» и сырой id, фильтр по отелю скрыт, список работает. Тесты в Task 5 и Task 6.
- У документа ещё нет `url` (бэкенд не обновлён) или картинка по ссылке не загрузилась: «Просмотр недоступен», остальная карточка работает. Тест в Task 8.

---

### Task 1: Инструменты, Tailwind, тесты, env

**Files:**
- Modify: `package.json`, `vite.config.ts`, `tsconfig.app.json`, `tsconfig.json`
- Create: `.env.example`, `src/config/env.ts`, `src/test/setup.ts`
- Delete: `src/App.css`, `src/index.css`, `src/assets/react.svg`, `public/vite.svg`
- Test: `src/config/env.test.ts`

**Interfaces:**
- Produces: `parseEnv(raw: Record<string, unknown>): Env` и `env: Env` в `src/config/env.ts`, где `Env = {VITE_API_BASE_URL: string; VITE_LOGTO_ENDPOINT: string; VITE_LOGTO_APP_ID: string; VITE_LOGTO_API_RESOURCE: string}`.
- Produces: alias `@/*` -> `src/*`, vitest с jsdom и `src/test/setup.ts`, скрипты `test`, `test:watch`, `typecheck`, `api:types`.

- [ ] **Step 1: Установить зависимости**

```bash
npm i react-router-dom@^7 @tanstack/react-query@^5 @logto/react@^4 radix-ui@^1 class-variance-authority clsx tailwind-merge@^3 lucide-react date-fns@^4 @fontsource-variable/inter@^5
npm i -D tailwindcss@^4 @tailwindcss/vite@^4 vitest@^5 jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom msw@^2 openapi-typescript@^7 @types/node@^22
```

- [ ] **Step 2: Настроить `vite.config.ts`, tsconfig и скрипты**

`vite.config.ts`: плагины `react()`, `tailwindcss()`; `server: {port: 3001, strictPort: true}` (этот origin уже разрешён в CORS бэкенда); `resolve.alias['@'] = path.resolve(__dirname, 'src')`; блок `test: {environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'], env: {VITE_API_BASE_URL: 'https://api.test', ...}}` (без `env` модуль `env.ts` падает при импорте в тестах) (импортировать `defineConfig` из `vitest/config`). В `tsconfig.app.json` добавить `"baseUrl": "."`, `"paths": {"@/*": ["src/*"]}`, `"types": ["vitest/globals", "@testing-library/jest-dom"]`. Скрипты: `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc -p tsconfig.app.json --noEmit"`, `"api:types": "openapi-typescript https://contactless.wf-hotels.ru/api/v1/openapi.json -o src/api/schema.d.ts"`.

`src/test/setup.ts`: `import '@testing-library/jest-dom/vitest'` и `afterEach(cleanup)`. MSW-сервер добавится в Task 3.

- [ ] **Step 3: Написать падающие тесты env**

```ts
// src/config/env.test.ts
import {parseEnv} from './env'
const valid = {VITE_API_BASE_URL: 'https://contactless.wf-hotels.ru', VITE_LOGTO_ENDPOINT: 'https://auth.example.com', VITE_LOGTO_APP_ID: 'app', VITE_LOGTO_API_RESOURCE: 'https://contactless.wf-hotels.ru/api'}
test('parses valid env', () => {
	expect(parseEnv(valid)).toEqual(valid)
})
test('throws when VITE_LOGTO_APP_ID is missing', () => {
	expect(() => parseEnv({...valid, VITE_LOGTO_APP_ID: undefined})).toThrow(/VITE_LOGTO_APP_ID/)
})
```

- [ ] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модуль `./env` не найден.

- [ ] **Step 5: Реализовать `src/config/env.ts`**

`env.ts` без библиотек: каждая переменная непустая строка, три URL проверяются через `new URL`; `parseEnv` собирает все ошибки и бросает один `Error` с их списком; `export const env = parseEnv(import.meta.env)`.

- [ ] **Step 6: `.env.example` и чистка шаблона**

`.env.example` с четырьмя переменными и комментариями, `VITE_API_BASE_URL=https://contactless.wf-hotels.ru`, `VITE_LOGTO_ENDPOINT=https://oauth.wf-hotels.ru`. Удалить `App.css`, `index.css`, svg из шаблона; в `index.html` поставить `lang="ru"`, `<title>Бесконтактное заселение</title>` и убрать ссылку на `vite.svg`; `src/App.tsx` временно возвращает `<main>Contactless check-in</main>`; в `src/main.tsx` убрать импорт `index.css`.

- [ ] **Step 7: Проверить тесты, типы, сборку**

Run: `npm test && npm run typecheck && npm run build`
Expected: тесты PASS, typecheck без ошибок, в `dist/` есть `index.html`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: tooling, tailwind, vitest, env config"
```

---

### Task 2: UI-кит и тема

**Files:**
- Create: `components.json`, `src/components/ui/*.tsx` (shadcn CLI), `src/components/ui/link.tsx` (новый), `src/lib/utils.ts`, `src/styles/globals.css`
- Modify: `src/main.tsx`
- Test: `src/components/ui/button.test.tsx`, `src/components/ui/link.test.tsx`, `src/components/ui/badge.test.tsx`

**Interfaces:**
- Produces: shadcn-компоненты `Button`, `Badge`, `Card`, `Dialog`, `Input`, `Label`, `NativeSelect`, `Skeleton`, `Spinner`, `Table`, `Textarea`, `Tooltip`; `Badge` с дополнительными вариантами `neutral | warning | success | danger`; `Link` (`href` + атрибуты `<a>`, `variant: 'default' | 'muted'`); `cn()`.
- Produces: токены темы shadcn (`background`, `foreground`, `card`, `primary`, `muted`, `muted-foreground`, `border`, `ring`, `destructive`) и статусные `warning`, `success`, `danger` с парами `*-soft` (фон) / `*-foreground` (текст).

- [ ] **Step 1: Сгенерировать компоненты**

Сначала создать `src/styles/globals.css` с одной строкой `@import "tailwindcss";` и импортировать его в `main.tsx`: без этого `shadcn init` не найдёт Tailwind.

У текущего shadcn CLI у `init` нет `--base-color`, он работает пресетами. Поэтому `components.json` пишется руками (style `new-york`, `baseColor: stone`, `iconLibrary: lucide`), `src/lib/utils.ts` с `cn` тоже, затем:

```bash
npx shadcn@latest add button badge card dialog input label native-select skeleton spinner table textarea tooltip --yes
```

После `add` проверить импорты: CLI может подставить `import {cn} from "cn"` и поставить посторонний npm-пакет `cn`. Пакет удалить, импорт заменить на `@/lib/utils`.

`components.json`: style `new-york`, `tsx: true`, `cssVariables: true`, `css: src/styles/globals.css`, алиасы `@/components`, `@/lib/utils`. Сгенерированный код компонентов не править, кроме `badge.tsx` (Step 4).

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

```tsx
// src/components/ui/badge.test.tsx
import {render, screen} from '@testing-library/react'
import {Badge} from './badge'
test('warning variant uses soft status tokens', () => {
	render(<Badge variant="warning">На проверке</Badge>)
	expect(screen.getByText('На проверке')).toHaveClass('bg-warning-soft', 'text-warning-foreground')
})
```

- [ ] **Step 3: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, `./link` не найден, у `Badge` нет варианта `warning`.

- [ ] **Step 4: Тема, `link.tsx`, варианты `Badge`**

`globals.css` (после `init` переписать блок `:root`, тёмную тему `.dark` удалить): `@import "tailwindcss"; @import "@fontsource-variable/inter";`. Значения:
- `--background: #f7f7f5`, `--card: #ffffff`, `--popover: #ffffff`, `--foreground: #1c1917`, `--muted: #f0efed`, `--muted-foreground: #78716c`, `--border: #e7e5e4`, `--input: #e7e5e4`;
- `--primary: #4f6d8a`, `--primary-foreground: #ffffff`, `--ring: #4f6d8a`, `--accent: #eef2f6`, `--accent-foreground: #2f4a63`;
- `--destructive: #b4534b`;
- `--warning-soft: #f6eedd`, `--warning-foreground: #7a5a1e`; `--success-soft: #e6f0e8`, `--success-foreground: #3d6b4a`; `--danger-soft: #f6e5e3`, `--danger-foreground: #8f3b34`; `--neutral-soft: #efeeec`, `--neutral-foreground: #57534e`;
- `--radius: 0.5rem`, `--font-sans: 'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`.
Все новые переменные завести в `@theme inline` как `--color-*`. `body {font-size: 14px; font-family: var(--font-sans)}`. В `main.tsx` импортировать `@/styles/globals.css`.

В `eslint.config.js` для `src/components/ui/**` выключить `react-refresh/only-export-components`: shadcn экспортирует варианты `cva` рядом с компонентами.

`badge.tsx`: добавить в `badgeVariants` варианты `neutral: 'bg-neutral-soft text-neutral-foreground border-transparent'`, `warning`, `success`, `danger` по тому же образцу.

`link.tsx`: `cva` с вариантами `default: 'text-primary hover:underline underline-offset-4'` и `muted: 'text-muted-foreground hover:text-foreground'`; `href`, начинающийся с `/`, рендерит `react-router-dom` `Link` с `to={href}`, иначе `<a>`.

- [ ] **Step 5: Проверить**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS, в `dist/assets` есть css со строками `--color-warning-soft` и `Inter Variable`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: shadcn ui kit with calm custom theme"
```

---

### Task 3: API-клиент и типы из OpenAPI

**Files:**
- Create: `src/api/schema.d.ts` (генерация), `src/api/types.ts`, `src/api/client.ts`, `src/api/checkins.ts`, `src/test/msw/server.ts`, `src/test/msw/handlers.ts`, `src/test/fixtures/checkins.ts`
- Modify: `src/test/setup.ts`
- Test: `src/api/client.test.ts`, `src/api/checkins.test.ts`

**Interfaces:**
- Produces в `types.ts`: `CheckinOut`, `CheckinWithDocumentsOut`, `CheckinDocumentOut`, `CheckinPageOut`, `CheckinStatusUpdateIn`, `CheckinStatus` как `components['schemas'][...]` из `schema.d.ts`; временные `CheckinDocument = CheckinDocumentOut & {url?: string | null}`, `CheckinWithDocuments` (документы типа `CheckinDocument`) и `Hotel = {id: string; name: string}`: `url` и `/hotels` в схеме ещё нет, после их появления заменить алиасами. `get` и `updateStatus` возвращают `CheckinWithDocuments`, `uploadDocument` — `CheckinDocument`.
- Produces в `client.ts`: `class ApiError extends Error {status: number; detail: string}`, где ошибка `getToken` даёт `ApiError(401)` (тот же повторный вход, что при 401 от API), сетевой сбой — `ApiError(0, 'Нет связи с сервером')`, а `AbortError` пробрасывается как есть; `bookingId` в путях экранируется `encodeURIComponent`; `type GetToken = () => Promise<string | null>`; `interface ApiClient {request<T>(path: string, init?: RequestInit & {query?: Record<string, string | number | undefined>}): Promise<T>}`; `createApiClient(opts: {baseUrl: string; getToken: GetToken; fetchFn?: typeof fetch}): ApiClient`.
- Produces в `checkins.ts`: `interface CheckinsFilters {hotelId?: string; guestPhone?: string; status?: CheckinStatus; limit?: number; offset?: number}`; `checkinsApi(client: ApiClient)` с методами `list(filters): Promise<CheckinPageOut>`, `get(bookingId: string): Promise<CheckinWithDocumentsOut>`, `updateStatus(bookingId: string, body: CheckinStatusUpdateIn): Promise<CheckinWithDocumentsOut>`, `uploadDocument(bookingId: string, input: {documentType: string; file: File}): Promise<CheckinDocumentOut>`, `listHotels(): Promise<Hotel[]>` (`GET /hotels`); `type CheckinsApi = ReturnType<typeof checkinsApi>`.
- Produces в тестах: `server` MSW с `handlers`, `fixtures.checkins: CheckinWithDocumentsOut[]` по одному заезду на статус, `fixtures.page(items)`.

- [ ] **Step 1: Сгенерировать схему**

Run: `npm run api:types`
Expected: появился `src/api/schema.d.ts` с `CheckinStatus`, четырьмя путями `/api/v1/contactless_checkin/checkins...` и `healthcheck`. Если сеть недоступна, скопировать `openapi.json` локально и сгенерировать из файла, результат тот же.

- [ ] **Step 2: Поднять MSW в тестах**

`src/test/msw/server.ts`: `setupServer(...handlers)`. В `setup.ts`: `beforeAll(() => server.listen({onUnhandledRequest: 'error'}))`, `afterEach(() => server.resetHandlers())`, `afterAll(() => server.close())`. Базовый URL в тестах `https://api.test`. Фикстуры: `booking_id` валидные uuid, `hotel_id: '1'`, у одного заезда `room_id: null`, у `checkin_rejected` заполнен `status_comment`, у `checkin_on_moderation` два документа (`image/jpeg` и `application/pdf`). Хендлеры: GET list (фильтрует фикстуры по query), GET detail (404 для неизвестного id), PATCH status (409, если статус не `checkin_on_moderation`), POST documents (возвращает `CheckinDocumentOut`), GET hotels (`[{id: '1', name: 'Винтерфелл Арбат'}]`). У документов фикстуры `url: 'https://files.test/<filename>'`, у одного документа `url` нет (проверка «Просмотр недоступен»).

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
test('listHotels returns id and name', async () => {
	// listHotels() -> [{id: '1', name: 'Винтерфелл Арбат'}]
})
test('updateStatus returns ApiError 409 for already moderated', async () => {
	// updateStatus(acceptedId, {status: 'checkin_accepted', comment: null}) -> rejects ApiError {status: 409}
})
```

- [ ] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули `./client`, `./checkins` не найдены.

Тесты API запускать в среде node (`// @vitest-environment node` в начале файла): jsdom подменяет `File` и `FormData`, и multipart через `fetch` из Node теряет имя файла.

- [ ] **Step 5: Реализовать `client.ts` и `checkins.ts`**

`client.ts`: константа `API_PREFIX = '/api/v1/contactless_checkin'`; URL собирается `new URL(baseUrl + API_PREFIX + path)`, query через `searchParams.set` для значений `!== undefined`; заголовок `Authorization: Bearer <token>` если токен есть; тело-объект (не `FormData`) сериализуется в JSON с `Content-Type: application/json`; при `!response.ok` читается JSON, `detail` строка или `detail[0].msg`, иначе `response.statusText`, бросается `ApiError`; статус 204 возвращает `undefined as T`. `checkins.ts`: `list` подставляет `limit` по умолчанию 50 и `offset` 0; `uploadDocument` формирует `FormData` с полями `document_type` и `file`.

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
- Produces в `queries.ts`: `checkinsKeys = {all: ['checkins'], list: (f: CheckinsFilters) => [...], detail: (id: string) => [...]}`; хуки `useCheckinsQuery(filters)`, `useCheckinQuery(bookingId)`, `useUpdateStatusMutation(bookingId)` (инвалидирует `checkinsKeys.all`), `useUploadDocumentMutation(bookingId)` (инвалидирует `detail`), `useHotelsQuery()` (`staleTime: Infinity`, `retry: false`), `useHotelName(): (id: string) => string` (название из `useHotelsQuery`, иначе сам `id`).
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

`RequireAuth`: `useLogto()`; `isLoading` -> `<Spinner role="status"/>`; `!isAuthenticated` -> `useEffect(() => signIn(origin + '/callback'))`, возвращает `null`; иначе `<Outlet/>`. `CallbackPage`: `useHandleSignInCallback(() => navigate('/checkins', {replace: true}))`, при `error` показывает `ErrorMessage` с текстом ошибки и ссылкой «Войти ещё раз». `Providers`: снаружи `LogtoProvider config={logtoConfig}`, внутри `TooltipProvider` (его требует `Tooltip` из shadcn) и компонент `QueryProvider`, который создаёт `QueryClient` один раз через `useState` с `QueryCache({onError})` и `MutationCache({onError})`: если `error instanceof ApiError && error.status === 401` -> `signIn(origin + '/callback')`; `defaultOptions.queries = {retry: 1, staleTime: 30_000}`. `router`: `createBrowserRouter([{path: '/callback', element: <CallbackPage/>}, {element: <RequireAuth/>, children: [{element: <AppShell/>, children: [{index: true, element: <Navigate to="/checkins" replace/>}, {path: 'checkins', element: <CheckinsPage/>}, {path: 'checkins/:bookingId', element: <CheckinPage/>}]}]}, {path: '*', element: <EmptyState title="Страница не найдена"/>}])`. `AppShell`: имя из `fetchUserInfo()` (`name ?? username ?? email`), кнопка «Выйти» -> `signOut(window.location.origin)`. Заглушки страниц возвращают заголовок.

Уточнения по итогам реализации:
- `src/auth/session.ts`: путь до входа запоминается в `sessionStorage` (`auth:returnTo`) и после `/callback` открывается он, а не всегда `/checkins`; принимаются только пути внутри сайта.
- Защита от петли входа: 401 отправляет на повторный вход один раз (`auth:reauth`), следующий 401 до первого успешного ответа только показывает ошибку. Нужна, пока бэкенд не проверяет JWT от Logto: иначе Logto с живой сессией сразу возвращает обратно, API снова отвечает 401, и так по кругу.
- `getAccessToken` из хука Logto не бросает, а возвращает `undefined`: запрос уходит без токена, бэкенд отвечает 401, дальше та же обработка.
- Имя в шапке из `getIdTokenClaims()`, а не `fetchUserInfo()`: те же поля без запроса к Logto.
- Повторы: 4xx не повторяются, сеть и 5xx — один раз. Мутация статуса кладёт ответ в кэш карточки и инвалидирует списки; загрузка документа инвалидирует и список, потому что может сменить статус.
- 404-страница внутри `RequireAuth` и `AppShell`, со ссылкой «К списку заездов».
- `@logto/react` мокается глобально в `setup.ts` (`vi.mock` во вспомогательном модуле ненадёжен), `mockLogto()` задаёт значения. Тесты также на `CallbackPage` и `AppShell`.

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
- Consumes: `useCheckinsQuery`, `useHotelsQuery`, `useHotelName`, UI-кит.
- Produces: `STATUS_LABELS: Record<CheckinStatus, string>` ровно: `docs_waiting: 'Ждём документы'`, `checkin_on_moderation: 'На проверке'`, `checkin_accepted: 'Принят'`, `checkin_rejected: 'Отклонён'`; `STATUS_OPTIONS` для селекта с первым пунктом `{value: '', label: 'Все'}`; `StatusBadge({status})` — `Badge` с вариантом по `STATUS_VARIANTS`: `docs_waiting: 'neutral'`, `checkin_on_moderation: 'warning'`, `checkin_accepted: 'success'`, `checkin_rejected: 'danger'`.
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
	// отели из MSW: hotel_id '1' -> 'Винтерфелл Арбат'
	// ждём строку с guest_name фикстуры, в ней 'Винтерфелл Арбат', 'На проверке', дата в формате dd.MM.yyyy
})
test('unknown hotel id is shown as is', async () => { /* фикстура с hotel_id '77' -> текст '77' */ })
test('hotels endpoint failure hides hotel filter and shows ids', async () => { /* server.use(GET hotels -> 404) -> нет селекта отеля, в строке '1', таблица на месте */ })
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

`CheckinFilters`: `NativeSelect` статуса (`STATUS_OPTIONS`), `NativeSelect` отеля (пункт «Все отели» + отели из `useHotelsQuery`, по `name`; селект не рендерится, пока список не загружен или при ошибке), форма с `Input` телефона (placeholder «+79991234567, точное совпадение») и кнопкой «Найти», submit вызывает `setFilter('phone', value.trim())`. Номер брони (спека, «Список»): когда бэкенд отдаст `booking_number` и фильтр по нему, добавить второе поле «Номер брони» (`^\d+B?$` без учёта регистра, `B` приводится к заглавной, параметр URL `booking`), колонку номера и источник по суффиксу: `B` — «Ghotel», без суффикса — «Сайт» (`bookingSource(number)` в `src/lib/booking.ts` с тестом). До этого только телефон. `CheckinsTable`: `Table` из UI-кита, колонки «Гость», «Телефон», «Отель», «Заезд», «Выезд», «Статус»; `isLoading` -> 5 строк `Skeleton`; пустой список -> `EmptyState title="Заездов не найдено"`; строка `onClick -> navigate(`/checkins/${booking_id}`)`, `className="cursor-pointer hover:bg-muted"`. `CheckinsPage`: заголовок «Заезды», фильтры, таблица, `Pagination`, ошибка запроса -> `ErrorMessage` с `error.detail`.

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
- Consumes: `useCheckinQuery`, `useUpdateStatusMutation`, `StatusBadge`, `formatDateTime`, `useHotelName`, `Card`, `Textarea`, `Button`.
- Produces: `CheckinInfo({checkin: CheckinWithDocumentsOut})`; `StatusActions({checkin})` — панель «Решение по заселению» с инлайн-комментарием, рендерит `null`, если `checkin.status !== 'checkin_on_moderation'`.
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
	// перехват PATCH body: {status: 'checkin_accepted', comment: null}; после ответа бейдж 'Принят', панели нет
})
test('accept sends typed comment', async () => { /* ввод 'Ок' -> PATCH {status: 'checkin_accepted', comment: 'Ок'} */ })
test('reject requires a comment', async () => {
	// клик «Отклонить» при пустом поле -> 'Укажите причину отклонения', PATCH не отправлен
	// после ввода -> PATCH {status: 'checkin_rejected', comment: 'Фото нечитаемое'}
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

`CheckinPage`: `useParams`, `useCheckinQuery`; `isLoading` -> `Skeleton`; `ApiError 404` -> `EmptyState title="Заезд не найден"` со ссылкой «К списку»; иначе заголовок «Заезд: {guest_name}», ряд `grid gap-4 lg:grid-cols-2` (слева `Card` со `StatusBadge` и `CheckinInfo`, справа `StatusActions`), ниже на всю ширину `Card` с секцией документов. `CheckinInfo`: `dl` с «Телефон», «Почта», «Отель» (`useHotelName()`), «Номер» (`room_id ?? 'Не назначен'`), «Заезд», «Выезд», «Комментарий» (только если `status_comment`). `StatusActions`: `Card` с заголовком «Решение по заселению», `Textarea maxLength={2000}` с placeholder «Комментарий», под ним в ряд кнопки «Отклонить» (`bg-danger-soft text-danger-foreground`) и «Принять» (primary), обе `disabled` во время `isPending`; «Отклонить» при пустом `trim()` показывает под полем «Укажите причину отклонения» и не вызывает `mutate`; `comment` уходит как `trim() || null`; `mutate` с `onError`: `ApiError 409` -> сообщение «Статус уже изменён другим сотрудником» и `queryClient.invalidateQueries(checkinsKeys.detail(id))`, иначе `ErrorMessage` с `detail`.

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
- Produces: `UploadDocumentForm({bookingId})`; `DocumentsSection({checkin})` = заголовок «Документы» со счётчиком, `DocumentsList`, `UploadDocumentForm`; `DocumentsList({checkin})` в этой задаче без превью: сетка плиток `grid gap-3 sm:grid-cols-2 lg:grid-cols-4`, в плитке тип и имя файла, при пустом списке «Документов пока нет».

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
// В jsdom `File` из userEvent.upload приходит в MSW без имени (см. Task 3). Проверять `document_type` и сам факт файла, не имя;
// если понадобится имя — подменить `globalThis.File/FormData` на версии из Node в этом тесте.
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
- Consumes: `CheckinDocument` из `@/api/types` (временный тип с необязательным `url`, объявлен в Task 3), `Dialog`, `documentTypeLabel`.
- Produces: `DocumentViewer({document: CheckinDocument, open, onOpenChange})`: `content_type` с префиксом `image/` -> `<img src={url} alt={filename}>`, `application/pdf` -> `<iframe src={url} title={filename}>`; нет `url` или `img` сработал `onError` -> текст «Просмотр недоступен» и ссылка «Открыть в новой вкладке», если `url` есть.
- Produces: в `DocumentsList` плитка стала кнопкой с `aria-label="Открыть {filename}"`: для `image/*` с `url` внутри миниатюра `<img loading="lazy" className="aspect-[4/3] w-full object-cover">`, для PDF иконка `FileText`; без `url` или при `onError` миниатюры — заглушка «Просмотр недоступен», плитка без `url` `disabled`.

- [ ] **Step 1: Написать падающие тесты**

```tsx
// DocumentsList.test.tsx
test('lists documents with type labels', async () => { /* 'Паспорт, разворот с фото', имя файла */ })
test('image document shows a thumbnail', async () => { /* в плитке jpeg img src === document.url */ })
test('opening an image document renders img with its url', async () => {
	// клик по плитке jpeg -> в диалоге img src === document.url
})
test('pdf renders iframe', async () => { /* iframe title === filename, src === document.url */ })
test('document without url has disabled tile', async () => { /* плитка disabled, текст 'Просмотр недоступен' */ })
test('broken image shows unavailable message', async () => { /* fireEvent.error(img в диалоге) -> 'Просмотр недоступен' */ })
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Реализовать `DocumentViewer`, превью в `DocumentsList`**

Диалог на всю ширину `max-w-4xl`, тело `min-h-[60vh]`; `img` с `className="max-h-[75vh] mx-auto object-contain"`; `iframe` с `className="w-full h-[75vh]"`.

- [ ] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: document viewer"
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

Стадия build на `node:22-alpine`: `COPY package*.json`, `npm ci`, `COPY . .`, `ARG` и `ENV` для четырёх `VITE_*`, `npm run build`. Стадия run на `nginx:1.27-alpine`: `COPY nginx.conf /etc/nginx/conf.d/default.conf`, `COPY --from=build /app/dist /usr/share/nginx/html`. `nginx.conf`: `listen 80`, `root /usr/share/nginx/html`, `location / { try_files $uri /index.html; }`, `location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }`, `gzip on` для `text/css application/javascript application/json`. `.dockerignore`: `node_modules`, `dist`, `.env*`, `docs`.

- [ ] **Step 2: Проверить образ**

Run: `docker build --build-arg VITE_API_BASE_URL=https://contactless.wf-hotels.ru --build-arg VITE_LOGTO_ENDPOINT=https://oauth.wf-hotels.ru --build-arg VITE_LOGTO_APP_ID=app --build-arg VITE_LOGTO_API_RESOURCE=https://contactless.wf-hotels.ru/api -t contactless-check-in-front . && docker run --rm -d -p 8089:80 --name ccf contactless-check-in-front && curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8089/checkins/abc; docker rm -f ccf`
Expected: сборка успешна, curl печатает `200` (fallback на index.html).

- [ ] **Step 3: CI и README**

`.github/workflows/ci.yml`: `actions/checkout@v4`, `actions/setup-node@v4` с `node-version: 22` и `cache: npm`, шаги `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. `README.md`: назначение, запуск (`cp .env.example .env.local`, `npm i`, `npm run dev`), команды, настройка Logto (создать SPA-приложение, redirect URI `http://localhost:3001/callback` и прод, post sign-out URI, API resource с индикатором `https://contactless.wf-hotels.ru/api`), раздел «Зависимости от бэкенда» со ссылкой на спеку.

- [ ] **Step 4: Проверить**

Run: `npm run lint && npm run typecheck && npm test && npm run build`
Expected: всё PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: docker image, nginx config, ci workflow and readme"
```
