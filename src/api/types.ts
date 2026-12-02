import type { components } from './schema'

type Schemas = components['schemas']

export type CheckinStatus = Schemas['CheckinStatus']
export type CheckinOut = Schemas['CheckinOut']
export type CheckinPageOut = Schemas['CheckinPageOut']
export type CheckinStatusUpdateIn = Schemas['CheckinStatusUpdateIn']
export type CheckinDocumentOut = Schemas['CheckinDocumentOut']
export type CheckinWithDocumentsOut = Schemas['CheckinWithDocumentsOut']
export type Hotel = Schemas['HotelOut']

/** Документ заезда. `s3_link` — временная ссылка на файл в хранилище (живёт около часа). */
export type CheckinDocument = CheckinDocumentOut

/** Карточка заезда с документами. */
export type CheckinWithDocuments = CheckinWithDocumentsOut
