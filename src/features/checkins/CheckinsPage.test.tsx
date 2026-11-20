import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes, useLocation } from 'react-router-dom'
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
import { CheckinsPage } from './CheckinsPage'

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
const rowOf = async (guest: string) => (await screen.findByText(guest)).closest('tr')!

afterEach(() => {
  vi.useRealTimers()
})

test('renders rows from api with hotel name, dates and status label', async () => {
  renderPage()
  const row = within(await rowOf(onModeration.guest_name))
  expect(row.getByText('+79991234567')).toBeInTheDocument()
  expect(await row.findByText('Винтерфелл Арбат')).toBeInTheDocument()
  expect(row.getByText('21.11.2026 14:00')).toBeInTheDocument()
  expect(row.getByText('23.11.2026 12:00')).toBeInTheDocument()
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

test('unknown hotel id is shown as is', async () => {
  renderPage('/checkins?status=checkin_accepted')
  expect(within(await rowOf(accepted.guest_name)).getByText('77')).toBeInTheDocument()
})

const noHotels = () =>
  server.use(
    http.get(`${API}/hotels`, () => HttpResponse.json({ detail: 'Not Found' }, { status: 404 })),
  )

test('without the hotels directory rows show ids and the hotel filter becomes an id field', async () => {
  noHotels()
  renderPage()
  const row = within(await rowOf(onModeration.guest_name))
  expect(row.getByText('1')).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Отель' })).not.toBeInTheDocument()
  expect(await screen.findByRole('searchbox', { name: 'ID отеля' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Статус' })).toBeInTheDocument()
})

test('hotel id and phone are applied together by one submit', async () => {
  const user = userEvent.setup()
  noHotels()
  renderPage('/checkins?status=&page=2')
  await user.type(await screen.findByRole('searchbox', { name: 'ID отеля' }), '77')
  await user.type(screen.getByRole('searchbox', { name: 'Телефон' }), '+79991234567{Enter}')
  expect(await screen.findByText(accepted.guest_name)).toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(2)
  expect(location()).toBe('/checkins?status=&phone=%2B79991234567&hotel=77')
  expect(screen.getByRole('searchbox', { name: 'ID отеля' })).toHaveValue('77')
})

test('hotel id field is not shown while the directory is loading or loaded', async () => {
  renderPage()
  expect(screen.queryByRole('searchbox', { name: 'ID отеля' })).not.toBeInTheDocument()
  await screen.findByRole('combobox', { name: 'Отель' })
  expect(screen.queryByRole('searchbox', { name: 'ID отеля' })).not.toBeInTheDocument()
})

test('changing status filter updates url and request', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Статус' }), 'Принят')
  expect(await screen.findByText(accepted.guest_name)).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText(onModeration.guest_name)).not.toBeInTheDocument())
  expect(location()).toBe('/checkins?status=checkin_accepted')
})

test('"all" shows every status', async () => {
  const user = userEvent.setup()
  renderPage()
  await rowOf(onModeration.guest_name)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Статус' }), 'Все')
  expect(await screen.findByText(docsWaiting.guest_name)).toBeInTheDocument()
  expect(screen.getByText('1–5 из 5')).toBeInTheDocument()
})

test('hotel filter lists hotels by name and filters the list', async () => {
  const user = userEvent.setup()
  renderPage('/checkins?status=')
  await rowOf(accepted.guest_name)
  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Отель' }),
    'Винтерфелл Арбат',
  )
  await waitFor(() => expect(screen.queryByText(accepted.guest_name)).not.toBeInTheDocument())
  expect(location()).toBe('/checkins?status=&hotel=1')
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

test('row click navigates to detail', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.click(within(await rowOf(onModeration.guest_name)).getByText('+79991234567'))
  expect(location()).toBe(`/checkins/${onModeration.booking_id}`)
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
  const many = Array.from({ length: 120 }, (_, index) => ({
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
  expect(await screen.findByText('1–50 из 120')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Назад' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Вперёд' }))
  expect(await screen.findByText('51–100 из 120')).toBeInTheDocument()
  expect(location()).toBe('/checkins?page=2')
  await user.click(screen.getByRole('button', { name: 'Вперёд' }))
  expect(await screen.findByText('101–120 из 120')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Вперёд' })).toBeDisabled()
})

test('list refreshes itself every minute without skeleton', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, () => {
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
  expect(screen.queryByTestId('checkins-skeleton')).not.toBeInTheDocument()
})

test('failed background refresh keeps the table and says so', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let calls = 0
  server.use(
    http.get(`${API}/checkins`, () => {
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
