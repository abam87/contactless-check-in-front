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
  renderWithProviders(<Harness bookingId={bookingId} />)
  await screen.findByRole('region', { name: /Документы/ })
  return { user: userEvent.setup(), uploads }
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

test('the upload form is shown only while the check-in has no documents', async () => {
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

test('uploads the file with the chosen type, then the card shows it and the form is empty', async () => {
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
  // Документы у заезда появились: форма загрузки больше не нужна.
  expect(screen.queryByRole('button', { name: 'Загрузить' })).not.toBeInTheDocument()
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

test('when the server refuses one of several files, the rest are uploaded and the refused one is named', async () => {
  let call = 0
  server.use(
    http.post(`${API}/checkins/:bookingId/documents`, () => {
      call += 1
      // Второй файл сервер не принимает; остальные уходят в обычный обработчик.
      return call === 2
        ? HttpResponse.json({ detail: 'Unsupported file type' }, { status: 415 })
        : undefined
    }),
  )
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'broken.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Загружено 2 из 3')
  expect(alert).toHaveTextContent('broken.jpg: Поддерживаются PDF, JPG и PNG')
  expect(uploads).toHaveLength(3)
  // Первый список — плитки документов, второй — перечень незагруженных в сообщении.
  expect(within(screen.getAllByRole('list')[0]).getAllByRole('listitem')).toHaveLength(2)
  // Форма остаётся, хотя документы уже есть: иначе пропало бы сообщение и незагруженный файл некуда было бы
  // отправить. Загруженные файлы из неё убраны: повторная отправка не создаст дубликаты.
  expect(fileInput().files).toHaveLength(0)
  expect(uploadButton()).toBeDisabled()

  await user.upload(fileInput(), jpg(4, 'fixed.jpg'))
  await user.click(uploadButton())
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Загрузить' })).not.toBeInTheDocument(),
  )
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(3)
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

test('an expired session stops the batch: the remaining files are not sent', async () => {
  failUploadWith(401, 'Unauthorized')
  const { user, uploads } = await renderSection()
  await user.upload(fileInput(), [jpg(4, 'page1.jpg'), jpg(4, 'page2.jpg'), jpg(4, 'page3.jpg')])
  await user.click(uploadButton())

  expect(await screen.findByRole('alert')).toHaveTextContent('Сессия истекла, войдите снова')
  expect(uploads).toHaveLength(1)
  // Ничего не загружено: файлы остаются выбранными, после входа можно отправить снова.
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

test('a thumbnail that did not load re-reads the card once to get a fresh link', async () => {
  const gets: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET') gets.push(request.url)
  })
  await renderSection(onModeration.booking_id)
  expect(gets).toHaveLength(1)

  fireEvent.error(thumbnail('passport.jpg')!)
  expect(within(tile('passport.jpg')).getByText('Просмотр недоступен')).toBeInTheDocument()
  await waitFor(() => expect(gets).toHaveLength(2))

  // Ссылка после перечитывания та же и снова не открылась: второй раз карточку не дёргаем.
  await waitFor(() => expect(thumbnail('passport.jpg')).toBeNull())
  expect(gets).toHaveLength(2)
})

test('a fresh link that fails too does not start a loop of re-reads', async () => {
  // Бэкенд без кэша отдавал бы новую ссылку на каждый запрос; если файлы недоступны, это не повод опрашивать его без конца.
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
  await renderSection(onModeration.booking_id)
  fireEvent.error(thumbnail('passport.jpg')!)
  await waitFor(() =>
    expect(thumbnail('passport.jpg')).toHaveAttribute('src', expect.stringContaining('attempt=2')),
  )

  fireEvent.error(thumbnail('passport.jpg')!)
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(calls).toBe(2)
  expect(within(tile('passport.jpg')).getByText('Просмотр недоступен')).toBeInTheDocument()
})
