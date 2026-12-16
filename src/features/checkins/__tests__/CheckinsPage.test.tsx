import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes, useLocation } from 'react-router-dom'
import { PAGE_SIZE } from '@/api/checkins'
import { LIST_REFRESH_MS } from '@/api/queries'
import {
  accepted,
  docsWaiting,
  onModeration,
  onModerationLater,
  page,
} from '@/test/fixtures/checkins'
import { mockLogto } from '@/test/mockLogto'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/renderWithProviders'
import { CheckinsPage } from '../CheckinsPage'

function Location() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{pathname + search}</output>
}

function renderPage(route = '/checkins') {
  mockLogto()
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/checkins" element={<CheckinsPage />} />
        <Route path="/checkins/:bookingId" element={<div>карточка</div>} />
      </Routes>
      <Location />
    </>,
    { route },
  )
}

const location = () => screen.getByTestId('location').textContent
const tab = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })
const statusOf = (request: Request) => new URL(request.url).searchParams.get('status')
/** Запрос открытой по умолчанию вкладки; остальные статусы запрашиваются ради счётчиков. */
const isOpenTab = (request: Request) => statusOf(request) === 'checkin_on_moderation'
const rowOf = async (guest: string) => (await screen.findByText(guest)).closest('tr')!

afterEach(() => {
  vi.useRealTimers()
})

test('renders rows from api with hotel name, dates and status label', async () => {
  renderPage()
  const row = within(await rowOf(onModeration.guest_name))
  expect(row.getByText('+79991234567')).toBeInTheDocument()
  expect(await row.findByText('Винтерфелл Арбат')).toBeInTheDocument()
  expect(await rowOf(onModeration.guest_name)).toHaveTextContent('21.11.2026 14:00')
  expect(await rowOf(onModeration.guest_name)).toHaveTextContent('23.11.2026 12:00')
  expect(row.getByText('На проверке')).toBeInTheDocument()
})

test('shows only check-ins on moderation by default, latest arrival first', async () => {
  renderPage()
  await rowOf(onModeration.guest_name)
  const guests = screen.getAllByRole('row').slice(1)
  expect(guests).toHaveLength(2)
  expect(guests[0]).toHaveTextContent(onModerationLater.guest_name)
  expect(guests[1]).toHaveTextContent(onModeration.guest_name)
  expect(screen.getByText('1–2 из 2')).toBeInTheDocument()
})

test('the table is marked busy until the first page arrives', async () => {
  renderPage()
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
  await rowOf(onModeration.guest_name)
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'false')
})

test('unknown hotel id is shown as is', async () => {
  renderPage('/checkins?status=checkin_accepted')
  expect(within(await rowOf(accepted.guest_name)).getByText('77')).toBeInTheDocument()
})

const noHotels = () =>
  server.use(
    http.get(`${API}/hotels`, () => HttpResponse.json({ detail: 'Not Found' }, { status: 404 })),
  )

test('without the hotels directory rows show ids and there is no hotel filter', async () => {
  noHotels()
  renderPage()
  const row = within(await rowOf(onModeration.guest_name))
  expect(row.getByText('1')).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Отель' })).not.toBeInTheDocument()
  expect(screen.queryByRole('searchbox', { name: 'ID отеля' })).not.toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: 'Телефон' })).toBeInTheDocument()
})

test('a hotel filter from the url stays visible and removable without the directory', async () => {
  const user = userEvent.setup()
  noHotels()
  renderPage('/checkins?status=&hotel=77')
  expect(await screen.findByText(accepted.guest_name)).toBeInTheDocument()
  // Иначе список был бы отфильтрован без видимой причины и без способа снять фильтр.
  const hotel = screen.getByRole('combobox', { name: 'Отель' })
  expect(hotel).toHaveValue('77')
  await user.selectOptions(hotel, 'Все отели')
  await user.click(screen.getByRole('button', { name: 'Найти' }))
  expect(location()).toBe('/checkins?status=')
})

test('changing status filter updates url and request', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.click(tab('Принят'))
  expect(await screen.findByText(accepted.guest_name)).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText(onModeration.guest_name)).not.toBeInTheDocument())
  expect(location()).toBe('/checkins?status=checkin_accepted')
  expect(tab('Принят')).toHaveAttribute('aria-pressed', 'true')
  expect(tab('На проверке')).toHaveAttribute('aria-pressed', 'false')
})

test('tabs show how many check-ins are in each status', async () => {
  renderPage()
  await waitFor(() => expect(tab('Все')).toHaveTextContent('Все5'))
  expect(tab('На проверке')).toHaveTextContent('На проверке2')
  expect(tab('Ждём документы')).toHaveTextContent('Ждём документы1')
  expect(tab('Принят')).toHaveTextContent('Принят1')
  expect(tab('Отклонён')).toHaveTextContent('Отклонён1')
})

test('a counter does not blink when its tab is opened', async () => {
  const user = userEvent.setup()
  renderPage()
  await waitFor(() => expect(tab('Принят')).toHaveTextContent('Принят1'))
  await user.click(tab('Принят'))
  // Таблица новой вкладки ещё грузится, но число уже известно из запроса счётчика.
  expect(tab('Принят')).toHaveTextContent('Принят1')
  expect(await screen.findByText(accepted.guest_name)).toBeInTheDocument()
  expect(tab('На проверке')).toHaveTextContent('На проверке2')
})

test('tab counters follow the hotel filter', async () => {
  renderPage('/checkins?hotel=77')
  await waitFor(() => expect(tab('Все')).toHaveTextContent('Все1'))
  expect(tab('Принят')).toHaveTextContent('Принят1')
  expect(tab('На проверке')).toHaveTextContent('На проверке0')
  // Пустая вкладка приглушена, но не та, что открыта.
  expect(tab('Ждём документы')).toHaveTextContent('Ждём документы0')
  expect(tab('Ждём документы')).toHaveClass('text-muted-foreground')
  expect(tab('На проверке')).not.toHaveClass('text-muted-foreground')
  expect(tab('Принят')).not.toHaveClass('text-muted-foreground')
})

test('"all" is the first tab, "on moderation" stays the default', async () => {
  renderPage()
  const tabs = within(screen.getByRole('group', { name: 'Статус' })).getAllByRole('button')
  expect(tabs.map((button) => button.textContent?.replace(/\d+$/, ''))).toEqual([
    'Все',
    'На проверке',
    'Ждём документы',
    'Принят',
    'Отклонён',
  ])
  expect(tab('На проверке')).toHaveAttribute('aria-pressed', 'true')
})

test('one request per status on open, none for "all": it is the sum', async () => {
  const requested: (string | null)[] = []
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).pathname.endsWith('/checkins')) requested.push(statusOf(request))
  })
  renderPage()
  await waitFor(() => expect(tab('Все')).toHaveTextContent('Все5'))
  expect(requested.sort()).toEqual([
    'checkin_accepted',
    'checkin_on_moderation',
    'checkin_rejected',
    'docs_waiting',
  ])
  server.events.removeAllListeners()
})

test('another tab opens from the already loaded page, without waiting for the network', async () => {
  const user = userEvent.setup()
  renderPage()
  await waitFor(() => expect(tab('Принят')).toHaveTextContent('Принят1'))
  await user.click(tab('Принят'))
  // Без await: строки уже в кэше после запроса счётчика.
  expect(screen.getByText(accepted.guest_name)).toBeInTheDocument()
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'false')
})

test('auto-refresh stops after 401: a dead session is not polled', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, () => {
      calls += 1
      return HttpResponse.json({ detail: 'Invalid authentication credentials' }, { status: 401 })
    }),
  )
  renderPage()
  expect(await screen.findByRole('alert')).toHaveTextContent('Сессия истекла, войдите снова')
  await waitFor(() => expect(calls).toBe(4))
  await vi.advanceTimersByTimeAsync(LIST_REFRESH_MS * 3)
  expect(calls).toBe(4)
})

test('"all" shows every status', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.click(tab('Все'))
  expect(await screen.findByText(docsWaiting.guest_name)).toBeInTheDocument()
  expect(screen.getByText('1–5 из 5')).toBeInTheDocument()
})

test('hotel filter lists hotels by name and is applied only by the search button', async () => {
  const user = userEvent.setup()
  renderPage('/checkins?status=')
  await rowOf(accepted.guest_name)
  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Отель' }),
    'Винтерфелл Арбат',
  )
  // Выбор в списке сам ничего не ищет.
  expect(location()).toBe('/checkins?status=')
  expect(screen.getByText(accepted.guest_name)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Найти' }))
  await waitFor(() => expect(screen.queryByText(accepted.guest_name)).not.toBeInTheDocument())
  expect(location()).toBe('/checkins?status=&hotel=1')
  expect(screen.getByRole('combobox', { name: 'Отель' })).toHaveValue('1')
})

test('hotel and phone are applied together by one click', async () => {
  const user = userEvent.setup()
  renderPage('/checkins?status=&page=2')
  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Отель' }),
    'Винтерфелл Арбат',
  )
  await user.type(screen.getByRole('searchbox', { name: 'Телефон' }), '+79995550055')
  await user.click(screen.getByRole('button', { name: 'Найти' }))
  expect(await screen.findByText(onModerationLater.guest_name)).toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(2)
  expect(location()).toBe('/checkins?status=&hotel=1&phone=%2B79995550055')
})

test('phone search is applied on submit, trimmed, and can be cleared', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  const phoneInput = () => screen.getByRole('searchbox', { name: 'Телефон' })
  await user.type(phoneInput(), '  +79995550055 ')
  expect(location()).toBe('/checkins')
  await user.click(screen.getByRole('button', { name: 'Найти' }))
  await waitFor(() => expect(screen.queryByText(onModeration.guest_name)).not.toBeInTheDocument())
  expect(screen.getByText(onModerationLater.guest_name)).toBeInTheDocument()
  expect(location()).toBe('/checkins?phone=%2B79995550055')

  expect(phoneInput()).toHaveValue('+79995550055')
  await user.clear(phoneInput())
  await user.type(phoneInput(), '{Enter}')
  expect(await screen.findByText(onModeration.guest_name)).toBeInTheDocument()
  expect(location()).toBe('/checkins')
})

test('shows empty state when no items', async () => {
  server.use(http.get(`${API}/checkins`, () => HttpResponse.json(page([]))))
  renderPage()
  expect(await screen.findByText('Заездов не найдено')).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('shows api error', async () => {
  server.use(
    http.get(`${API}/checkins`, () =>
      HttpResponse.json({ detail: 'Сервис недоступен' }, { status: 500 }),
    ),
  )
  renderPage()
  expect(await screen.findByRole('alert')).toHaveTextContent('Сервис недоступен')
})

test('the button at the end of a row on moderation says "check" and leads to the card', async () => {
  const user = userEvent.setup()
  renderPage()
  const row = within(await rowOf(onModeration.guest_name))
  await user.click(row.getByRole('link', { name: `Проверить: ${onModeration.guest_name}` }))
  expect(location()).toBe(`/checkins/${onModeration.booking_id}`)
})

test('rows in other statuses have "open" instead of "check"', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.click(tab('Принят'))
  const row = within(await rowOf(accepted.guest_name))
  expect(row.getByRole('link', { name: `Открыть: ${accepted.guest_name}` })).toHaveTextContent(
    'Открыть',
  )
  expect(row.queryByRole('link', { name: /Проверить/ })).toBeNull()
})

test('a click elsewhere in the row does nothing: text can be selected and copied', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.click(within(await rowOf(onModeration.guest_name)).getByText('+79991234567'))
  expect(location()).toBe('/checkins')
})

test('guest name is a link to the card for keyboard users', async () => {
  renderPage()
  await rowOf(onModeration.guest_name)
  expect(screen.getByRole('link', { name: onModeration.guest_name })).toHaveAttribute(
    'href',
    `/checkins/${onModeration.booking_id}`,
  )
})

test('pagination moves through pages and keeps filters', async () => {
  const user = userEvent.setup()
  // Три страницы, последняя неполная; от размера страницы тест не зависит.
  const total = PAGE_SIZE * 2 + 1
  const many = Array.from({ length: total }, (_, index) => ({
    ...onModeration,
    booking_id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    guest_name: `Гость ${index}`,
  }))
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      const params = new URL(request.url).searchParams
      return HttpResponse.json(
        page(many, Number(params.get('limit')), Number(params.get('offset'))),
      )
    }),
  )
  renderPage()
  expect(await screen.findByText(`1–${PAGE_SIZE} из ${total}`)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Следующая страница' }))
  expect(
    await screen.findByText(`${PAGE_SIZE + 1}–${PAGE_SIZE * 2} из ${total}`),
  ).toBeInTheDocument()
  expect(location()).toBe('/checkins?page=2')

  await user.click(screen.getByRole('button', { name: 'Страница 3' }))
  expect(await screen.findByText(`${total}–${total} из ${total}`)).toBeInTheDocument()
  expect(location()).toBe('/checkins?page=3')
  expect(screen.getByRole('button', { name: 'Следующая страница' })).toBeDisabled()
})

test('list refreshes itself every minute without skeleton', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      if (!isOpenTab(request)) return HttpResponse.json(page([]))
      calls += 1
      return HttpResponse.json(
        page(calls === 1 ? [onModeration] : [onModeration, onModerationLater]),
      )
    }),
  )
  renderPage()
  await rowOf(onModeration.guest_name)
  expect(screen.queryByText(onModerationLater.guest_name)).not.toBeInTheDocument()

  await vi.advanceTimersByTimeAsync(LIST_REFRESH_MS)

  expect(await screen.findByText(onModerationLater.guest_name)).toBeInTheDocument()
  expect(screen.getByText(onModeration.guest_name)).toBeInTheDocument()
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'false')
})

test('failed background refresh keeps the table and says so', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      if (!isOpenTab(request)) return HttpResponse.json(page([]))
      calls += 1
      return calls === 1
        ? HttpResponse.json(page([onModeration]))
        : HttpResponse.json({ detail: 'Сервис недоступен' }, { status: 500 })
    }),
  )
  renderPage()
  await rowOf(onModeration.guest_name)
  await vi.advanceTimersByTimeAsync(LIST_REFRESH_MS)
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось обновить список')
  expect(screen.getByText(onModeration.guest_name)).toBeInTheDocument()
})

test('the page says what to do here', async () => {
  renderPage()
  expect(
    screen.getByText('Проверьте документы гостей и примите решение о заселении'),
  ).toBeInTheDocument()
})

test('a phone typed before the hotels directory arrives is not wiped', async () => {
  const user = userEvent.setup()
  let release = () => {}
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get(`${API}/hotels`, async () => {
      await hold
      return HttpResponse.json([{ hotel_id: '1', name: 'Винтерфелл Арбат' }])
    }),
  )
  renderPage()
  await user.type(screen.getByLabelText('Телефон'), '+7999')
  release()
  expect(await screen.findByLabelText('Отель')).toBeInTheDocument()
  expect(screen.getByLabelText('Телефон')).toHaveValue('+7999')
})

test('a cancelled booking is marked in its row, others are not', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.click(tab('Все'))
  expect(
    within(await rowOf(docsWaiting.guest_name)).getByText('Бронь отменена'),
  ).toBeInTheDocument()
  expect(within(await rowOf(onModeration.guest_name)).queryByText('Бронь отменена')).toBeNull()
})
