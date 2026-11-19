# Contactless check-in front: дизайн

## Зачем

Паспортистке нужно до заезда гостя увидеть загруженные документы, проверить их и принять или отклонить заселение.
Бэкенд уже есть: сервис `contactless-check-in` (FastAPI, https://contactless.wf-hotels.ru/api/). Заезды в него
приходят из RabbitMQ по событиям брони, статусы уходят обратно событиями. Фронта нет, в этом репо он создаётся.

Ориентир по продукту: страница онлайн-заселений у RoomsHub (`partners.roomsh.ru/.../online-checkins/...`).

## Пользователи

- Паспортистка и администратор отеля. Вход через Logto, запросы к API с JWT от Logto.
- Гость в первой версии не пользователь: у API нет гостевого токена, а ключ сервиса в браузер отдавать нельзя.
  Гостевая страница по ссылке описана в разделе «Следующие шаги».

## Цели

- Список заездов с фильтрами по статусу, отелю и телефону, пагинация.
- Карточка заезда: данные гостя, документы с просмотром, принять или отклонить с комментарием.
- Загрузка документа за гостя из карточки.
- Внешний вид как у нового сайта `wf_frontend_next`: Tailwind 4, shadcn/ui, те же токены и шрифты.

## Не цели

- SEO и SSR. Это закрытое приложение за логином, собирается статикой.
- Своя авторизация, роли и пользователи: всё это в Logto.
- Редактирование данных брони. Фронт меняет только статус заезда и добавляет документы.
- Уведомления гостю. Это делает бэкенд по событиям.

## Антицели

- Хранить ключи сервиса (`site`, `ghotel`) во фронте. Браузер ходит в API только с JWT пользователя.
- Тащить Next.js, Redux и next-intl с сайта. Переносятся только `components/ui`, `lib/utils` и токены.

## Ограничения

- Node 20.11 на машине разработчика, поэтому Vite 6. На Node 22 можно поднять до Vite 7.
- TypeScript strict. Тексты интерфейса на русском.
- API-контракт: `https://contactless.wf-hotels.ru/api/v1/openapi.json`, префикс `/api/v1/contactless_checkin`.
  Типы генерируются из него `openapi-typescript` и коммитятся.
- Logto: SPA-приложение, `@logto/react`, API resource на адрес API. Токен берётся `getAccessToken(resource)`.

## Стек

Vite 6, React 19, TypeScript, React Router 7, TanStack Query 5, `@logto/react`, Tailwind 4 через
`@tailwindcss/vite`, shadcn/ui на `radix-ui` и `class-variance-authority`, lucide-react, date-fns, zod для env.
Тесты: Vitest, Testing Library, MSW. Сборка в Docker: node для build, nginx для раздачи.

## Структура проекта

```
contactless-check-in-front/
  .env.example
  Dockerfile            node build -> nginx
  nginx.conf            SPA fallback на index.html
  vite.config.ts        react, tailwindcss, alias @ -> src, настройки vitest
  src/
    main.tsx
    App.tsx             Providers + RouterProvider
    app/
      providers.tsx     LogtoProvider, QueryClientProvider (401 -> повторный вход)
      router.tsx        маршруты
    config/
      env.ts            import.meta.env через zod
      logto.ts          LogtoConfig из env
      hotels.ts         hotel_id -> название из VITE_HOTELS
    api/
      schema.d.ts       сгенерировано openapi-typescript, не править руками
      types.ts          алиасы на схемы: CheckinOut, CheckinStatus, ...
      client.ts         createApiClient, ApiError
      checkins.ts       функции запросов к /checkins
      queries.ts        хуки TanStack Query и ключи
      useApi.ts         клиент с токеном Logto
    auth/
      RequireAuth.tsx   редирект на вход
      CallbackPage.tsx  /callback
    components/
      ui/               перенесено с сайта, кроме link, date-picker
      layout/AppShell.tsx
      common/           Pagination, ErrorMessage, EmptyState
    features/
      checkins/         список: CheckinsPage, CheckinFilters, CheckinsTable, StatusBadge, statuses.ts,
                        useCheckinsFilters.ts
      checkin/          карточка: CheckinPage, CheckinInfo, StatusActions
      documents/        DocumentsList, DocumentViewer, UploadDocumentForm, documentTypes.ts
    lib/
      utils.ts          cn
      format.ts         даты
    styles/globals.css  токены с сайта, шрифты
    fonts/              ProximaNova woff2
    test/
      setup.ts          jest-dom, MSW server
      msw/handlers.ts   моки API
      fixtures/         заезды в каждом статусе
      mockLogto.ts      подмена useLogto
```

## Экраны

### Список `/checkins`

Таблица: гость, телефон, отель, заезд, выезд, статус. Клик по строке открывает карточку.
Фильтры живут в query string: `status`, `hotel`, `phone`, `page`. Статус по умолчанию `checkin_on_moderation`,
есть пункт «Все». Телефон ищется точным совпадением, так работает бэкенд. Страница 50 записей, навигация
«назад / вперёд» и счётчик «1–50 из 123».

Подписи статусов: `docs_waiting` «Ждём документы», `checkin_on_moderation` «На проверке»,
`checkin_accepted` «Принят», `checkin_rejected` «Отклонён».

### Карточка `/checkins/:bookingId`

Имя гостя и статус, телефон, почта, отель, номер (или «Не назначен»), даты, комментарий к статусу.
Список документов с кнопкой «Открыть»: картинка или PDF в диалоге по временной ссылке.
Форма загрузки документа: тип и файл. Кнопки «Принять» и «Отклонить» только в статусе «На проверке».
Отклонение требует комментарий. Если бэкенд ответил 409, показываем «Статус уже изменён другим сотрудником»
и перечитываем карточку.

Типы документов во фронте: `passport_main` «Паспорт, разворот с фото», `passport_registration`
«Паспорт, регистрация», `other` «Другой документ». Бэкенд принимает строку, список фиксируем здесь.

Ограничения файла как на бэкенде: до 10 МБ, PDF, JPEG, PNG. Проверяем до отправки и повторяем сообщение при
413 и 415 от сервера.

## Зависимости от бэкенда

Фронт можно собрать на текущем API, кроме просмотра файлов. Нужно запросить у `contactless-check-in`:

1. Проверка JWT от Logto в `verify_token`: подпись по JWKS, `iss`, `aud`. Ключи `site` и `ghotel` остаются.
2. Временная ссылка на документ. Предлагаемый контракт:
   `GET /checkins/{booking_id}/documents/url?s3_key=...` -> `{"url": string, "expires_at": string}`.
   Пока его нет, фронт показывает «Просмотр недоступен».
3. `booking_number` в `CheckinOut`, чтобы искать по номеру брони. Сейчас есть только телефон.
4. Повторная загрузка после `checkin_rejected` должна возвращать заезд в `checkin_on_moderation`.
5. Названия отелей или их справочник. До этого названия задаются в `VITE_HOTELS` JSON `{"id": "Название"}`.

## Следующие шаги вне этой версии

- Гостевая страница `/guest/:token`: бэкенд выдаёт короткоживущий подписанный токен на `booking_id`
  (`itsdangerous` в зависимостях уже есть) и принимает его третьей веткой `verify_token`.
- Фильтр по датам заезда и сортировка, когда появятся в API.

## Решения, оставленные разработчику

- Конкретная вёрстка таблицы и карточки в рамках `components/ui`.
- Debounce и способ применения фильтра по телефону (кнопка «Найти» или Enter).
- Формат ошибок сети: инлайн-сообщение или тост.
