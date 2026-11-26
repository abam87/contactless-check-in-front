import type { CheckinOut, CheckinPageOut, CheckinWithDocuments, Hotel } from '@/api/types'

const base = {
  guest_phone: '+79991234567',
  guest_mail: 'guest@example.com',
  check_in: '2026-11-20T14:00:00Z',
  check_out: '2026-11-23T12:00:00Z',
  hotel_id: '1',
  room_id: '101',
  status_comment: null,
} satisfies Partial<CheckinOut>

export const docsWaiting: CheckinWithDocuments = {
  ...base,
  booking_id: '11111111-1111-4111-8111-111111111111',
  guest_name: 'Анна Ждёт',
  status: 'docs_waiting',
  room_id: null,
  documents: [],
}

export const onModeration: CheckinWithDocuments = {
  ...base,
  booking_id: '22222222-2222-4222-8222-222222222222',
  guest_name: 'Борис Проверка',
  status: 'checkin_on_moderation',
  check_in: '2026-11-21T14:00:00Z',
  documents: [
    {
      booking_id: '22222222-2222-4222-8222-222222222222',
      document_type: 'passport_main',
      filename: 'passport.jpg',
      s3_key: 'uploads/passport.jpg',
      content_type: 'image/jpeg',
      url: 'https://files.test/passport.jpg',
    },
    {
      booking_id: '22222222-2222-4222-8222-222222222222',
      document_type: 'other',
      filename: 'visa.png',
      s3_key: 'uploads/visa.png',
      content_type: 'image/png',
      url: 'https://files.test/visa.png',
    },
    {
      booking_id: '22222222-2222-4222-8222-222222222222',
      document_type: 'passport_registration',
      filename: 'registration.pdf',
      s3_key: 'uploads/registration.pdf',
      content_type: 'application/pdf',
      url: 'https://files.test/registration.pdf',
    },
  ],
}

/** Второй заезд на проверке, с более поздней датой: в списке бэкенда он идёт первым. */
export const onModerationLater: CheckinWithDocuments = {
  ...base,
  booking_id: '55555555-5555-4555-8555-555555555555',
  guest_name: 'Дарья Следующая',
  guest_phone: '+79995550055',
  status: 'checkin_on_moderation',
  check_in: '2026-11-25T14:00:00Z',
  check_out: '2026-11-27T12:00:00Z',
  documents: [
    {
      booking_id: '55555555-5555-4555-8555-555555555555',
      document_type: 'passport_main',
      filename: 'passport-2.jpg',
      s3_key: 'uploads/passport-2.jpg',
      content_type: 'image/jpeg',
      url: 'https://files.test/passport-2.jpg',
    },
  ],
}

export const accepted: CheckinWithDocuments = {
  ...base,
  booking_id: '33333333-3333-4333-8333-333333333333',
  guest_name: 'Вера Принята',
  status: 'checkin_accepted',
  check_in: '2026-11-22T14:00:00Z',
  hotel_id: '77',
  documents: [
    {
      booking_id: '33333333-3333-4333-8333-333333333333',
      document_type: 'passport_main',
      filename: 'no-url.png',
      s3_key: 'uploads/no-url.png',
      content_type: 'image/png',
    },
  ],
}

export const rejected: CheckinWithDocuments = {
  ...base,
  booking_id: '44444444-4444-4444-8444-444444444444',
  guest_name: 'Глеб Отклонён',
  status: 'checkin_rejected',
  check_in: '2026-11-19T14:00:00Z',
  status_comment: 'Фото нечитаемое',
  documents: [],
}

export const hotels: Hotel[] = [{ hotel_id: '1', name: 'Винтерфелл Арбат' }]

/** В списке бэкенд отдаёт заезды без документов. */
function toListItem(checkin: CheckinWithDocuments): CheckinOut {
  const item: CheckinOut & { documents?: unknown } = { ...checkin }
  delete item.documents
  return item
}

/** Порядок как у бэкенда: по дате заезда от поздних к ранним, при равенстве по id. */
function byCheckInDesc(a: CheckinWithDocuments, b: CheckinWithDocuments) {
  return b.check_in.localeCompare(a.check_in) || a.booking_id.localeCompare(b.booking_id)
}

export function page(items: CheckinWithDocuments[], limit = 50, offset = 0): CheckinPageOut {
  return {
    items: [...items]
      .sort(byCheckInDesc)
      .slice(offset, offset + limit)
      .map(toListItem),
    total: items.length,
    limit,
    offset,
  }
}

export const fixtures = {
  checkins: [docsWaiting, onModeration, onModerationLater, accepted, rejected],
  hotels,
  page,
}
