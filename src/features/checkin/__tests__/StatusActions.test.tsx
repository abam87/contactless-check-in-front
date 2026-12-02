import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { act, createRef } from 'react'
import { useCheckinQuery } from '@/api/queries'
import { StatusBadge } from '@/features/checkins/StatusBadge'
import { accepted, onModeration } from '@/test/fixtures/checkins'
import { mockLogto } from '@/test/mockLogto'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/renderWithProviders'
import { StatusActions, type StatusActionsHandle } from '../StatusActions'

const handle = createRef<StatusActionsHandle>()

/** Панель получает заезд из запроса карточки, как на странице: так видно, что после решения она перечиталась. */
function Harness({ bookingId }: { bookingId: string }) {
  const { data } = useCheckinQuery(bookingId)
  if (!data) return null
  return (
    <>
      <StatusBadge status={data.status} />
      <StatusActions checkin={data} ref={handle} />
    </>
  )
}

/** Тела всех отправленных PATCH: пусто, пока решение не подтверждено. */
function watchPatches() {
  const bodies: unknown[] = []
  server.events.on('request:start', async ({ request }) => {
    if (request.method === 'PATCH') bodies.push(await request.clone().json())
  })
  return bodies
}

async function renderPanel(bookingId = onModeration.booking_id) {
  mockLogto()
  const patches = watchPatches()
  renderWithProviders(<Harness bookingId={bookingId} />)
  await screen.findByText(/^(На проверке|Принят)$/)
  return { user: userEvent.setup(), patches }
}

const button = (name: string) => screen.getByRole('button', { name })
const comment = () => screen.getByRole('textbox', { name: 'Комментарий' })

afterEach(() => {
  server.events.removeAllListeners()
})

test('accept asks for confirmation and sends nothing until confirmed', async () => {
  const { user, patches } = await renderPanel()
  await user.click(button('Принять'))
  const dialog = screen.getByRole('dialog', { name: 'Принять заселение?' })
  expect(dialog).toHaveTextContent(onModeration.guest_name)
  expect(dialog).toHaveTextContent('Изменить решение потом нельзя')
  expect(patches).toEqual([])

  await user.click(within(dialog).getByRole('button', { name: 'Отмена' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(patches).toEqual([])
  expect(button('Принять')).toBeInTheDocument()
})

test('accept sends accepted status with null comment and refreshes', async () => {
  const { user, patches } = await renderPanel()
  await user.click(button('Принять'))
  await user.click(button('Подтвердить'))
  expect(await screen.findByText('Принят')).toBeInTheDocument()
  expect(patches).toEqual([{ status: 'checkin_accepted', comment: null }])
  expect(screen.queryByRole('button', { name: 'Принять' })).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('accept sends typed comment', async () => {
  const { user, patches } = await renderPanel()
  await user.type(comment(), '  Ок ')
  await user.click(button('Принять'))
  await user.click(button('Подтвердить'))
  await waitFor(() => expect(patches).toEqual([{ status: 'checkin_accepted', comment: 'Ок' }]))
})

test('reject requires a comment before the dialog', async () => {
  const { user, patches } = await renderPanel()
  await user.click(button('Отклонить'))
  expect(screen.getByText('Укажите причину отклонения')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.type(comment(), 'Фото нечитаемое')
  expect(screen.queryByText('Укажите причину отклонения')).not.toBeInTheDocument()
  await user.click(button('Отклонить'))
  const dialog = screen.getByRole('dialog', { name: 'Отклонить заселение?' })
  expect(dialog).toHaveTextContent('Фото нечитаемое')
  expect(patches).toEqual([])

  await user.click(button('Подтвердить'))
  expect(await screen.findByText('Отклонён')).toBeInTheDocument()
  expect(patches).toEqual([{ status: 'checkin_rejected', comment: 'Фото нечитаемое' }])
})

test('reason chip fills the comment and appends to typed text', async () => {
  const { user } = await renderPanel()
  await user.click(button('Отклонить'))
  await user.click(button('Нет страницы с регистрацией'))
  expect(comment()).toHaveValue('Нет страницы с регистрацией')
  expect(screen.queryByText('Укажите причину отклонения')).not.toBeInTheDocument()
  await user.click(button('Нет страницы с регистрацией'))
  expect(comment()).toHaveValue('Нет страницы с регистрацией')

  await user.clear(comment())
  await user.type(comment(), 'Проверьте')
  await user.click(button('Документ виден не полностью'))
  expect(comment()).toHaveValue('Проверьте\nДокумент виден не полностью')
})

test('409 shows conflict message and refetches', async () => {
  let details = 0
  server.use(
    http.patch(`${API}/checkins/:id/status`, () =>
      HttpResponse.json({ detail: 'conflict' }, { status: 409 }),
    ),
    // Пока паспортистка смотрела карточку, заезд принял другой сотрудник.
    http.get(`${API}/checkins/:id`, () => {
      details += 1
      return HttpResponse.json(
        details === 1 ? onModeration : { ...onModeration, status: 'checkin_accepted' },
      )
    }),
  )
  const { user } = await renderPanel()
  await user.click(button('Принять'))
  await user.click(button('Подтвердить'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Статус уже изменён другим сотрудником',
  )
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  // Карточка перечитана: статус новый, кнопок решения нет, а сообщение осталось на экране.
  expect(await screen.findByText('Принят')).toBeInTheDocument()
  expect(details).toBe(2)
  expect(screen.queryByRole('button', { name: 'Принять' })).not.toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Статус уже изменён другим сотрудником')
})

test('other errors keep the panel and show the backend text', async () => {
  server.use(
    http.patch(`${API}/checkins/:id/status`, () =>
      HttpResponse.json({ detail: 'База недоступна' }, { status: 500 }),
    ),
  )
  const { user } = await renderPanel()
  await user.click(button('Принять'))
  await user.click(button('Подтвердить'))
  expect(await screen.findByRole('alert')).toHaveTextContent('База недоступна')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(button('Принять')).toBeEnabled()
})

test('hidden when status is not on moderation', async () => {
  await renderPanel(accepted.booking_id)
  expect(screen.queryByRole('button', { name: 'Принять' })).not.toBeInTheDocument()
  expect(screen.queryByText('Решение по заселению')).not.toBeInTheDocument()
})

test('ref handle: accept opens confirmation, reject focuses the comment', async () => {
  const { user } = await renderPanel()
  act(() => handle.current!.reject())
  expect(comment()).toHaveFocus()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.type(comment(), 'Нет разворота')
  act(() => handle.current!.reject())
  expect(screen.getByRole('dialog', { name: 'Отклонить заселение?' })).toBeInTheDocument()
  await user.click(button('Отмена'))

  act(() => handle.current!.accept())
  expect(screen.getByRole('dialog', { name: 'Принять заселение?' })).toBeInTheDocument()
})

test('accept confirmation shows the comment that will be sent with it', async () => {
  // Причина, выбранная до того, как паспортистка передумала отклонять, ушла бы с принятием незаметно.
  const { user } = await renderPanel()
  await user.click(button('Фото размытое или нечитаемое'))
  await user.click(button('Принять'))
  const dialog = screen.getByRole('dialog', { name: 'Принять заселение?' })
  expect(within(dialog).getByText('Комментарий')).toBeInTheDocument()
  expect(dialog).toHaveTextContent('Фото размытое или нечитаемое')
})

test('accept confirmation has no comment row when the comment is empty', async () => {
  const { user } = await renderPanel()
  await user.click(button('Принять'))
  const dialog = screen.getByRole('dialog', { name: 'Принять заселение?' })
  expect(within(dialog).queryByText('Комментарий')).not.toBeInTheDocument()
})
