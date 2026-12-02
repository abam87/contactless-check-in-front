// @vitest-environment node
// API-тестам не нужен DOM, а jsdom подменяет File/FormData и ломает multipart через fetch из Node.
import { http, HttpResponse } from 'msw'
import { accepted, docsWaiting, onModeration, onModerationLater } from '@/test/fixtures/checkins'
import { API } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { checkinsApi, PAGE_SIZE } from '../checkins'
import { createApiClient } from '../client'

const api = checkinsApi(
  createApiClient({ baseUrl: 'https://api.test', getToken: async () => 'tok' }),
)

test('list maps filters to query params', async () => {
  let params = new URLSearchParams()
  server.use(
    http.get(`${API}/checkins`, ({ request }) => {
      params = new URL(request.url).searchParams
      return HttpResponse.json({ items: [], total: 0, limit: 50, offset: 50 })
    }),
  )
  await api.list({ hotelId: '1', status: 'checkin_on_moderation', offset: 50 })
  expect(Object.fromEntries(params)).toEqual({
    hotel_id: '1',
    status: 'checkin_on_moderation',
    limit: String(PAGE_SIZE),
    offset: '50',
  })
})

test('list returns the filtered page, latest arrival first like the backend', async () => {
  const result = await api.list({ status: 'checkin_on_moderation' })
  expect(result.total).toBe(2)
  expect(result.items.map((item) => item.booking_id)).toEqual([
    onModerationLater.booking_id,
    onModeration.booking_id,
  ])
})

test('mock backend remembers a status change', async () => {
  await api.updateStatus(onModeration.booking_id, { status: 'checkin_accepted', comment: null })
  expect((await api.get(onModeration.booking_id)).status).toBe('checkin_accepted')
  expect((await api.list({ status: 'checkin_on_moderation' })).total).toBe(1)
})

test('mock backend keeps an uploaded document and moves waiting check-in to moderation', async () => {
  await api.uploadDocument(docsWaiting.booking_id, {
    documentType: 'passport',
    file: new File(['x'], 'p.jpg', { type: 'image/jpeg' }),
  })
  const checkin = await api.get(docsWaiting.booking_id)
  expect(checkin.documents).toHaveLength(1)
  expect(checkin.status).toBe('checkin_on_moderation')
})

test('get returns a check-in with documents and their urls', async () => {
  const checkin = await api.get(onModeration.booking_id)
  expect(checkin.documents.map((document) => document.s3_link)).toEqual([
    'https://files.test/passport.jpg',
    'https://files.test/visa.png',
    'https://files.test/registration.pdf',
  ])
})

test('get rejects with 404 for an unknown id', async () => {
  await expect(api.get('99999999-9999-4999-8999-999999999999')).rejects.toMatchObject({
    status: 404,
  })
})

test('booking id is encoded into the path', async () => {
  let path = ''
  server.use(
    http.get(`${API}/checkins/:bookingId`, ({ request }) => {
      path = new URL(request.url).pathname
      return HttpResponse.json({}, { status: 404 })
    }),
  )
  await api.get('a/../b?x').catch(() => undefined)
  expect(path).toBe('/api/v1/contactless_checkin/checkins/a%2F..%2Fb%3Fx')
})

test('uploadDocument sends multipart with document_type and file', async () => {
  let documentType: FormDataEntryValue | null = null
  let file: FormDataEntryValue | null = null
  let contentType: string | null = null
  server.use(
    http.post(`${API}/checkins/:bookingId/documents`, async ({ request }) => {
      contentType = request.headers.get('Content-Type')
      const form = await request.formData()
      documentType = form.get('document_type')
      file = form.get('file')
      return HttpResponse.json({}, { status: 201 })
    }),
  )
  await api.uploadDocument(onModeration.booking_id, {
    documentType: 'passport',
    file: new File(['jpeg'], 'passport.jpg', { type: 'image/jpeg' }),
  })
  expect(contentType).toMatch(/^multipart\/form-data; boundary=/)
  expect(documentType).toBe('passport')
  expect(file).toBeInstanceOf(File)
  expect((file as unknown as File).name).toBe('passport.jpg')
})

test('listHotels returns hotel_id and name', async () => {
  await expect(api.listHotels()).resolves.toEqual([{ hotel_id: '1', name: 'Винтерфелл Арбат' }])
})

test('updateStatus sends the body and returns the updated check-in', async () => {
  const result = await api.updateStatus(onModeration.booking_id, {
    status: 'checkin_rejected',
    comment: 'Фото нечитаемое',
  })
  expect(result).toMatchObject({ status: 'checkin_rejected', status_comment: 'Фото нечитаемое' })
})

test('updateStatus returns ApiError 409 for already moderated', async () => {
  await expect(
    api.updateStatus(accepted.booking_id, { status: 'checkin_accepted', comment: null }),
  ).rejects.toMatchObject({ status: 409 })
})
