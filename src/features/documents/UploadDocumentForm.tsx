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

/** Файл, который не прошёл проверку или не загрузился, и причина. */
interface Problem {
  name: string
  text: string
}

/** Сервер проверяет файл сам (размер и содержимое): его отказ показываем теми же словами, что и свой. */
function uploadErrorText(error: unknown) {
  if (!(error instanceof ApiError)) return 'Не удалось загрузить документ'
  if (error.status === 413) return FILE_TOO_LARGE
  if (error.status === 415) return FILE_UNSUPPORTED
  return error.detail
}

/**
 * Загрузка одного или нескольких файлов одного типа. Ручка бэкенда принимает один файл за запрос,
 * поэтому файлы уходят по очереди. Отказ по одному файлу не останавливает остальные.
 *
 * Бэкенд переводит заезд из «Ждём документы» в «На проверке» уже на первом файле. Здесь это только
 * скрыто до конца загрузки; чтобы статус менялся после всех файлов, ручка должна принимать их одним
 * запросом (`docs/backend-proposals.md`, пункт 3.11).
 */
interface UploadDocumentFormProps {
  bookingId: string
  /** После каждой отправки: остались ли файлы, которые не загрузились. */
  onUnfinished: (unfinished: boolean) => void
}

export function UploadDocumentForm({ bookingId, onUnfinished }: UploadDocumentFormProps) {
  const typeId = useId()
  const filesId = useId()
  const [files, setFiles] = useState<File[]>([])
  // Сколько файлов уже отправлено; null — отправка не идёт.
  const [sent, setSent] = useState<number | null>(null)
  const [result, setResult] = useState<{ uploaded: number; failed: Problem[] } | null>(null)
  // Новый key пересоздаёт поля: тип и файлы возвращаются к начальным.
  const [formKey, setFormKey] = useState(0)
  const { mutateAsync } = useUploadDocumentMutation(bookingId)
  const refreshCheckins = useRefreshCheckins()

  const invalid: Problem[] = files.flatMap((file) => {
    const text = validateFile(file)
    return text ? [{ name: file.name, text }] : []
  })
  const problems = invalid.length > 0 ? invalid : (result?.failed ?? [])
  const sending = sent !== null

  function chooseFiles(next: File[]) {
    setFiles(next)
    setResult(null) // итог прошлой отправки к новым файлам не относится
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (files.length === 0 || invalid.length > 0 || sending) return
    const documentType = String(new FormData(event.currentTarget).get('document_type'))

    const failed: Problem[] = []
    for (const [index, file] of files.entries()) {
      setSent(index)
      try {
        await mutateAsync({ documentType, file })
      } catch (error) {
        const text = uploadErrorText(error)
        if (error instanceof ApiError && error.status === 401) {
          // Сессия истекла: остальные файлы получат тот же отказ, не отправляем их.
          failed.push(...files.slice(index).map((rest) => ({ name: rest.name, text })))
          break
        }
        failed.push({ name: file.name, text })
      }
    }
    const uploaded = files.length - failed.length
    onUnfinished(failed.length > 0) // до перечитывания карточки: форма не должна исчезнуть вместе с ошибкой
    // Карточка перечитывается один раз, после последнего файла: новый статус и плитки появляются вместе.
    if (uploaded > 0) await refreshCheckins()
    setSent(null)

    setResult(failed.length > 0 ? { uploaded, failed } : null)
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
            aria-invalid={invalid.length > 0 ? true : undefined}
            onChange={(event) => chooseFiles(Array.from(event.target.files ?? []))}
          />
        </div>
        <Button type="submit" disabled={files.length === 0 || invalid.length > 0 || sending}>
          {!sending && 'Загрузить'}
          {sending && (files.length > 1 ? `Загружаю ${sent + 1} из ${files.length}…` : 'Загружаю…')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        PDF, JPG или PNG, до 10 МБ каждый. Можно выбрать несколько файлов одного типа.
      </p>
      {problems.length > 0 && (
        <ErrorMessage>
          {result && result.uploaded > 0 && (
            <p>
              Загружено {result.uploaded} из {result.uploaded + result.failed.length}. Не загружены:
            </p>
          )}
          <ul>
            {problems.map((problem, index) => (
              <li key={index}>
                {problem.name}: {problem.text}
              </li>
            ))}
          </ul>
        </ErrorMessage>
      )}
    </form>
  )
}
