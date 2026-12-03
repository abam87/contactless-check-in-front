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
- Тесты лежат в подпапке `__tests__/` рядом с кодом, который проверяют (`src/features/checkin/__tests__/CheckinPage.test.tsx`), и импортируют его через `../`. В папке с кодом тестов нет. Так с 2026-12-02; пути к тестам в выполненных задачах 1–6 ниже записаны по-старому, без `__tests__/`.
- UI-компоненты берутся из `src/components/ui` (shadcn/ui). Цвета только через токены темы из `globals.css`, без захардкоженных hex и ярких классов Tailwind (`bg-red-500` и т. п.) в фичах.
- С сайта `wf_frontend_next` компоненты и шрифты не переносить. Брендовые цвета брать можно (решение пользователя от 2026-12-02, спека, «Визуальный стиль»).
- Коммиты conventional commits, в конце сообщения строка `Co-Authored-By` текущей модели.
- Коммитить только по просьбе пользователя. Шаги «Commit» ниже выполнять, когда пользователь попросит; до этого изменения остаются в рабочей копии.
- Журнал задач `docs/task-log.md`: в сообщении коммита задачи строка `Task: N`; после коммита дописать в журнал строку (дата, задача, хеш, что сделано, какие проверки прошли, известные проблемы) и закоммитить `docs: log task N`. Найденную позже ошибку записывать к задаче, где она появилась, со ссылкой на коммит-исправление.

## Review Focus

- Истёкший или отозванный токен: API отвечает 401, пользователь должен уйти на вход в Logto, а не увидеть пустой экран. Тест в Task 4.
- Два сотрудника модерируют один заезд: второй получает 409 и видит «Статус уже изменён другим сотрудником», карточка перечитывается. Тест в Task 6.
- Файл больше 10 МБ или не PDF/JPEG/PNG: понятное сообщение и до отправки, и при 413/415 от сервера. Тест в Task 7.
- `room_id: null`, `hotel_id`, которого нет в `/hotels`, и недоступная ручка `/hotels`: показываем «Не назначен» и сырой id, фильтра по отелю нет, список работает. Тесты в Task 5 и Task 6.
- У документа ещё нет `url` (бэкенд не обновлён) или картинка по ссылке не загрузилась: «Просмотр недоступен», остальная карточка работает. Тест в Task 8.
- Решение необратимо (бэкенд меняет статус только из «На проверке»): ни «Принять», ни «Отклонить» не отправляют запрос без подтверждения, в том числе из просмотра документа. Тесты в Task 6 и Task 8.
- Ссылка на файл живёт 15 минут: карточка перечитывается каждые 10 минут, поворот и масштаб в просмотре при этом не сбрасываются. Тест в Task 8.
- Один образ на стейдж и прод: настройки приходят из `config.js` при старте контейнера, `index.html` и `config.js` не кэшируются. Проверка в Task 9.

## Порядок выполнения

Номера задач не меняются (на них ссылаются коммиты `Task: N` и журнал), меняется очередь. Задачи 1–5 сделаны.
Дальше: **Task 5.1 (CI) -> Task 6 -> Task 7 -> Task 9 -> Task 8**.

- CI вынесен из Task 9 вперёд: до него проверки запускались только локально.
- Task 8 (просмотр документа) идёт последней: бэкенд отдаёт у документа `s3_key` без `url` (спека,
  «Зависимости от бэкенда», пункт 2), и вживую просмотр не проверить. Если `url` появится на стейдже раньше,
  Task 8 возвращается на своё место перед Task 9. Писать её на одних моках, не дожидаясь `url`, — только по
  решению пользователя.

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

- [x] **Step 1: Установить зависимости**

```bash
npm i react-router-dom@^7 @tanstack/react-query@^5 @logto/react@^4 radix-ui@^1 class-variance-authority clsx tailwind-merge@^3 lucide-react date-fns@^4 @fontsource-variable/inter@^5
npm i -D tailwindcss@^4 @tailwindcss/vite@^4 vitest@^5 jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom msw@^2 openapi-typescript@^7 @types/node@^22
```

- [x] **Step 2: Настроить `vite.config.ts`, tsconfig и скрипты**

`vite.config.ts`: плагины `react()`, `tailwindcss()`; `server: {port: 3001, strictPort: true}` (этот origin уже разрешён в CORS бэкенда); `resolve.alias['@'] = path.resolve(__dirname, 'src')`; блок `test: {environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'], env: {VITE_API_BASE_URL: 'https://api.test', ...}}` (без `env` модуль `env.ts` падает при импорте в тестах) (импортировать `defineConfig` из `vitest/config`). В `tsconfig.app.json` добавить `"baseUrl": "."`, `"paths": {"@/*": ["src/*"]}`, `"types": ["vitest/globals", "@testing-library/jest-dom"]`. Скрипты: `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc -p tsconfig.app.json --noEmit"`, `"api:types": "openapi-typescript https://contactless.wf-hotels.ru/api/v1/openapi.json -o src/api/schema.d.ts"`.

`src/test/setup.ts`: `import '@testing-library/jest-dom/vitest'` и `afterEach(cleanup)`. MSW-сервер добавится в Task 3.

- [x] **Step 3: Написать падающие тесты env**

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

- [x] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модуль `./env` не найден.

- [x] **Step 5: Реализовать `src/config/env.ts`**

`env.ts` без библиотек: каждая переменная непустая строка, три URL проверяются через `new URL`; `parseEnv` собирает все ошибки и бросает один `Error` с их списком; `export const env = parseEnv(import.meta.env)`.

- [x] **Step 6: `.env.example` и чистка шаблона**

`.env.example` с четырьмя переменными и комментариями, `VITE_API_BASE_URL=https://contactless.wf-hotels.ru`, `VITE_LOGTO_ENDPOINT=https://oauth.wf-hotels.ru`. Удалить `App.css`, `index.css`, svg из шаблона; в `index.html` поставить `lang="ru"`, `<title>Бесконтактное заселение</title>` и убрать ссылку на `vite.svg`; `src/App.tsx` временно возвращает `<main>Contactless check-in</main>`; в `src/main.tsx` убрать импорт `index.css`.

- [x] **Step 7: Проверить тесты, типы, сборку**

Run: `npm test && npm run typecheck && npm run build`
Expected: тесты PASS, typecheck без ошибок, в `dist/` есть `index.html`.

- [x] **Step 8: Commit**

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

- [x] **Step 1: Сгенерировать компоненты**

Сначала создать `src/styles/globals.css` с одной строкой `@import "tailwindcss";` и импортировать его в `main.tsx`: без этого `shadcn init` не найдёт Tailwind.

У текущего shadcn CLI у `init` нет `--base-color`, он работает пресетами. Поэтому `components.json` пишется руками (style `new-york`, `baseColor: stone`, `iconLibrary: lucide`), `src/lib/utils.ts` с `cn` тоже, затем:

```bash
npx shadcn@latest add button badge card dialog input label native-select skeleton spinner table textarea tooltip --yes
```

После `add` проверить импорты: CLI может подставить `import {cn} from "cn"` и поставить посторонний npm-пакет `cn`. Пакет удалить, импорт заменить на `@/lib/utils`.

`components.json`: style `new-york`, `tsx: true`, `cssVariables: true`, `css: src/styles/globals.css`, алиасы `@/components`, `@/lib/utils`. Сгенерированный код компонентов не править, кроме `badge.tsx` (Step 4).

- [x] **Step 2: Написать падающие тесты**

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

- [x] **Step 3: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, `./link` не найден, у `Badge` нет варианта `warning`.

- [x] **Step 4: Тема, `link.tsx`, варианты `Badge`**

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

- [x] **Step 5: Проверить**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS, в `dist/assets` есть css со строками `--color-warning-soft` и `Inter Variable`.

- [x] **Step 6: Commit**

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

- [x] **Step 1: Сгенерировать схему**

Run: `npm run api:types`
Expected: появился `src/api/schema.d.ts` с `CheckinStatus`, четырьмя путями `/api/v1/contactless_checkin/checkins...` и `healthcheck`. Если сеть недоступна, скопировать `openapi.json` локально и сгенерировать из файла, результат тот же.

- [x] **Step 2: Поднять MSW в тестах**

`src/test/msw/server.ts`: `setupServer(...handlers)`. В `setup.ts`: `beforeAll(() => server.listen({onUnhandledRequest: 'error'}))`, `afterEach(() => server.resetHandlers())`, `afterAll(() => server.close())`. Базовый URL в тестах `https://api.test`. Фикстуры: `booking_id` валидные uuid, `hotel_id: '1'`, у одного заезда `room_id: null`, у `checkin_rejected` заполнен `status_comment`, у `checkin_on_moderation` два документа (`image/jpeg` и `application/pdf`). Хендлеры: GET list (фильтрует фикстуры по query), GET detail (404 для неизвестного id), PATCH status (409, если статус не `checkin_on_moderation`), POST documents (возвращает `CheckinDocumentOut`), GET hotels (`[{id: '1', name: 'Винтерфелл Арбат'}]`). У документов фикстуры `url: 'https://files.test/<filename>'`, у одного документа `url` нет (проверка «Просмотр недоступен»).

- [x] **Step 3: Написать падающие тесты клиента**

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

- [x] **Step 4: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули `./client`, `./checkins` не найдены.

Тесты API запускать в среде node (`// @vitest-environment node` в начале файла): jsdom подменяет `File` и `FormData`, и multipart через `fetch` из Node теряет имя файла.

- [x] **Step 5: Реализовать `client.ts` и `checkins.ts`**

`client.ts`: константа `API_PREFIX = '/api/v1/contactless_checkin'`; URL собирается `new URL(baseUrl + API_PREFIX + path)`, query через `searchParams.set` для значений `!== undefined`; заголовок `Authorization: Bearer <token>` если токен есть; тело-объект (не `FormData`) сериализуется в JSON с `Content-Type: application/json`; при `!response.ok` читается JSON, `detail` строка или `detail[0].msg`, иначе `response.statusText`, бросается `ApiError`; статус 204 возвращает `undefined as T`. `checkins.ts`: `list` подставляет `limit` по умолчанию 50 и `offset` 0; `uploadDocument` формирует `FormData` с полями `document_type` и `file`.

- [x] **Step 6: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 7: Commit**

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

- [x] **Step 1: Написать падающие тесты**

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

- [x] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL, модули не найдены.

- [x] **Step 3: Реализовать auth, providers, router**

`RequireAuth`: `useLogto()`; `isLoading` -> `<Spinner role="status"/>`; `!isAuthenticated` -> `useEffect(() => signIn(origin + '/callback'))`, возвращает `null`; иначе `<Outlet/>`. `CallbackPage`: `useHandleSignInCallback(() => navigate('/checkins', {replace: true}))`, при `error` показывает `ErrorMessage` с текстом ошибки и ссылкой «Войти ещё раз». `Providers`: снаружи `LogtoProvider config={logtoConfig}`, внутри `TooltipProvider` (его требует `Tooltip` из shadcn) и компонент `QueryProvider`, который создаёт `QueryClient` один раз через `useState` с `QueryCache({onError})` и `MutationCache({onError})`: если `error instanceof ApiError && error.status === 401` -> `signIn(origin + '/callback')`; `defaultOptions.queries = {retry: 1, staleTime: 30_000}`. `router`: `createBrowserRouter([{path: '/callback', element: <CallbackPage/>}, {element: <RequireAuth/>, children: [{element: <AppShell/>, children: [{index: true, element: <Navigate to="/checkins" replace/>}, {path: 'checkins', element: <CheckinsPage/>}, {path: 'checkins/:bookingId', element: <CheckinPage/>}]}]}, {path: '*', element: <EmptyState title="Страница не найдена"/>}])`. `AppShell`: имя из `fetchUserInfo()` (`name ?? username ?? email`), кнопка «Выйти» -> `signOut(window.location.origin)`. Заглушки страниц возвращают заголовок.

Уточнения по итогам реализации:
- `src/auth/session.ts`: путь до входа запоминается в `sessionStorage` (`auth:returnTo`) и после `/callback` открывается он, а не всегда `/checkins`; принимаются только пути внутри сайта.
- Защита от петли входа: 401 отправляет на повторный вход один раз (`auth:reauth`), следующий 401 до первого успешного ответа только показывает ошибку. Нужна, пока бэкенд не проверяет JWT от Logto: иначе Logto с живой сессией сразу возвращает обратно, API снова отвечает 401, и так по кругу.
- `getAccessToken` из хука Logto не бросает, а возвращает `undefined`: запрос уходит без токена, бэкенд отвечает 401, дальше та же обработка.
- Имя в шапке из `getIdTokenClaims()`, а не `fetchUserInfo()`: те же поля без запроса к Logto.
- Повторы: 4xx не повторяются, сеть и 5xx — один раз. Мутация статуса кладёт ответ в кэш карточки и инвалидирует списки; загрузка документа инвалидирует и список, потому что может сменить статус.
- 404-страница внутри `RequireAuth` и `AppShell`, со ссылкой «К списку заездов».
- `@logto/react` мокается глобально в `setup.ts` (`vi.mock` во вспомогательном модуле ненадёжен), `mockLogto()` задаёт значения. Тесты также на `CallbackPage` и `AppShell`.

- [x] **Step 4: Проверить**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: logto auth, query provider, router and app shell"
```

---

### Task 5: Список заездов

**Files:**
- Create: `src/features/checkins/statuses.ts`, `src/features/checkins/StatusBadge.tsx`, `src/features/checkins/useCheckinsFilters.ts`, `src/features/checkins/CheckinFilters.tsx`, `src/features/checkins/CheckinsTable.tsx`, `src/components/common/Pagination.tsx`, `src/lib/format.ts`
- Modify: `src/features/checkins/CheckinsPage.tsx`, `src/api/queries.ts` (автообновление списка)
- Test: `src/features/checkins/statuses.test.ts`, `src/features/checkins/useCheckinsFilters.test.tsx`, `src/features/checkins/CheckinsPage.test.tsx`

**Interfaces:**
- Consumes: `useCheckinsQuery`, `useHotelsQuery`, `useHotelName`, UI-кит.
- Produces: `STATUS_LABELS: Record<CheckinStatus, string>` ровно: `docs_waiting: 'Ждём документы'`, `checkin_on_moderation: 'На проверке'`, `checkin_accepted: 'Принят'`, `checkin_rejected: 'Отклонён'`; `STATUS_OPTIONS` для селекта с первым пунктом `{value: '', label: 'Все'}`; `StatusBadge({status})` — `Badge` с вариантом по `STATUS_VARIANTS`: `docs_waiting: 'neutral'`, `checkin_on_moderation: 'warning'`, `checkin_accepted: 'success'`, `checkin_rejected: 'danger'`.
- Produces: `PAGE_SIZE = 50`; `useCheckinsFilters(): {filters: CheckinsFilters; page: number; setFilter(name: 'status' | 'hotel' | 'phone', value: string): void; setPage(page: number): void}`, состояние в `useSearchParams`, смена фильтра сбрасывает `page` на 1, статус по умолчанию `checkin_on_moderation`, если параметра `status` нет в URL (пустая строка `status=` означает «Все»).
- Produces: `formatDateTime(iso: string): string` в формате `dd.MM.yyyy HH:mm` (date-fns, локаль `ru`); `Pagination({total, page, pageSize, onChange})` с текстом `«{from}–{to} из {total}»`.
- Produces: `LIST_REFRESH_MS = 60_000` в `src/api/queries.ts`; `useCheckinsQuery` получает `refetchInterval: LIST_REFRESH_MS` (TanStack Query сам не опрашивает скрытую вкладку, `refetchOnWindowFocus` остаётся по умолчанию).

- [x] **Step 1: Написать падающие тесты**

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
test('list refreshes itself every minute without skeleton', async () => {
	// vi.useFakeTimers({shouldAdvanceTime: true}); первый ответ — один заезд, второй — два (server.use с счётчиком вызовов)
	// await vi.advanceTimersByTimeAsync(LIST_REFRESH_MS) -> появилась вторая строка; первая всё это время в документе, Skeleton не показывался
})
```

- [x] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [x] **Step 3: Реализовать**

`CheckinFilters`: `NativeSelect` статуса (`STATUS_OPTIONS`), `NativeSelect` отеля (пункт «Все отели» + отели из `useHotelsQuery`, по `name`; селект не рендерится, пока список не загружен или при ошибке), форма с `Input` телефона (placeholder «+79991234567, точное совпадение») и кнопкой «Найти», submit вызывает `setFilter('phone', value.trim())`. Номер брони (спека, «Список»): когда бэкенд отдаст `booking_number` и фильтр по нему, добавить второе поле «Номер брони» (`^\d+B?$` без учёта регистра, `B` приводится к заглавной, параметр URL `booking`), колонку номера и источник по суффиксу: `B` — «Ghotel», без суффикса — «Сайт» (`bookingSource(number)` в `src/lib/booking.ts` с тестом). До этого только телефон. `CheckinsTable`: `Table` из UI-кита, колонки «Гость», «Телефон», «Отель», «Заезд», «Выезд», «Статус»; `isLoading` -> 5 строк `Skeleton`; пустой список -> `EmptyState title="Заездов не найдено"`; строка `onClick -> navigate(`/checkins/${booking_id}`)`, `className="cursor-pointer hover:bg-muted"`. `CheckinsPage`: заголовок «Заезды», фильтры, таблица, `Pagination`, ошибка запроса -> `ErrorMessage` с `error.detail`. Автообновление: скелетон только при `isLoading` (первая загрузка и смена фильтра без данных), при фоновом `isFetching` таблица остаётся на месте; ошибка фонового обновления при уже показанных данных не заменяет таблицу, а выводится строкой над ней.

Уточнения по итогам реализации:
- Моки из Task 3 доработаны под эту и следующие задачи: `handlers.ts` хранит заезды в памяти (смена статуса и загрузка документа видны следующим запросам, `resetMockDb()` в `setup.ts` после каждого теста), список отсортирован как на бэкенде (заезд от поздних к ранним), добавлены второй заезд на проверке `onModerationLater` и третий документ (PNG со ссылкой) у `onModeration`. Без состояния тесты Task 6 видели бы прежний статус после перечитывания карточки.
- `formatDateTime` без локали `ru` (в шаблоне только цифры), на битой дате возвращает «—», а не бросает. Тесты идут с `TZ=UTC` (`test.env` в `vite.config.ts`).
- Имя гостя в строке — ссылка на карточку (доступ с клавиатуры и «открыть в новой вкладке»); клик по строке не срабатывает при выделении текста.
- Статус из адреса, которого нет в перечислении, считается статусом по умолчанию. Пункты селекта в рабочем порядке: «Все», «На проверке», «Ждём документы», «Принят», «Отклонён».
- Отель из адреса, которого нет в справочнике, добавляется в селект отдельным пунктом с сырым id, чтобы включённый фильтр был виден.
- Без справочника отелей фильтр по отелю не скрывается, как было в плане, а становится полем «ID отеля»: API умеет три фильтра (`status`, `hotel_id`, `guest_phone`), и на стейдже без `/hotels` один из них был недоступен. Поле стоит в одной форме с телефоном, оба применяются одной кнопкой «Найти» (`setFilters(patch)` в `useCheckinsFilters`). Пока справочник грузится, нет ни селекта, ни поля. **Отменено 2026-12-02:** ручка `/hotels` появилась, поле «ID отеля» убрано; без справочника фильтра по отелю нет, а отель из адреса показывается в селекте своим id. `useHotelsQuery` больше не отключает повтор запроса. Тогда же отель и телефон сведены в одну форму: поиск запускает только «Найти» (или Enter в поле), выбор отеля сам ничего не ищет; `CheckinFilters` вызывает `onChange({hotel, phone})` один раз на отправку. В `CheckinsTable` убран обработчик клика по строке (`openCheckin` с проверками ссылки и выделения): «Открыть →» стала обычной ссылкой с `aria-label="Открыть: {гость}"`, строка сама не кликается.
- Поле телефона — `type="search"`, применяется по «Найти» или Enter, пустое значение снимает фильтр; значение перечитывается из адреса при «назад / вперёд».
- При смене фильтра прежние строки остаются приглушёнными до ответа (`isPlaceholderData`), скелетон только при первой загрузке.

Редизайн после показа (спека, «Визуальный стиль»; макеты https://claude.ai/artifact/FQ2zUaCCkEHwhRZ8dZ3TLo, вариант «B мягче, синий»):
- Тема в `globals.css` заменена: холодные нейтрали, синий акцент `--primary`, токены шапки `--header*`, `--accent-border`; базовый размер 16 px. В UI-ките подняты размеры: `Button` (44 px по умолчанию, `sm` 36 px), `Input`, `NativeSelect` (44 px, белый фон), `Table` (текст 16 px, ячейки `px-4 py-3.5`, заголовки 14 px приглушённые). Дальнейшие задачи используют эти размеры как есть.
- `AppShell`: шапка `bg-header`, высота 60 px, белые название и «Выйти».
- Статус выбирается не селектом, а вкладками `StatusTabs({value, counts, onChange})` (`role="group"`, кнопки с `aria-pressed`, порядок: «Все», «На проверке», «Ждём документы», «Принят», «Отклонён»; вкладка с нулём приглушена, если не открыта). Счётчики из `useStatusCounts(filters, open, openTotal)` в `src/api/queries.ts`: `useQueries` по первой странице каждого из четырёх статусов с тем же ключом, что у таблицы (сначала это были запросы с `limit: 1`, но так вкладка всё равно ждала сеть при открытии); для открытой вкладки запрос не делается, число берётся из `total` таблицы; «Все» — сумма. `refetchInterval` у списка и счётчиков возвращает `false` после 401. `CheckinFilters` теперь только отель и телефон, «Найти» — главная кнопка.
- `CheckinsTable`: колонки «Гость» (имя ссылкой и телефон второй строкой), «Отель», «Заезд» (дата, время и `relativeDay` второй строкой), «Выезд», «Статус», «Открыть →» (`aria-hidden`, с клавиатуры открывает ссылка в имени). `StatusBadge` с точкой, `text-sm`.
- `src/lib/format.ts`: добавлены `formatDate`, `formatTime`, `relativeDay(iso, now?)` («сегодня», «завтра», «вчера», «через 3 дня», «2 дня назад»; по календарному дню).
- В тестах запрос открытой вкладки отличается от запросов остальных статусов параметром `status` (`isOpenTab`).
- `createApiClient` отдаёт любой 401 с текстом `SESSION_EXPIRED` («Сессия истекла, войдите снова»), а не с английским `detail` бэкенда. Кнопки `Pagination` обычного размера (44 px).

Рефакторинг после редизайна (интерфейсы, на которые опираются следующие задачи):
- «Все» везде обозначается вкладкой `'all'`: `StatusTab = CheckinStatus | 'all'`, порядок статусов `CHECKIN_STATUSES` и вкладки `STATUS_TABS` в `statuses.ts` (вместо `STATUS_OPTIONS` с `''`). В адресе «Все» по-прежнему пустой `status=`, в API — запрос без `status`.
- `useCheckinsFilters(): {filters, tab, page, setTab(tab), setSearch({hotel?, phone}), setPage}` (с 2026-12-02; до этого `setFilters` с произвольным набором фильтров; `hotel: undefined` — фильтр по отелю не трогать; мемоизация из хука убрана, `DEFAULT_TAB` и `FilterName` наружу не экспортируются; `CheckinFilters` принимает `onSearch`); `setFilter` убран, статус меняется только через `setTab`.
- Запрос страницы списка — `checkinsListOptions(api, filters)` в `src/api/queries.ts`, общий для таблицы и счётчиков (один ключ кэша, одна остановка опроса после 401). `useStatusCounts` и `StatusCounts` переехали в `src/features/checkins/useStatusCounts.ts`.
- Размер страницы один: `PAGE_SIZE` в `src/api/checkins.ts` (он же `limit` по умолчанию), `DEFAULT_LIMIT` убран.

- [x] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: check-ins list with filters, pagination and status badges"
```

---

### Task 5.1: CI

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: скрипты `format:check`, `lint`, `typecheck`, `test`, `build` из `package.json`.
- Produces: проверка на каждый push и PR. Секретов и переменных окружения workflow не требует: `env.ts` проверяет настройки при запуске приложения, а не при сборке, тесты берут значения из `test.env` в `vite.config.ts`.

- [x] **Step 1: Написать workflow**

`.github/workflows/ci.yml`: `on: [push, pull_request]`; `actions/checkout@v4`, `actions/setup-node@v4` с `node-version-file: .nvmrc` и `cache: npm`; шаги `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Уточнения по итогам реализации: добавлены `concurrency` (новый пуш в ветку отменяет ещё идущую проверку прошлого) и `timeout-minutes: 10`.

- [x] **Step 2: Проверить**

Run: `npm ci && npm run format:check && npm run lint && npm run typecheck && npm test && npm run build` в чистой копии репозитория (`git worktree` или свежий клон), чтобы поймать зависимость от локальных файлов вроде `.env.local`.
Expected: всё PASS. После пуша пользователем — зелёный запуск в GitHub Actions; его результат дописать в журнал.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "ci: run format, lint, types, tests and build on every push"
```

---

### Task 6: Карточка заезда и смена статуса

> **Изменение 2026-11-26.** Блок «Дальше» с кнопкой «Следующий на проверке» из задачи убран по решению пользователя и перенесён в спеку, «Следующие шаги вне этой версии». Он был реализован (`NextInQueue`, `useNextOnModeration`, ближайший заезд из кэша списка) и удалён до коммита; `onDecided` у `StatusActions` убран вместе с ним. После решения паспортистка возвращается в список ссылкой «← К списку».

**Files:**
- Create: `src/features/checkin/CheckinInfo.tsx`, `src/features/checkin/StatusActions.tsx`, `src/features/checkin/ConfirmDecisionDialog.tsx`, `src/features/checkin/rejectReasons.ts`
- Modify: `src/features/checkin/CheckinPage.tsx`
- Test: `src/features/checkin/CheckinPage.test.tsx`, `src/features/checkin/StatusActions.test.tsx`, `src/features/checkin/rejectReasons.test.ts`

**Interfaces:**
- Consumes: `useCheckinQuery`, `useUpdateStatusMutation`, `StatusBadge`, `formatDateTime`, `useHotelName`, `Card`, `Dialog`, `Textarea`, `Button`.
- Produces: `CheckinInfo({checkin: CheckinWithDocuments})` (тип из `@/api/types`); `StatusActions({checkin, ref})` — панель «Решение по заселению» с инлайн-комментарием, рендерит `null`, если `checkin.status !== 'checkin_on_moderation'`. Через `ref` (React 19, обычный проп) отдаёт `StatusActionsHandle = {accept(): void; reject(): void}` для кнопок из просмотра документа (Task 8): `accept()` открывает подтверждение принятия; `reject()` прокручивает к панели, ставит фокус в поле причины и, если оно заполнено, открывает подтверждение отклонения.
- Produces: `REJECT_REASONS: readonly string[]` в `rejectReasons.ts`, ровно как в спеке: «Фото размытое или нечитаемое», «Документ виден не полностью», «Нет разворота с фото», «Нет страницы с регистрацией», «Данные в документе не совпадают с бронью», «Срок действия документа истёк»; `appendReason(comment: string, reason: string): string` — в пустой комментарий как есть, в непустой с новой строки, повторно ту же причину не добавляет.
- Produces: `ConfirmDecisionDialog({open, onOpenChange, decision: 'checkin_accepted' | 'checkin_rejected', checkin, comment, isPending, onConfirm})` на `Dialog` из UI-кита: заголовок «Принять заселение?» или «Отклонить заселение?», гость, при отклонении текст причины, строка «Изменить решение потом нельзя», кнопки «Отмена» и «Подтвердить».
- Produces: место под документы: `CheckinPage` рендерит `<DocumentsSection checkin={checkin}/>` из `src/features/documents/DocumentsSection.tsx` (появится в Task 7), до этого временная заглушка внутри `CheckinPage`.

- [x] **Step 1: Написать падающие тесты**

```tsx
// CheckinPage.test.tsx
test('shows guest info, room fallback and status comment', async () => {
	// фикстура с room_id null -> 'Не назначен'; rejected фикстура -> виден status_comment
})
test('shows not found for unknown id', async () => { /* route '/checkins/<random uuid>' -> 'Заезд не найден' */ })
```

```tsx
// StatusActions.test.tsx
// Во всех тестах решение уходит только после «Подтвердить» в диалоге.
test('accept asks for confirmation and sends nothing until confirmed', async () => {
	// клик «Принять» -> диалог 'Принять заселение?' с именем гостя и 'Изменить решение потом нельзя'; PATCH не отправлен
	// «Отмена» -> диалог закрыт, PATCH не отправлен, панель на месте
})
test('accept sends accepted status with null comment and refreshes', async () => {
	// «Принять» -> «Подтвердить»; перехват PATCH body: {status: 'checkin_accepted', comment: null}; после ответа бейдж 'Принят', панели нет
})
test('accept sends typed comment', async () => { /* ввод 'Ок' -> «Принять» -> «Подтвердить» -> PATCH {status: 'checkin_accepted', comment: 'Ок'} */ })
test('reject requires a comment before the dialog', async () => {
	// клик «Отклонить» при пустом поле -> 'Укажите причину отклонения', диалога нет, PATCH не отправлен
	// после ввода -> диалог 'Отклонить заселение?' показывает текст причины -> «Подтвердить» -> PATCH {status: 'checkin_rejected', comment: 'Фото нечитаемое'}
})
test('reason chip fills the comment and appends to typed text', async () => {
	// клик 'Нет страницы с регистрацией' -> поле === этот текст; повторный клик не дублирует
	// ввод 'Проверьте' + клик 'Документ виден не полностью' -> 'Проверьте\nДокумент виден не полностью'
})
test('409 shows conflict message and refetches', async () => {
	// server.use(PATCH -> 409); «Принять» -> «Подтвердить» -> диалог закрыт, текст 'Статус уже изменён другим сотрудником'; GET detail вызван повторно
})
test('hidden when status is not on moderation', () => { /* accepted -> queryByRole('button', {name: 'Принять'}) null */ })
test('ref handle: accept opens confirmation, reject focuses the comment', async () => {
	// ref.current.accept() -> диалог 'Принять заселение?'; ref.current.reject() при пустом поле -> фокус в textarea, диалога нет
})
```

- [x] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [x] **Step 3: Реализовать**

`CheckinPage`: `useParams`, `useCheckinQuery`; `isLoading` -> `Skeleton`; `ApiError 404` -> `EmptyState title="Заезд не найден"` со ссылкой «К списку»; иначе заголовок «Заезд: {guest_name}», ряд `grid gap-4 lg:grid-cols-2` (слева `Card` со `StatusBadge` и `CheckinInfo`, справа `StatusActions`), ниже на всю ширину `Card` с секцией документов. `CheckinInfo`: `dl` с «Телефон», «Почта», «Отель» (`useHotelName()`), «Номер» (`room_id ?? 'Не назначен'`), «Заезд», «Выезд», «Комментарий» (только если `status_comment`). `StatusActions`: `Card` с заголовком «Решение по заселению», `Textarea maxLength={2000}` с placeholder «Комментарий», под ним в ряд кнопки «Отклонить» (`bg-danger-soft text-danger-foreground`) и «Принять» (primary), обе `disabled` во время `isPending`; «Отклонить» при пустом `trim()` показывает под полем «Укажите причину отклонения» и не вызывает `mutate`; `comment` уходит как `trim() || null`; `mutate` с `onError`: `ApiError 409` -> сообщение «Статус уже изменён другим сотрудником» и `queryClient.invalidateQueries(checkinsKeys.detail(id))`, иначе `ErrorMessage` с `detail`.

Подтверждение: кнопки панели не вызывают `mutate` напрямую, а кладут решение в состояние `pending: 'checkin_accepted' | 'checkin_rejected' | null` и открывают `ConfirmDecisionDialog`; проверка пустой причины при отклонении выполняется до открытия. `mutate` вызывается из `onConfirm`; пока `isPending`, кнопки диалога `disabled` и диалог не закрывается; после успеха и после ошибки диалог закрывается, ошибка показывается в панели. Над `Textarea` ряд кнопок-подсказок из `REJECT_REASONS` (`Button variant="outline" size="sm"`, `type="button"`), клик -> `setComment(appendReason(comment, reason))` и снимает ошибку «Укажите причину отклонения».

Страница рендерится с `key={bookingId}`, чтобы при переходе на другой заезд комментарий сбросился. `ref` на `StatusActions` создаётся здесь же и в Task 8 передаётся в `DocumentsSection`.

Уточнения по итогам реализации:
- После 409 карточка перечитывается, статус становится чужим и панель исчезает. Сообщение «Статус уже изменён другим сотрудником» при этом остаётся на экране: `StatusActions` в чужом статусе рендерит `null` только без конфликта, иначе `ErrorMessage`. Иначе сообщение мелькнуло бы и пропало.
- «Заезд не найден» показывается и на 404, и на 422 (в адресе не UUID). Остальные ошибки загрузки — `ErrorMessage` с текстом бэкенда и ссылкой «К списку».
- Над заголовком ссылка «← К списку»: после решения к очереди возвращаются по ней.
- Заглушка документов до Task 7 — `DocumentsPlaceholder` внутри `CheckinPage`: `Card role="region"` с заголовком «Документы», счётчиком и именами файлов или «Документов пока нет».
- `ConfirmDecisionDialog` показывает комментарий при обоих решениях, если он не пустой: при отклонении с подписью «Причина», при принятии — «Комментарий». Комментарий уходит с любым решением, и причина, выбранная до того, как паспортистка передумала отклонять, иначе ушла бы с принятием незаметно.
- `ConfirmDecisionDialog` без крестика (`showCloseButton={false}`): у кнопки из UI-кита английская подпись, а «Отмена» уже есть.
- Тесты сверх плана: `rejectReasons.test.ts`; в `StatusActions.test.tsx` — ошибка не 409 оставляет панель, комментарий в подтверждении принятия; в `CheckinPage.test.tsx` — 422, ошибка загрузки, карточка после решения, заглушка документов.

- [x] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

Вживую на стейдже карточку смотреть можно, а «Принять» и «Отклонить» нажимать только после ответа бэкенда: `PATCH /checkins/{id}/status` необратим и публикует в RabbitMQ событие `checkin.status.*`. Сначала выяснить, кто слушает его на стейдже (не уйдёт ли гостю письмо или SMS), и согласовать с пользователем, на каком тестовом заезде проверять.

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
- Test: `src/features/documents/__tests__/documentTypes.test.ts`, `src/features/documents/__tests__/UploadDocumentForm.test.tsx`

**Interfaces:**
- Consumes: `useUploadDocumentMutation`.
- Produces: `DOCUMENT_TYPES = [{value: 'passport_main', label: 'Паспорт, разворот с фото'}, {value: 'passport_registration', label: 'Паспорт, регистрация'}, {value: 'other', label: 'Другой документ'}] as const`; `documentTypeLabel(value: string): string` (неизвестный тип возвращает сам `value`); `ACCEPTED_MIME = ['application/pdf', 'image/jpeg', 'image/png']`; `MAX_FILE_SIZE = 10 * 1024 * 1024`; `validateFile(file: File): string | null` с текстами «Файл больше 10 МБ» и «Поддерживаются PDF, JPG и PNG».
- Produces: `UploadDocumentForm({bookingId})`; `DocumentsSection({checkin})` = заголовок «Документы» со счётчиком, `DocumentsList`, `UploadDocumentForm`; `DocumentsList({checkin})` в этой задаче без превью: сетка плиток `grid gap-3 sm:grid-cols-2 lg:grid-cols-4`, в плитке тип и имя файла, при пустом списке «Документов пока нет».

- [x] **Step 1: Написать падающие тесты**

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

- [x] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [x] **Step 3: Реализовать**

`UploadDocumentForm`: `NativeSelect` типа (по умолчанию `passport_main`), `Input type="file" accept={ACCEPTED_MIME.join(',')}`, кнопка «Загрузить» `disabled` без файла или во время `isPending`; перед `mutate` вызвать `validateFile`; `onError`: 413 -> «Файл больше 10 МБ», 415 -> «Поддерживаются PDF, JPG и PNG», иначе `detail`; `onSuccess` сбрасывает форму. Подключить `DocumentsSection` в `CheckinPage`.

- [x] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: upload check-in documents with client and server validation"
```

**Уточнения по итогам реализации (2026-12-02):**
- Тесты формы лежат в `__tests__/DocumentsSection.test.tsx`, а не в `UploadDocumentForm.test.tsx`: раздел проверяется целиком на запросе карточки, чтобы было видно, что после загрузки она перечиталась (новая плитка, статус «Ждём документы» -> «На проверке»).
- `DocumentsList({documents})` вместо `({checkin})`: списку нужен только массив документов.
- Файл проверяется сразу при выборе, а не при отправке: ошибка видна до нажатия «Загрузить», кнопка с негодным файлом выключена. Выбор другого файла убирает и ошибку прошлой отправки.
- Форма после успеха сбрасывается сменой `key` (поля пересоздаются), а не `form.reset()`: так сброс одинаково работает в браузере и в тестах.
- Тексты ошибок вынесены в `FILE_TOO_LARGE` и `FILE_UNSUPPORTED`; под формой подсказка «PDF, JPG или PNG, до 10 МБ.».
- По просьбе пользователя можно выбрать несколько файлов (`multiple`, подпись поля «Файлы»). Ручка бэкенда принимает один файл за запрос, поэтому файлы уходят по очереди, все с выбранным типом; на кнопке «Загружаю 2 из 3…». Негодный файл среди выбранных блокирует отправку и назван в ошибке («имя: причина»). Отказ сервера по одному файлу не останавливает остальные: сообщение «Загружено 2 из 3. Не загружены: …». Если загружен хотя бы один файл, форма очищается (повтор создал бы дубликаты, а удаления документа в API нет); если ни один — файлы остаются выбранными для повтора.
- Пользователь указала, что статус должен меняться после загрузки всех файлов. Бэкенд меняет его на первом файле, и фронт этим не управляет; записано в `docs/backend-proposals.md`, пункт 3.11 (несколько файлов одним запросом). Во фронте сделано возможное: `useUploadDocumentMutation` больше не обновляет кэш сам, карточка и список перечитываются один раз после последнего файла (`useRefreshCheckins`), так что новый статус и плитки появляются в кабинете вместе. В базе и у других пользователей статус всё равно меняется на первом файле.
- Типы документов заменены по указанию пользователя на те, что в макете формы гостя в Figma («Онлайн-регистрация», кадры «документы - рф», «документы - иностранцы», «документы - дети»): «Паспорт», «Разворот с пропиской», «Виза / Вид на жительство / Разрешение на временное проживание», «Миграционная карта», «Свидетельство о рождении». «Другого документа» в макете нет, он убран. Значения (`passport`, `passport_registration`, `visa`, `migration_card`, `birth_certificate`) заданы во фронте: в макете только подписи, бэкенд принимает любую строку, сайт документы пока не загружает (в `wf_frontend_next` вызова загрузки нет). Значения нужно согласовать с бэкендом и сайтом. В макете лимит файла 30 МБ, бэкенд принимает до 10 МБ — форма кабинета следует бэкенду.
- По решению пользователя форма загрузки показывается, только пока у заезда нет ни одного документа (от статуса не зависит). Исключение добавлено при реализации: если часть файлов не загрузилась, форма остаётся с сообщением «Загружено 2 из 3…», пока их не отправят заново (`onUnfinished`), — иначе вместе с формой пропало бы сообщение об ошибке.
- На стейдже загрузка не выполнялась: это необратимая запись (удаления документа в API нет).

---

### Task 8: Просмотр документа

**Files:**
- Create: `src/features/documents/DocumentViewer.tsx`
- Modify: `src/features/documents/DocumentsList.tsx`, `src/features/documents/DocumentsSection.tsx`, `src/features/checkin/CheckinPage.tsx` (кнопки решения из просмотра), `src/api/queries.ts` (перечитывание карточки)
- Test: `src/features/documents/__tests__/DocumentsList.test.tsx`, `src/features/documents/__tests__/DocumentViewer.test.tsx`

**Interfaces:**
- Consumes: `CheckinDocument` из `@/api/types` (временный тип с необязательным `url`, объявлен в Task 3), `Dialog`, `documentTypeLabel`.
- Produces: `DocumentViewer({checkin: CheckinWithDocuments, index: number | null, onIndexChange(index: number | null): void, onAccept?(): void, onReject?(): void})`; `index === null` — закрыт. Текущий документ `checkin.documents[index]`: `content_type` с префиксом `image/` -> `<img src={url} alt={filename}>`, `application/pdf` -> `<iframe src={url} title={filename}>`; нет `url` или `img` сработал `onError` -> текст «Просмотр недоступен» и ссылка «Открыть в новой вкладке», если `url` есть.
- Produces: в просмотре для картинки кнопки «Повернуть влево», «Повернуть вправо» (шаг 90°, `transform: rotate(...)`) и «Уменьшить», «Увеличить» по шагам `ZOOM_STEPS = [1, 1.5, 2, 3]` с подписью «150 %», область документа `overflow-auto`; для PDF этих кнопок нет. Листание: кнопки «Предыдущий документ», «Следующий документ» и клавиши `ArrowLeft` / `ArrowRight`, счётчик «{index + 1} из {documents.length}», на краях кнопки `disabled`. Поворот и масштаб хранятся по индексу документа и сбрасываются при смене индекса, но не при перечитывании карточки (у документа нет `id`, а `url` после перечитывания новый, поэтому ключ — индекс).
- Produces: боковая панель просмотра «Данные брони»: гость, телефон, заезд, выезд (`formatDateTime`), тип документа (`documentTypeLabel`), имя файла; номер брони добавится вместе с `booking_number`. Если переданы `onAccept` и `onReject`, под данными кнопки «Отклонить» и «Принять»: обе закрывают просмотр (`onIndexChange(null)`) и вызывают колбэк. `CheckinPage` передаёт их только в статусе «На проверке» как `statusActionsRef.current?.accept()` и `.reject()` (Task 6), так что подтверждение и проверка причины остаются в одном месте.
- Produces: `DETAIL_REFRESH_MS = 10 * 60_000` в `src/api/queries.ts`; `useCheckinQuery` получает `refetchInterval: DETAIL_REFRESH_MS`, потому что ссылка на файл живёт 15 минут.
- Produces: в `DocumentsList` плитка стала кнопкой с `aria-label="Открыть {filename}"`: для `image/*` с `url` внутри миниатюра `<img loading="lazy" className="aspect-[4/3] w-full object-cover">`, для PDF иконка `FileText`; без `url` или при `onError` миниатюры — заглушка «Просмотр недоступен», плитка без `url` `disabled`.

- [x] **Step 1: Написать падающие тесты**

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

```tsx
// DocumentViewer.test.tsx  (фикстура с тремя документами: jpeg, png, pdf)
test('shows booking data next to the document', async () => { /* в диалоге имя гостя, телефон, даты, тип и имя файла текущего документа */ })
test('arrows and keys move between documents', async () => {
	// открыт индекс 0: '1 из 3', «Предыдущий документ» disabled; «Следующий документ» -> onIndexChange(1); keyboard '{ArrowRight}' -> onIndexChange(index + 1); на последнем «Следующий документ» disabled
})
test('rotate and zoom change the image and reset on another document', async () => {
	// «Повернуть вправо» -> img style transform содержит rotate(90deg); «Увеличить» -> подпись '150 %'
	// rerender с index 1 -> rotate(0deg), '100 %'
})
test('rotation survives a refetch with new urls', async () => {
	// «Повернуть вправо», rerender с тем же index и checkin, где у документов другие url -> rotate(90deg) остался, img src новый
})
test('pdf has no rotate and zoom controls', async () => { /* index 2 -> iframe, кнопок «Повернуть вправо» и «Увеличить» нет */ })
test('decision buttons close the viewer and call back', async () => {
	// с onAccept/onReject: клик «Принять» -> onIndexChange(null) и onAccept вызваны; то же для «Отклонить»
	// без них кнопок «Принять» и «Отклонить» в диалоге нет
})
```

```tsx
// src/features/checkin/__tests__/CheckinPage.test.tsx, дополнительно
test('accept from the viewer goes through confirmation', async () => {
	// карточка на проверке: открыть документ, «Принять» в просмотре -> просмотр закрыт, открыт диалог 'Принять заселение?', PATCH ещё не отправлен
})
test('reject from the viewer focuses the reason field', async () => { /* «Отклонить» в просмотре -> просмотр закрыт, фокус в поле комментария */ })
test('details are refetched every 10 minutes', async () => { /* fake timers: advanceTimersByTimeAsync(DETAIL_REFRESH_MS) -> GET detail вызван второй раз */ })
```

- [x] **Step 2: Убедиться, что тесты падают**

Run: `npm test`
Expected: FAIL.

- [x] **Step 3: Реализовать `DocumentViewer`, превью в `DocumentsList`**

Диалог почти во весь экран: `max-w-[min(96vw,1400px)] h-[92vh]`, внутри `grid lg:grid-cols-[1fr_300px]`, на узком экране панель данных под документом. Область документа `overflow-auto bg-muted`; при масштабе 100 % `img` вписан (`max-h-full max-w-full object-contain`), при большем ширина `img` равна `zoom * 100%` области и появляется прокрутка; поворот через `style={{transform: `rotate(${angle}deg)`}}`. Панель инструментов над документом: листание и счётчик слева, поворот и масштаб справа, все кнопки `Button variant="ghost" size="icon"` с `aria-label` и `Tooltip`. Клавиши `ArrowLeft` / `ArrowRight` через `onKeyDown` на содержимом диалога, не глобальным слушателем. `iframe` с `className="h-full w-full"`. Индекс открытого документа хранит `DocumentsSection` (`useState<number | null>(null)`), плитка в `DocumentsList` вызывает `onOpen(index)`; `DocumentsSection` получает от `CheckinPage` необязательные `onAccept` и `onReject` и передаёт их в просмотр.

- [x] **Step 4: Проверить**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: document viewer"
```

**Уточнения по итогам реализации (2026-12-02):**
- Бэкенд отдал ссылку полем `s3_link` (обязательная строка), а не `url`; `s3_key` из ответа убран. Временные типы с необязательным `url` в `src/api/types.ts` заменены алиасами на схему. Случая «у документа нет ссылки» больше нет, плитка всегда открывается; остался только случай «файл по ссылке не открылся».
- Ссылка может прожить после ответа меньше двух минут (кэш бэкенда 3500 с при ссылке на 3600 с; `docs/backend-proposals.md`, 3.10). Поэтому карточка перечитывается сразу, когда миниатюра или картинка в просмотре не загрузилась, но не чаще раза в минуту (`onLinkFailed` в `DocumentsSection`). Первый вариант («один раз на ссылку») зациклился бы, если бы бэкенд отдавал новую ссылку на каждый запрос, а файлы были недоступны; найдено при разборе кода до коммита, закрыто тестом. Перечитывание раз в 10 минут (`DETAIL_REFRESH_MS` из плана) было сделано и убрано по решению пользователя до коммита: число не из контракта с бэкендом, оно исходило из предположения о сроке ссылки в 15 минут, которое не подтвердилось.
- Размеры картинки в просмотре считаются иначе, чем в плане. Просто `transform: rotate` обрезал повёрнутую картинку: она вылезала за область, и до края нельзя было докрутить (видно только в браузере). Теперь рамка получает размеры уже повёрнутой картинки, вписанной в область и умноженной на масштаб (CSS `min()` и контейнерные единицы `cqw`/`cqh`, пропорции берутся из `naturalWidth`/`naturalHeight` после загрузки).
- Решение из просмотра передаётся панели в `onCloseAutoFocus`, то есть после закрытия окна: пока окно открыто, фокус нельзя увести наружу, и «Отклонить» не могло поставить его в поле причины.
- Листание клавишами ← и → убрано по решению пользователя (было сделано, затем удалено до коммита): документы листаются только кнопками.
- Подсказки у кнопок — атрибутом `title`, без `Tooltip`. Миниатюра в плитке декоративная (`alt=""`), плитка названа именем файла.
- Тесты плиток лежат в `DocumentsSection.test.tsx`, отдельного `DocumentsList.test.tsx` нет.

---

### Итоговая проверка ветки (2026-12-03)

Всю ветку (`b92f0fc..ce44c85`) прочитал отдельный проверяющий со свежим контекстом. Критичных находок нет;
пути, по которому решение ушло бы без подтверждения, не найдено. Исправлено, каждое с тестом, который
сначала падал:

- Повторный вход после 401 возвращал на начало списка. Правка (запоминать открытую страницу) была сделана
  и убрана: пользователь решила, что после входа переход всегда на главную, список заездов. Заодно удалено
  запоминание страницы и при первом входе (`rememberReturnPath` / `takeReturnPath` из Task 4): ссылка на
  конкретный заезд, открытая без входа, после входа ведёт на список. Замечание проверяющего про защиту от
  петли входа (пользователь, ушедший со страницы входа кнопкой «назад», остаётся без повторного входа до
  закрытия вкладки) не исправлялось.
- Форма загрузки исчезала посреди отправки, если карточка перечитывалась (возврат на вкладку браузера), и
  сообщение о незагруженном файле терялось. Пользователь задала правило: паспортистки документы почти не
  загружают, редкие сбои загрузки отдельно не обрабатываем. Форма упрощена: нужна ли она, решается один раз
  при открытии карточки (нет документов — есть форма до ухода из карточки), отправка останавливается на
  первом отказе. Убраны список незагруженных файлов, счётчик «Загружаю 2 из 3…», особый случай для 401 и
  связь формы с разделом (`onUnfinished`); 155 строк -> 119. Заодно стало можно загрузить документы двух
  типов подряд: раньше форма исчезала после первой пачки.
- Устаревшая ссылка на PDF не замечалась (у рамки нет сигнала ошибки). В тот же день пользователь попросила
  убрать автоматические перезапросы карточки совсем: вместо них кнопка «Попробовать снова» (у картинки —
  когда она не загрузилась, у PDF — всегда), она перечитывает карточку за свежими ссылками. Убраны и
  автоматическое перечитывание при ошибке картинки (сделано в Task 8), и ссылка «Открыть в новой вкладке»:
  с устаревшей ссылкой она не помогала.
- Телефон, набранный до загрузки справочника отелей, стирался: пересоздаётся только список отелей, не форма.

Сделано и убрано по решению пользователя как лишнее усложнение ради редких случаев: ограничение номера
страницы из адреса (огромный номер даёт ошибку сервера вместо списка), подмена страницы за
концом списка на последнюю (остаётся «Заездов не найдено»; вкладка или «Найти» сбрасывают страницу) и
передача выборки списка в «← К списку» (ссылка ведёт на обычный список; к своей выборке возвращает кнопка
«назад» браузера, фильтры живут в адресе).

Не исправлялось (мелочи, записаны как известные): запрос без токена полагается на 401 от бэкенда;
подсказка «Укажите причину отклонения» остаётся на экране при принятии; `/callback`, открытый напрямую,
показывает спиннер без конца; после сетевой ошибки при загрузке файл мог сохраниться, и повтор создаст
дубликат; CI запускается дважды для веток с пул-реквестом; устаревшее название теста
«documents section lists files until the viewer is built»; набранный комментарий теряется при уходе на
повторный вход.

---

### Task 9: Docker, README

**Files:**
- Create: `Dockerfile`, `nginx/default.conf.template`, `nginx/security-headers.conf`, `nginx/40-write-config.sh`, `public/config.js`, `.dockerignore`
- Modify: `README.md`, `index.html` (подключить `/config.js`), `src/config/env.ts`, `src/config/__tests__/env.test.ts`, `.env.example`, `vite.config.ts` (значение `VITE_LOGTO_API_RESOURCE` в `test.env` без `/api`)

**Interfaces:**
- Consumes: `npm run build`, переменные из `.env.example`.
- Produces: один образ на все окружения, раздающий `dist/` на порту 80 с fallback на `index.html`; настройки приходят при старте контейнера из переменных окружения `VITE_API_BASE_URL`, `VITE_LOGTO_ENDPOINT`, `VITE_LOGTO_APP_ID`, `VITE_LOGTO_API_RESOURCE` и `FILES_ORIGIN` (origin хранилища файлов для CSP).
- Produces: `parseEnv(buildEnv, runtimeEnv = {})` в `src/config/env.ts`: непустая строка из `runtimeEnv` важнее значения из `buildEnv`, проверки те же; `env = parseEnv(import.meta.env, window.__ENV__)`. `window.__ENV__` объявлен в `src/vite-env.d.ts` как `Partial<Record<keyof Env, string>> | undefined`.

- [ ] **Step 1: Настройки при старте, а не при сборке**

Сначала тесты в `__tests__/env.test.ts`: значение из `runtimeEnv` перекрывает `buildEnv`; пустая строка и отсутствующий ключ в `runtimeEnv` не перекрывают; без обоих значений ошибка называет переменную. Затем реализация. `public/config.js`: одна строка `window.__ENV__ = {}` (заглушка для dev и для `vite preview`). `index.html`: `<script src="/config.js"></script>` перед модулем приложения (обычный скрипт, не `type="module"`, чтобы выполнился раньше). `.env.example` и `test.env` в `vite.config.ts`: `VITE_LOGTO_API_RESOURCE` без `/api` — `https://stg-contactless.wf-hotels.ru` и `https://api.test`; `VITE_API_BASE_URL` в `.env.example` тоже адрес стейджа (ориентируемся на стейдж, для прода значения задаются переменными контейнера). В комментарии `.env.example` сказать, что это имя API resource из Logto, а не адрес запроса.

- [ ] **Step 2: `Dockerfile` и nginx**

Стадия build на `node:22-alpine`: `COPY package*.json`, `npm ci`, `COPY . .`, `npm run build` без `ARG` и `ENV` для `VITE_*` (в сборке значений нет, `env.ts` возьмёт их из `config.js`). Стадия run на `nginx:1.27-alpine`: `COPY nginx/default.conf.template /etc/nginx/templates/`, `COPY nginx/security-headers.conf /etc/nginx/snippets/`, `COPY --chmod=755 nginx/40-write-config.sh /docker-entrypoint.d/`, `COPY --from=build /app/dist /usr/share/nginx/html`, `ENV NGINX_ENVSUBST_FILTER="^(VITE_|FILES_ORIGIN)"` (в шаблон подставляются только наши переменные; `$uri` и `$csp` остаются переменными nginx).

`nginx/40-write-config.sh` (`#!/bin/sh`, `set -eu`): проверяет, что четыре `VITE_*` и `FILES_ORIGIN` заданы и не содержат кавычек и пробелов, иначе печатает имя переменной и выходит с кодом 1 (контейнер не стартует с неполными настройками); пишет `/usr/share/nginx/html/config.js` вида `window.__ENV__ = {"VITE_API_BASE_URL":"...", ...}`.

`nginx/security-headers.conf` (обычный файл, без переменных окружения): три строки `add_header ... always` — `X-Content-Type-Options "nosniff"`, `Referrer-Policy "no-referrer"`, `Content-Security-Policy $csp`. Сама политика собирается в `default.conf.template` на уровне `server`, потому что в ней адреса из окружения: `set $csp "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: ${FILES_ORIGIN}; frame-src ${FILES_ORIGIN}; connect-src 'self' ${VITE_API_BASE_URL} ${VITE_LOGTO_ENDPOINT}; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";`.

`nginx/default.conf.template`: `listen 80`, `root /usr/share/nginx/html`, `gzip on` для `text/css application/javascript application/json image/svg+xml`. Три `location`, в каждом `include /etc/nginx/snippets/security-headers.conf;` (в nginx `add_header` внутри `location` отменяет заголовки уровня `server`, поэтому без `include` в каждом блоке заголовки безопасности пропадут): `location /assets/` — `Cache-Control "public, max-age=31536000, immutable"`; `location = /config.js` и `location = /index.html` — `Cache-Control "no-store"`; `location /` — `try_files $uri /index.html;`. `.dockerignore`: `node_modules`, `dist`, `.env*`, `docs`.

- [ ] **Step 3: Проверить образ**

Run:

```bash
docker build -t contactless-check-in-front .
docker run --rm -d -p 8089:80 --name ccf \
  -e VITE_API_BASE_URL=https://stg-contactless.wf-hotels.ru -e VITE_LOGTO_ENDPOINT=https://oauth.wf-hotels.ru \
  -e VITE_LOGTO_APP_ID=app -e VITE_LOGTO_API_RESOURCE=https://stg-contactless.wf-hotels.ru \
  -e FILES_ORIGIN=https://files.example contactless-check-in-front
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8089/checkins/abc
curl -s http://localhost:8089/config.js
curl -sI http://localhost:8089/checkins/abc | grep -iE 'cache-control|content-security-policy|x-content-type|referrer'
curl -sI http://localhost:8089/config.js | grep -i cache-control
docker rm -f ccf
docker run --rm contactless-check-in-front; echo "exit $?"
```

Expected: сборка успешна; первый curl печатает `200` (fallback на `index.html`); `config.js` содержит переданные адреса стейджа; у страницы `Cache-Control: no-store`, CSP с адресами API, Logto и `https://files.example`, `nosniff`, `no-referrer`; у `config.js` `no-store`; запуск без переменных завершается с ненулевым кодом и именем недостающей переменной. Дополнительно открыть `http://localhost:8089` в браузере с настоящими значениями из `.env.local`: вход проходит, в консоли нет нарушений CSP (redirect на Logto — это навигация, `connect-src` должен пропускать запросы к `/oidc/token` и к API).

- [x] **Step 4: README**

CI уже есть (Task 5.1). `README.md`: назначение, запуск (`cp .env.example .env.local`, `npm i`, `npm run dev`), команды, настройка Logto (создать SPA-приложение, redirect URI `http://localhost:3001/callback` и прод, post sign-out URI; API resource: индикатор — это имя ресурса, а не адрес запроса, он должен совпадать с Logto символ в символ, на стейдже `https://stg-contactless.wf-hotels.ru`, для прода ресурс нужно завести и тот же индикатор задать бэкенду в `LOGTO_API_RESOURCE`), запуск образа с переменными окружения (таблица из пяти переменных, один образ на стейдж и прод), раздел «Зависимости от бэкенда» со ссылками на спеку и `docs/backend-proposals.md`.

- [ ] **Step 5: Проверить**

Run: `npm run lint && npm run typecheck && npm test && npm run build`
Expected: всё PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: docker image, nginx config and readme"
```

**Уточнения по итогам реализации (2026-12-03):**
- Сделан только README (шаг 4), по просьбе пользователя; Docker и настройки при старте контейнера (шаги 1–3) отложены её решением от 2026-12-02. Поэтому в README нет раздела про запуск образа и таблицы из пяти переменных с `FILES_ORIGIN`: описаны четыре переменные сборки, а про выкатку сказано, что она не описана.
- Из шага 1 сделано одно: `.env.example` переведён на значения стейджа, `VITE_LOGTO_API_RESOURCE` без `/api`. Раньше в нём стояли адреса прода и ресурс с `/api`, с которым бэкенд отвечает 401.
