import type { ApiClient } from './client'
import type {
  CheckinDocument,
  CheckinPageOut,
  CheckinStatus,
  CheckinStatusUpdateIn,
  CheckinWithDocuments,
  Hotel,
} from './types'

/** Размер страницы списка; совпадает с умолчанием бэкенда (не больше 100). */
export const PAGE_SIZE = 50

export interface CheckinsFilters {
  hotelId?: string
  guestPhone?: string
  status?: CheckinStatus
  limit?: number
  offset?: number
}

export interface UploadDocumentInput {
  documentType: string
  file: File
}

/** Id приходит из адресной строки, поэтому экранируется: `/`, `?`, `..` не должны менять путь запроса. */
const checkinPath = (bookingId: string) => `/checkins/${encodeURIComponent(bookingId)}`

export function checkinsApi(client: ApiClient) {
  return {
    list({ hotelId, guestPhone, status, limit = PAGE_SIZE, offset = 0 }: CheckinsFilters = {}) {
      return client.request<CheckinPageOut>('/checkins', {
        query: { hotel_id: hotelId, guest_phone: guestPhone, status, limit, offset },
      })
    },

    get(bookingId: string) {
      return client.request<CheckinWithDocuments>(checkinPath(bookingId))
    },

    updateStatus(bookingId: string, body: CheckinStatusUpdateIn) {
      return client.request<CheckinWithDocuments>(`${checkinPath(bookingId)}/status`, {
        method: 'PATCH',
        body,
      })
    },

    uploadDocument(bookingId: string, { documentType, file }: UploadDocumentInput) {
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      return client.request<CheckinDocument>(`${checkinPath(bookingId)}/documents`, {
        method: 'POST',
        body: form,
      })
    },

    listHotels() {
      return client.request<Hotel[]>('/hotels')
    },
  }
}

export type CheckinsApi = ReturnType<typeof checkinsApi>
