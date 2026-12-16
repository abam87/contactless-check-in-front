import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { onModeration } from '@/test/fixtures/checkins'
import { DocumentViewer } from '../DocumentViewer'

// У заезда три документа: jpeg (паспорт), png (миграционная карта), pdf (виза).
const [jpeg, , pdf] = onModeration.documents

interface Options {
  index?: number
  checkin?: typeof onModeration
  onAccept?: () => void
  onReject?: () => void
  onRetry?: () => void
}

function Harness({ index: initial = 0, checkin = onModeration, ...rest }: Options) {
  const [index, setIndex] = useState<number | null>(initial)
  return (
    <>
      <output>{index === null ? 'закрыт' : `открыт ${index}`}</output>
      <DocumentViewer
        checkin={checkin}
        index={index}
        onIndexChange={setIndex}
        onRetry={rest.onRetry ?? (() => {})}
        onAccept={rest.onAccept}
        onReject={rest.onReject}
      />
    </>
  )
}

function renderViewer(options: Options = {}) {
  const view = render(<Harness {...options} />)
  return { user: userEvent.setup(), ...view }
}

const dialog = () => screen.getByRole('dialog')
const button = (name: string) => within(dialog()).getByRole('button', { name })
const image = () => within(dialog()).getByRole('img')

test('shows the image by its link next to the booking data', () => {
  renderViewer()
  expect(image()).toHaveAttribute('src', jpeg.s3_link)
  expect(image()).toHaveAttribute('alt', 'passport.jpg')
  const data = within(dialog())
  expect(data.getByText('Борис Проверка')).toBeInTheDocument()
  expect(data.getByText('+79991234567')).toBeInTheDocument()
  expect(data.getByText('21.11.2026 14:00')).toBeInTheDocument()
  expect(data.getByText('Гости').nextElementSibling).toHaveTextContent(/^3$/)
  expect(data.getByText('Дети').nextElementSibling).toHaveTextContent(/^1$/)
  expect(data.getByText('Паспорт')).toBeInTheDocument()
  expect(data.getByText('passport.jpg')).toBeInTheDocument()
  expect(data.getByText('1 из 3')).toBeInTheDocument()
})

test('buttons move between documents and are off at the ends', async () => {
  const { user } = renderViewer()
  expect(button('Предыдущий документ')).toBeDisabled()

  await user.click(button('Следующий документ'))
  expect(within(dialog()).getByText('2 из 3')).toBeInTheDocument()
  expect(image()).toHaveAttribute('alt', 'visa.png')

  await user.click(button('Следующий документ'))
  expect(within(dialog()).getByText('3 из 3')).toBeInTheDocument()
  expect(button('Следующий документ')).toBeDisabled()

  await user.click(button('Предыдущий документ'))
  expect(within(dialog()).getByText('2 из 3')).toBeInTheDocument()
})

test('rotate and zoom change the image and start over on another document', async () => {
  const { user } = renderViewer()
  await user.click(button('Повернуть вправо'))
  expect(image().style.transform).toContain('rotate(90deg)')
  await user.click(button('Повернуть влево'))
  await user.click(button('Повернуть влево'))
  expect(image().style.transform).toContain('rotate(-90deg)')

  expect(button('Уменьшить')).toBeDisabled()
  await user.click(button('Увеличить'))
  expect(within(dialog()).getByText('150 %')).toBeInTheDocument()

  await user.click(button('Следующий документ'))
  expect(image().style.transform).toContain('rotate(0deg)')
  expect(within(dialog()).getByText('100 %')).toBeInTheDocument()
})

test('rotation survives a re-read of the card with new links', async () => {
  const { user, rerender } = renderViewer()
  await user.click(button('Повернуть вправо'))
  const reread = {
    ...onModeration,
    documents: onModeration.documents.map((document) => ({
      ...document,
      s3_link: `${document.s3_link}?signature=new`,
    })),
  }
  rerender(<Harness checkin={reread} />)
  expect(image()).toHaveAttribute('src', `${jpeg.s3_link}?signature=new`)
  expect(image().style.transform).toContain('rotate(90deg)')
})

test('a PDF opens in a frame without rotate and zoom', () => {
  renderViewer({ index: 2 })
  const frame = within(dialog()).getByTitle('registration.pdf')
  expect(frame.tagName).toBe('IFRAME')
  expect(frame).toHaveAttribute('src', pdf.s3_link)
  expect(within(dialog()).queryByRole('button', { name: 'Повернуть вправо' })).toBeNull()
  expect(within(dialog()).queryByRole('button', { name: 'Увеличить' })).toBeNull()
  expect(within(dialog()).queryByRole('link')).toBeNull()
})

test('an image that did not load says so and offers to try again', async () => {
  const onRetry = vi.fn()
  const { user } = renderViewer({ onRetry })
  fireEvent.error(image())
  expect(within(dialog()).getByText('Просмотр недоступен')).toBeInTheDocument()
  expect(within(dialog()).queryByRole('link')).toBeNull()
  expect(onRetry).not.toHaveBeenCalled()

  await user.click(button('Попробовать снова'))
  expect(onRetry).toHaveBeenCalledOnce()
  // Картинка грузится заново, даже если ссылка осталась прежней.
  expect(image()).toHaveAttribute('src', jpeg.s3_link)
})

test('a PDF has "try again" too, because the frame does not report a failure', async () => {
  const onRetry = vi.fn()
  const { user } = renderViewer({ index: 2, onRetry })
  await user.click(button('Попробовать снова'))
  expect(onRetry).toHaveBeenCalledOnce()
})

test('decision buttons close the viewer and hand the decision over', async () => {
  const onAccept = vi.fn()
  const onReject = vi.fn()
  const { user } = renderViewer({ onAccept, onReject })
  await user.click(button('Принять'))
  expect(screen.getByText('закрыт')).toBeInTheDocument()
  await waitFor(() => expect(onAccept).toHaveBeenCalledOnce())
  expect(onReject).not.toHaveBeenCalled()
})

test('reject closes the viewer and hands the decision over', async () => {
  const onReject = vi.fn()
  const { user } = renderViewer({ onAccept: vi.fn(), onReject })
  await user.click(button('Отклонить'))
  expect(screen.getByText('закрыт')).toBeInTheDocument()
  await waitFor(() => expect(onReject).toHaveBeenCalledOnce())
})

test('without decision handlers there are no decision buttons', () => {
  renderViewer()
  expect(within(dialog()).queryByRole('button', { name: 'Принять' })).toBeNull()
  expect(within(dialog()).queryByRole('button', { name: 'Отклонить' })).toBeNull()
})

test('closing the dialog reports it', async () => {
  const { user } = renderViewer()
  await user.keyboard('{Escape}')
  expect(screen.getByText('закрыт')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the close button is named in Russian and closes the viewer', async () => {
  const { user } = renderViewer()
  await user.click(button('Закрыть'))
  expect(screen.getByText('закрыт')).toBeInTheDocument()
})
