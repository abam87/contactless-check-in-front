import { http, HttpResponse } from 'msw'
import type { CheckinDocument, CheckinStatusUpdateIn } from '@/api/types'
import { fixtures, page } from '@/test/fixtures/checkins'

export const API = 'https://api.test/api/v1/contactless_checkin'

/** Состояние «бэкенда» в памяти: смена статуса и загрузка видны следующим запросам. Сбрасывается после каждого теста. */
let checkins = structuredClone(fixtures.checkins)

export function resetMockDb() {
  checkins = structuredClone(fixtures.checkins)
}

const findCheckin = (id: unknown) => checkins.find((checkin) => checkin.booking_id === id)
const notFound = () => HttpResponse.json({ detail: 'Check-in not found' }, { status: 404 })

/** Ведут себя как бэкенд: фильтры и порядок списка, 404, 409 при повторной модерации, смена статуса при загрузке. */
export const handlers = [
  http.get(`${API}/checkins`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const status = params.get('status')
    const hotelId = params.get('hotel_id')
    const phone = params.get('guest_phone')
    const items = checkins.filter(
      (checkin) =>
        (!status || checkin.status === status) &&
        (!hotelId || checkin.hotel_id === hotelId) &&
        (!phone || checkin.guest_phone === phone),
    )
    return HttpResponse.json(
      page(items, Number(params.get('limit') ?? 50), Number(params.get('offset') ?? 0)),
    )
  }),

  http.get(`${API}/checkins/:bookingId`, ({ params }) => {
    const checkin = findCheckin(params.bookingId)
    return checkin ? HttpResponse.json(checkin) : notFound()
  }),

  http.patch(`${API}/checkins/:bookingId/status`, async ({ params, request }) => {
    const checkin = findCheckin(params.bookingId)
    if (!checkin) return notFound()
    if (checkin.status !== 'checkin_on_moderation') {
      return HttpResponse.json(
        { detail: "Смена статуса возможна только из 'checkin_on_moderation'" },
        { status: 409 },
      )
    }
    const body = (await request.json()) as CheckinStatusUpdateIn
    checkin.status = body.status
    checkin.status_comment = body.comment ?? null
    return HttpResponse.json(checkin)
  }),

  http.post(`${API}/checkins/:bookingId/documents`, async ({ params, request }) => {
    const checkin = findCheckin(params.bookingId)
    if (!checkin) return notFound()
    const form = await request.formData()
    const file = form.get('file')
    const document: CheckinDocument = {
      booking_id: checkin.booking_id,
      document_type: String(form.get('document_type')),
      filename: file instanceof File ? file.name : 'document',
      s3_key: 'uploads/new.jpg',
      content_type: 'image/jpeg',
      url: 'https://files.test/new.jpg',
    }
    checkin.documents.push(document)
    if (checkin.status === 'docs_waiting') checkin.status = 'checkin_on_moderation'
    return HttpResponse.json(document, { status: 201 })
  }),

  http.get(`${API}/hotels`, () => HttpResponse.json(fixtures.hotels)),
]
