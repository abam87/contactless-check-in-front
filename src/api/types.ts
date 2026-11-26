import type { components } from './schema'

type Schemas = components['schemas']

export type CheckinStatus = Schemas['CheckinStatus']
export type CheckinOut = Schemas['CheckinOut']
export type CheckinPageOut = Schemas['CheckinPageOut']
export type CheckinStatusUpdateIn = Schemas['CheckinStatusUpdateIn']
export type CheckinDocumentOut = Schemas['CheckinDocumentOut']
export type CheckinWithDocumentsOut = Schemas['CheckinWithDocumentsOut']
export type Hotel = Schemas['HotelOut']

/*
 * Временные типы до обновления бэкенда (спека, «Зависимости от бэкенда», пункт 2).
 * Когда в OpenAPI появится `url` у документа, перегенерировать схему (`npm run api:types`)
 * и заменить их алиасами на `Schemas[...]`.
 */

/** Документ с прямой ссылкой на файл. Пока бэкенд не отдаёт `url`, поля нет. */
export type CheckinDocument = CheckinDocumentOut & { url?: string | null }

/** Карточка заезда, у документов которой может быть `url`. */
export type CheckinWithDocuments = Omit<CheckinWithDocumentsOut, 'documents'> & {
  documents: CheckinDocument[]
}
