# Журнал задач

Какой коммит какую задачу закрыл, чем проверен и что осталось известным хвостом. Нужен, чтобы при ошибке быстро
найти, откуда она пришла: `git show <коммит>`, `git revert <коммит>`, `git bisect` между записями.

Правила:
- Одна задача плана — один коммит с кодом. В сообщении коммита строка `Task: <номер или краткое имя>`,
  тогда `git log --grep "Task: 3"` находит его без журнала.
- После коммита задачи сюда добавляется запись с его хешем и коммитится отдельно (`docs: log task N`).
- Ошибку, найденную позже, записываем в «Известные проблемы» у той задачи, где она появилась, и даём ссылку
  на коммит с исправлением.
- Записи только дописываются, старые не переписываются.

План: `docs/superpowers/plans/2026-11-19-contactless-check-in-front.md`.

| Дата | Задача | Коммит | Что сделано | Проверка | Известные проблемы |
|------|--------|--------|-------------|----------|--------------------|
| 2026-11-19 | Каркас | `43b59e7` | Шаблон Vite + React + TypeScript | — | — |
| 2026-11-19 | Спека и план | `b92f0fc` | Первая версия спеки и плана | — | — |
| 2026-11-19 | Правки спеки | `3cd50bf` | Только паспортистки, свой дизайн, раскладка карточки по RoomsHub, ручка `/hotels`, `url` у документа, CORS и телефон в зависимостях бэкенда | Сверено с кодом `contactless-check-in` | Контракты `/hotels` и `url` предложены, на бэкенде их ещё нет |
| 2026-11-19 | Node и Vite | `2efa806` | `.nvmrc` = 22, Vite 7.3.8, `@vitejs/plugin-react` 5 | `npm run lint`, `npm run build` | — |
| 2026-11-19 | Task 1: инструменты, тесты, env | `ca5c024` | Зависимости, Tailwind-плагин, Vitest + jsdom, alias `@`, порт 3001, `env.ts` на zod, `.env.example`, чистка шаблона. Отличия от плана: Vitest 5 вместо 3.2 (peer у jest-dom 8), zod 4 вместо 3 (уязвимость GHSA-mrhx-c7xc-m3w5), тестовые env в конфиге Vitest | `npm test` 2/2, `typecheck` (app и node), `lint`, `build`, `npm audit` 0 | — |
| 2026-11-19 | Task 1: убран zod | `c7ca9cb` | `env.ts` без библиотек: непустые строки, URL через `new URL`, все ошибки одним сообщением. zod удалён из зависимостей, спеки и плана | `npm test` 3/3 (добавлен тест на не-URL), `typecheck`, `lint`, `build` | — |
| 2026-11-19 | Task 2: UI-кит и тема | `b8d4856` | 12 компонентов shadcn (new-york, radix), своя `Link` (роутер для `/…`, `<a>` для внешних), статусные варианты `Badge` (`neutral`, `warning`, `success`, `danger`), тема в `globals.css` по спеке, Inter variable. Отличия от плана: `components.json` руками (у CLI нет `--base-color`), CLI подставил импорт `cn` из постороннего npm-пакета `cn` — пакет удалён, импорты на `@/lib/utils`; правило `react-refresh/only-export-components` выключено для `components/ui` | `npm test` 7/7, `typecheck`, `lint` без предупреждений, `build`; в CSS есть `warning-soft`, `Inter Variable`, `#4f6d8a` | В компонентах shadcn остались классы `dark:`, без тёмной темы они не срабатывают. `TooltipProvider` нужно обернуть в Task 4 | 
| 2026-11-19 | Task 3: API-клиент и моки | `1a7ad1d` | Типы из OpenAPI (`schema.d.ts`, алиасы в `types.ts`), `createApiClient` (префикс, Bearer, query, JSON/FormData, `ApiError` из `detail` FastAPI, 204), `checkinsApi` (list, get, updateStatus, uploadDocument, listHotels), MSW-сервер и фикстуры по статусу. Отличия от плана: временные типы `CheckinDocument`/`CheckinWithDocuments` с `url` сразу в `api/types.ts` (нужны фикстурам), а не в Task 8; API-тесты в среде node. После ревью: `bookingId` экранируется в пути, ошибка `getToken` → `ApiError(401)`, сетевой сбой → `ApiError(0, 'Нет связи с сервером')`, отмена запроса пробрасывается как есть | `npm test` 27/27, `typecheck`, `lint`, `build`; схема сгенерирована с живого `openapi.json` | Под jsdom `File` в multipart теряет имя — учтено в плане Task 7. `url` и `/hotels` — временные типы до обновления бэкенда |
| 2026-11-19 | Переписаны сообщения Task 1 | — | По просьбе переписаны сообщения четырёх коммитов Task 1 (было `022e241`, `1fea641`, `b16f864`, `4a1b4b8`), содержимое не менялось. Хеши всех коммитов после них сдвинулись, в строках выше уже новые: Task 1 `ca5c024`, zod `c7ca9cb`, Task 2 `b8d4856`. Старая история сохранена в ветке `backup/feat-front-before-reword` | `git diff` старой и новой ветки пустой | — |
| 2026-11-19 | Prettier | `bb77640` | Форматирование всего кода в стиле шаблона Vite (2 пробела, одинарные кавычки, без `;`, висячие запятые, ширина 100), скрипты `format` и `format:check`. `docs/` и `schema.d.ts` исключены. Поведение не менялось | `npm test` 27/27, `typecheck`, `lint`, `format:check`, `build` | После `shadcn add` нужен `npm run format` |
