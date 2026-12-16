import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router-dom'
import { accepted, docsWaiting, onModeration, rejected } from '@/test/fixtures/checkins'
import { mockLogto } from '@/test/mockLogto'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/renderWithProviders'
import { CheckinPage } from '../CheckinPage'

function renderCard(bookingId: string) {
  mockLogto()
  renderWithProviders(
    <Routes>
      <Route path="/checkins" element={<div>список</div>} />
      <Route path="/checkins/:bookingId" element={<CheckinPage />} />
    </Routes>,
    { route: `/checkins/${bookingId}` },
  )
  return userEvent.setup()
}

const heading = (guest: string) => screen.findByRole('heading', { name: `Заезд: ${guest}` })
/** Значение из списка данных заезда по подписи. */
const field = (label: string) => screen.getByText(label).nextElementSibling

test('shows guest info with hotel name and dates', async () => {
  renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  expect(field('Телефон')).toHaveTextContent('+79991234567')
  expect(field('Почта')).toHaveTextContent('guest@example.com')
  expect(await screen.findByText('Винтерфелл Арбат')).toBeInTheDocument()
  expect(field('Номер')).toHaveTextContent('101')
  expect(field('Гости')).toHaveTextContent(/^3$/)
  expect(field('Дети')).toHaveTextContent(/^1$/)
  expect(field('Заезд')).toHaveTextContent(/^21\.11\.2026 \d\d:00$/)
  expect(field('Выезд')).toHaveTextContent(/^23\.11\.2026 \d\d:00$/)
  expect(screen.queryByText('Комментарий к статусу')).not.toBeInTheDocument()
})

test('shows room fallback and raw id of an unknown hotel', async () => {
  renderCard(docsWaiting.booking_id)
  await heading(docsWaiting.guest_name)
  expect(field('Номер')).toHaveTextContent('Не назначен')
  expect(screen.getByText('Ждём документы')).toBeInTheDocument()
})

test('unknown hotel id is shown as is', async () => {
  renderCard(accepted.booking_id)
  await heading(accepted.guest_name)
  expect(field('Отель')).toHaveTextContent('77')
})

test('shows status comment of a rejected check-in', async () => {
  renderCard(rejected.booking_id)
  await heading(rejected.guest_name)
  expect(screen.getByText('Отклонён')).toBeInTheDocument()
  expect(field('Комментарий к статусу')).toHaveTextContent('Фото нечитаемое')
})

test('shows not found for unknown id', async () => {
  renderCard('99999999-9999-4999-8999-999999999999')
  expect(await screen.findByText('Заезд не найден')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'К списку' })).toHaveAttribute('href', '/checkins')
})

test('an id that is not a uuid is also "not found", not a validation error', async () => {
  server.use(
    http.get(`${API}/checkins/:id`, () =>
      HttpResponse.json({ detail: [{ msg: 'Input should be a valid UUID' }] }, { status: 422 }),
    ),
  )
  renderCard('abc')
  expect(await screen.findByText('Заезд не найден')).toBeInTheDocument()
})

test('a failed load shows the error, not an empty card', async () => {
  server.use(
    http.get(`${API}/checkins/:id`, () =>
      HttpResponse.json({ detail: 'База недоступна' }, { status: 500 }),
    ),
  )
  renderCard(onModeration.booking_id)
  expect(await screen.findByRole('alert')).toHaveTextContent('База недоступна')
})

test('decision panel is shown only on moderation', async () => {
  renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  expect(screen.getByText('Решение по заселению')).toBeInTheDocument()
})

test('after a decision the card shows the new status and no decision panel', async () => {
  const user = renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  await user.type(screen.getByRole('textbox', { name: 'Комментарий' }), 'Ок')
  await user.click(screen.getByRole('button', { name: 'Принять' }))
  await user.click(screen.getByRole('button', { name: 'Подтвердить' }))

  expect(await screen.findByText('Принят')).toBeInTheDocument()
  expect(screen.queryByText('Решение по заселению')).not.toBeInTheDocument()
  expect(field('Комментарий к статусу')).toHaveTextContent('Ок')
  expect(screen.getByRole('link', { name: '← К списку' })).toHaveAttribute('href', '/checkins')
})

test('a check-in opened already accepted has no decision panel', async () => {
  renderCard(accepted.booking_id)
  await heading(accepted.guest_name)
  expect(screen.queryByText('Решение по заселению')).not.toBeInTheDocument()
})

test('documents section lists files until the viewer is built', async () => {
  renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  const documents = screen.getByRole('region', { name: /Документы/ })
  expect(within(documents).getByText('passport.jpg')).toBeInTheDocument()
  expect(within(documents).getByText('registration.pdf')).toBeInTheDocument()
})

test('documents section says when there are none', async () => {
  renderCard(docsWaiting.booking_id)
  await heading(docsWaiting.guest_name)
  expect(screen.getByText('Документов пока нет')).toBeInTheDocument()
})

const openDocument = async (user: ReturnType<typeof userEvent.setup>, filename: string) => {
  await user.click(screen.getByRole('button', { name: `Открыть ${filename}` }))
  return within(screen.getByRole('dialog'))
}

test('accept from the document viewer goes through the confirmation', async () => {
  const patches: unknown[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PATCH') patches.push(request.url)
  })
  const user = renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  const viewer = await openDocument(user, 'passport.jpg')
  await user.click(viewer.getByRole('button', { name: 'Принять' }))

  expect(await screen.findByRole('heading', { name: 'Принять заселение?' })).toBeInTheDocument()
  expect(screen.queryByText('1 из 3')).not.toBeInTheDocument()
  expect(patches).toHaveLength(0)
})

test('reject from the document viewer leads to the reason field', async () => {
  const user = renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  const viewer = await openDocument(user, 'passport.jpg')
  await user.click(viewer.getByRole('button', { name: 'Отклонить' }))

  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Комментарий' })).toHaveFocus())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('the viewer of a decided check-in has no decision buttons', async () => {
  const user = renderCard(accepted.booking_id)
  await heading(accepted.guest_name)
  const viewer = await openDocument(user, 'passport-3.png')
  expect(viewer.queryByRole('button', { name: 'Принять' })).toBeNull()
})

test('the status stands next to the heading and the data block is titled', async () => {
  renderCard(onModeration.booking_id)
  const title = await heading(onModeration.guest_name)
  expect(within(title.parentElement!).getByText('На проверке')).toBeInTheDocument()
  expect(screen.getByText('Гость и бронь')).toBeInTheDocument()
})

test('a cancelled booking has a banner above the card', async () => {
  renderCard(docsWaiting.booking_id)
  await heading(docsWaiting.guest_name)
  expect(screen.getByRole('status')).toHaveTextContent('Бронь отменена')
})

test('a booking that is not cancelled has no such mark', async () => {
  renderCard(onModeration.booking_id)
  await heading(onModeration.guest_name)
  expect(screen.queryByText('Бронь отменена')).toBeNull()
})
