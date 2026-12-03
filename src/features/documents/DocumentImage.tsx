import { useState } from 'react'
import type { CheckinDocument } from '@/api/types'
import { Button } from '@/components/ui/button'

/**
 * Картинка документа в просмотре, с поворотом и масштабом. Размеры считаются от области просмотра
 * (контейнерные единицы `cqw`/`cqh`), поэтому родитель должен быть контейнером `@container-[size]`.
 */
export function DocumentImage({
  document,
  angle,
  zoom,
  onRetry,
}: {
  document: CheckinDocument
  angle: number
  zoom: number
  /** Взять свежую ссылку на файл: нынешняя могла устареть. */
  onRetry: () => void
}) {
  const [broken, setBroken] = useState(false)
  // Ширина к высоте самой картинки; настоящее значение известно после загрузки.
  const [aspect, setAspect] = useState(4 / 3)

  if (broken) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground">Просмотр недоступен</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setBroken(false) // картинка грузится заново, даже если ссылка осталась прежней
            onRetry()
          }}
        >
          Попробовать снова
        </Button>
      </div>
    )
  }

  // Поворот через transform не меняет место, которое картинка занимает в вёрстке: повёрнутая на 90°
  // она вылезала бы за область, и до обрезанного края нельзя было бы докрутить. Поэтому рамка получает
  // размеры уже повёрнутой картинки (вписанной в область и умноженной на масштаб), а картинка
  // ставится в её центр.
  const sideways = Math.abs(angle / 90) % 2 === 1
  const ratio = sideways ? 1 / aspect : aspect // ширина к высоте того, что видно на экране
  const width = `calc(min(100cqw - 2rem, (100cqh - 2rem) * ${ratio}) * ${zoom})`
  const height = `calc(min(100cqh - 2rem, (100cqw - 2rem) / ${ratio}) * ${zoom})`

  return (
    <div className="flex min-h-full w-max min-w-full p-4">
      <div className="relative m-auto shrink-0" style={{ width, height }}>
        <img
          src={document.s3_link}
          alt={document.filename}
          className="absolute top-1/2 left-1/2 max-w-none"
          style={{
            width: sideways ? height : width,
            transform: `translate(-50%, -50%) rotate(${angle}deg)`,
          }}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget
            if (naturalWidth && naturalHeight) setAspect(naturalWidth / naturalHeight)
          }}
          onError={() => setBroken(true)}
        />
      </div>
    </div>
  )
}
