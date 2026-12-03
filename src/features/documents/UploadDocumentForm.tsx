import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '@/api/client'
import { useRefreshCheckins, useUploadDocumentMutation } from '@/api/queries'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  ACCEPTED_MIME,
  DOCUMENT_TYPES,
  FILE_TOO_LARGE,
  FILE_UNSUPPORTED,
  validateFile,
} from './documentTypes'

/** Сервер проверяет файл сам (размер и содержимое): его отказ показываем теми же словами, что и свой. */
function uploadErrorText(error: unknown) {
  if (!(error instanceof ApiError)) return 'Не удалось загрузить документ'
  if (error.status === 413) return FILE_TOO_LARGE
  if (error.status === 415) return FILE_UNSUPPORTED
  return error.detail
}

/**
 * Загрузка одного или нескольких файлов одного типа. Паспортистки документы в основном проверяют, а
 * загружают редко, поэтому форма простая: файлы уходят по очереди (ручка бэкенда принимает один файл
 * за запрос), на первом отказе отправка останавливается.
 *
 * Бэкенд переводит заезд из «Ждём документы» в «На проверке» уже на первом файле. Чтобы статус менялся
 * после всех файлов, ручка должна принимать их одним запросом (`docs/backend-proposals.md`, пункт 3.11).
 */
export function UploadDocumentForm({ bookingId }: { bookingId: string }) {
  const typeId = useId()
  const filesId = useId()
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  // Новый key пересоздаёт поля: тип и файлы возвращаются к начальным.
  const [formKey, setFormKey] = useState(0)
  const { mutateAsync } = useUploadDocumentMutation(bookingId)
  const refreshCheckins = useRefreshCheckins()

  const invalid = files.find((file) => validateFile(file))
  const error = invalid ? `${invalid.name}: ${validateFile(invalid)}` : sendError

  function chooseFiles(next: File[]) {
    setFiles(next)
    setSendError(null) // ошибка прошлой отправки к новым файлам не относится
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (files.length === 0 || invalid || sending) return
    const documentType = String(new FormData(event.currentTarget).get('document_type'))

    setSending(true)
    let uploaded = 0
    let failure: string | null = null
    for (const file of files) {
      try {
        await mutateAsync({ documentType, file })
        uploaded += 1
      } catch (error) {
        failure = `${file.name}: ${uploadErrorText(error)}`
        break
      }
    }
    // Карточка перечитывается один раз, после последнего файла: новый статус и плитки появляются вместе.
    if (uploaded > 0) await refreshCheckins()
    setSending(false)

    setSendError(
      failure && uploaded > 0 ? `Загружено ${uploaded} из ${files.length}. ${failure}` : failure,
    )
    // Если хоть один файл загружен, форму очищаем: повторная отправка создала бы дубликаты.
    // Если не загружен ни один, файлы остаются выбранными — можно просто нажать «Загрузить» ещё раз.
    if (uploaded > 0) {
      setFiles([])
      setFormKey((key) => key + 1)
    }
  }

  return (
    <form key={formKey} onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor={typeId}>Тип документа</Label>
          <NativeSelect id={typeId} name="document_type" disabled={sending} className="w-56">
            {DOCUMENT_TYPES.map((type) => (
              <NativeSelectOption key={type.value} value={type.value}>
                {type.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
          <Label htmlFor={filesId}>Файлы</Label>
          <Input
            id={filesId}
            type="file"
            multiple
            accept={ACCEPTED_MIME.join(',')}
            disabled={sending}
            aria-invalid={invalid ? true : undefined}
            onChange={(event) => chooseFiles(Array.from(event.target.files ?? []))}
          />
        </div>
        <Button type="submit" disabled={files.length === 0 || Boolean(invalid) || sending}>
          {sending ? 'Загружаю…' : 'Загрузить'}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        PDF, JPG или PNG, до 10 МБ каждый. Можно выбрать несколько файлов одного типа.
      </p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </form>
  )
}
