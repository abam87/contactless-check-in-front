import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { useCheckinQuery } from '@/api/queries'
import { StatusBadge } from '@/features/checkins/StatusBadge'
import { docsWaiting, onModeration } from '@/test/fixtures/checkins'
import { mockLogto } from '@/test/mockLogto'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/renderWithProviders'
import { DocumentsSection } from '../DocumentsSection'
import { MAX_FILE_SIZE } from '../documentTypes'

/** Раздел получает заезд из запроса карточки, как на странице: так видно, что после загрузки она перечиталась. */
function Harness({ bookingId }: { bookingId: string }) {
  const { data } = useCheckinQuery(bookingId)
  if (!data) return null
  return (
    <>
      <StatusBadge status={data.status} />
      <DocumentsSection checkin={data} />
    </>
  )
}

/** Сколько раз отправлена загрузка. */
function watchUploads() {
  const uploads: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'POST') uploads.push(request.url)
  })
  return uploads
}

async function renderSection(bookingId = docsWaiting.booking_id) {
  mockLogto()
  const uploads = watchUploads()
  const { queryClient } = renderWithProviders(<Harness bookingId={bookingId} />)
  await screen.findByRole('region', { name: /Документы/ })
  return { user: userEvent.setup(), uploads, queryClient }
}

const jpg = (size = 4, name = 'passport.jpg') =>
  new File([new Uint8Array(size)], name, { type: 'image/jpeg' })
const fileInput = () => screen.getByLabelText<HTMLInputElement>('Файлы')
const uploadButton = () => screen.getByRole('button', { name: 'Загрузить' })

function failUploadWith(status: number, detail: string) {
  server.use(
    http.post(`${API}/checkins/:bookingId/documents`, () =>
      HttpResponse.json({ detail }, { status }),
    ),
  )
}

test('lists documents with a readable type and the file name', async () => {
  await renderSection(onModeration.booking_id)
  const tiles = within(screen.getByRole('list')).getAllByRole('listitem')
  expect(tiles).toHaveLength(3)
  expect(within(tiles[0]).getByText('Паспорт')).toBeInTheDocument()
  expect(within(tiles[0]).getByText('passport.jpg')).toBeInTheDocument()
  expect(
    within(tiles[2]).getByText('Виза / Вид на жительство / Разрешение на временное проживание'),
  ).toBeInTheDocument()
})

test('a card opened with documents has no upload form', async () => {
  await renderSection(onModeration.booking_id)
  expect(screen.queryByLabelText('Файлы')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Загрузить' })).not.toBeInTheDocument()
})

test('says when there are no documents', async () => {
  await renderSection()
  expect(screen.getByText('Документов пока нет')).toBeInTheDocument()
  expect(screen.queryByRole('list')).not.toBeInTheDocument()
})

test('upload is not possible until a file is chosen', async () => {
  await renderSection()
  expect(uploadButton()).toBeDisabled()
})

test('uploads the file with the chosen type; the form stays for more documents until the card is left', async () => {
  const { user, uploads } = await renderSection()
  expect(screen.getByText('Ждём документы')).toBeInTheDocument()

  await user.selectOptions(
    screen.getByLabelText('Тип документа'),
    'Виза / Вид на жительство / Разрешение на временное проживание',
  )
  await user.upload(fileInput(), jpg())
  await user.click(uploadButton())

  const list = await screen.findByRole('list')
  expect(
    within(list).getByText('Виза / Вид на жительство / Разрешение на временное проживание'),
  ).toBeInTheDocument()
  expect(uploads).toHaveLength(1)
  // Загрузка переводит заезд из «Ждём документы» на проверку: карточка перечитана.
  expect(screen.getByText('На проверке')).toBeInTheDocument()
  // Форма остаётся до ухода из карточки и очищается: можно добавить документы другого типа.
  await waitFor(() => expect(uploadButton()).toBeDisabled())
  expect(fileInput().files).toHaveLength(0)

  await user.selectOptions(screen.getByLabelText('Тип документа'), 'Миграционная карта')
  await user.upload(fileInput(), jpg(4, 'card.jpg'))
  await user.click(uploadButton())
  await waitFor(() =>
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2),
  )
  expect(uploads).toHaveLength(2)
})

test('a file over 10 MB is refused before sending', async () => {
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), jpg(MAX_FILE_SIZE + 1))
  expect(screen.getByRole('alert')).toHaveTextContent('Файл больше 10 МБ')
  expect(uploadButton()).toBeDisabled()
  expect(uploads).toHaveLength(0)
})

test('choosing a good file after a bad one clears the error', async () => {
  const { user } = await renderSection()
  await user.upload(fileInput(), jpg(MAX_FILE_SIZE + 1))
  await user.upload(fileInput(), jpg())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(uploadButton()).toBeEnabled()
})

test('server 413 is shown as the size message', async () => {
  failUploadWith(413, 'File too large')
  const { user } = await renderSection()
  await user.upload(fileInput(), jpg())
  await user.click(uploadButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('Файл больше 10 МБ')
})

test('server 415 is shown as the format message', async () => {
  // Сервер смотрит на содержимое, а не на расширение: файл .jpg может оказаться не картинкой.
  failUploadWith(415, 'Unsupported file type')
  const { user } = await renderSection()
  await user.upload(fileInput(), jpg())
  await user.click(uploadButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('Поддерживаются PDF, JPG и PNG')
})

test('another server error shows its text and keeps the file for a retry', async () => {
  failUploadWith(500, 'Storage is unavailable')
  const { user } = await renderSection()
  await user.upload(fileInput(), jpg())
  await user.click(uploadButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('passport.jpg: Storage is unavailable')
  expect(fileInput().files).toHaveLength(1)
  await waitFor(() => expect(uploadButton()).toBeEnabled())
})

test('several files are uploaded one request each, all with the chosen type', async () => {
  const { user, uploads } = await renderSection()
  await user.selectOptions(screen.getByLabelText('Тип документа'), 'Миграционная карта')
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'page2.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  const tiles = within(await screen.findByRole('list')).getAllByRole('listitem')
  expect(uploads).toHaveLength(3)
  expect(tiles).toHaveLength(3)
  for (const tile of tiles) expect(within(tile).getByText('Миграционная карта')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('one bad file among several blocks sending and is named', async () => {
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'ok.jpg'), jpg(MAX_FILE_SIZE + 1, 'huge.jpg')])
  expect(screen.getByRole('alert')).toHaveTextContent('huge.jpg: Файл больше 10 МБ')
  expect(screen.getByRole('alert')).not.toHaveTextContent('ok.jpg')
  expect(uploadButton()).toBeDisabled()
  expect(uploads).toHaveLength(0)
})

test('sending stops at the first refused file, which is named', async () => {
  let call = 0
  server.use(
    http.post(`${API}/checkins/:bookingId/documents`, () => {
      call += 1
      // Второй файл сервер не принимает; первый уходит в обычный обработчик.
      return call === 2
        ? HttpResponse.json({ detail: 'Unsupported file type' }, { status: 415 })
        : undefined
    }),
  )
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'broken.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Загружено 1 из 3')
  expect(alert).toHaveTextContent('broken.jpg: Поддерживаются PDF, JPG и PNG')
  expect(uploads).toHaveLength(2)
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1)
  // Загруженный файл из формы убран: повторная отправка не создаст дубликат.
  expect(fileInput().files).toHaveLength(0)
})

test('the card is re-read once, after the last file: status and tiles change when all files are sent', async () => {
  const requests: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes(docsWaiting.booking_id)) requests.push(request.method)
  })
  const { user } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'page2.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  expect(await screen.findByText('На проверке')).toBeInTheDocument()
  // Первый GET — открытие карточки; между загрузками она не перечитывается.
  expect(requests).toEqual(['GET', 'POST', 'POST', 'POST', 'GET'])
})

test('when the very first file fails nothing else is sent and the files stay chosen', async () => {
  failUploadWith(401, 'Unauthorized')
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'page2.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  expect(await screen.findByRole('alert')).toHaveTextContent('Сессия истекла, войдите снова')
  expect(uploads).toHaveLength(1)
  // Ничего не загружено: файлы остаются выбранными, можно отправить снова.
  expect(fileInput().files).toHaveLength(3)
})

test('the button shows that a single file is being sent', async () => {
  server.use(
    http.post(`${API}/checkins/:bookingId/documents`, async () => {
      await delay(50)
    }),
  )
  const { user } = await renderSection()
  await user.upload(fileInput(), jpg())
  await user.click(uploadButton())
  expect(screen.getByRole('button', { name: 'Загружаю…' })).toBeDisabled()
  expect(await screen.findByRole('list')).toBeInTheDocument()
})

/** Адреса всех GET-запросов: первый — открытие карточки, остальные — её перечитывания. */
function watchGets() {
  const gets: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET') gets.push(request.url)
  })
  return gets
}

const tile = (filename: string) => screen.getByRole('button', { name: `Открыть ${filename}` })
/** Миниатюра декоративная (пустой alt): плитка уже названа именем файла. */
const thumbnail = (filename: string) => within(tile(filename)).queryByRole('presentation')

test('an image tile shows a thumbnail, a PDF tile does not', async () => {
  await renderSection(onModeration.booking_id)
  expect(thumbnail('passport.jpg')).toHaveAttribute('src', 'https://files.test/passport.jpg')
  expect(thumbnail('registration.pdf')).toBeNull()
})

test('a tile opens its document in the viewer', async () => {
  const { user } = await renderSection(onModeration.booking_id)
  await user.click(tile('visa.png'))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('2 из 3')).toBeInTheDocument()
  expect(within(dialog).getByRole('img')).toHaveAttribute('src', 'https://files.test/visa.png')
})

test('a thumbnail that did not load says so and sends no request', async () => {
  const gets = watchGets()
  await renderSection(onModeration.booking_id)
  fireEvent.error(thumbnail('passport.jpg')!)
  expect(within(tile('passport.jpg')).getByText('Просмотр недоступен')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(gets).toHaveLength(1)
})

test('opening documents sends no requests', async () => {
  const gets = watchGets()
  const { user } = await renderSection(onModeration.booking_id)
  await user.click(tile('passport.jpg'))
  await user.keyboard('{Escape}')
  await user.click(tile('registration.pdf'))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(gets).toHaveLength(1)
})

test('"try again" on an image that did not load re-reads the card and shows the image by the fresh link', async () => {
  let calls = 0
  server.use(
    http.get(`${API}/checkins/:bookingId`, () => {
      calls += 1
      return HttpResponse.json({
        ...onModeration,
        documents: onModeration.documents.map((document) => ({
          ...document,
          s3_link: `${document.s3_link}?attempt=${calls}`,
        })),
      })
    }),
  )
  const { user } = await renderSection(onModeration.booking_id)
  await user.click(tile('passport.jpg'))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.error(dialog.getByRole('img'))
  expect(dialog.getByText('Просмотр недоступен')).toBeInTheDocument()
  expect(calls).toBe(1)

  await user.click(dialog.getByRole('button', { name: 'Попробовать снова' }))
  await waitFor(() =>
    expect(dialog.getByRole('img')).toHaveAttribute('src', expect.stringContaining('attempt=2')),
  )
  expect(calls).toBe(2)
})

test('"try again" over a PDF re-reads the card: the frame cannot tell that the file did not open', async () => {
  const gets = watchGets()
  const { user } = await renderSection(onModeration.booking_id)
  await user.click(tile('registration.pdf'))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Попробовать снова' }),
  )
  await waitFor(() => expect(gets).toHaveLength(2))
})
