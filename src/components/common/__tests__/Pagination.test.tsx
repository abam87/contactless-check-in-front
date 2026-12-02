import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { pageItems } from '../pageItems'
import { Pagination } from '../Pagination'

function renderPagination(page: number, total: number, pageSize = 10) {
  const onChange = vi.fn()
  render(<Pagination total={total} page={page} pageSize={pageSize} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

const nav = () => within(screen.getByRole('navigation', { name: 'Страницы' }))
/** Подписи кнопок страниц по порядку, «…» — пропуск. */
const labels = () =>
  nav()
    .getAllByRole('listitem')
    .map((item) => item.textContent)

test('pageItems lists every page while there are few', () => {
  expect(pageItems(1, 1)).toEqual([1])
  expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test('pageItems keeps the first, the last and the neighbours of the current page', () => {
  expect(pageItems(1, 20)).toEqual([1, 2, 3, 'gap', 20])
  expect(pageItems(2, 20)).toEqual([1, 2, 3, 'gap', 20])
  expect(pageItems(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20])
  expect(pageItems(19, 20)).toEqual([1, 'gap', 18, 19, 20])
  expect(pageItems(20, 20)).toEqual([1, 'gap', 18, 19, 20])
})

test('pageItems shows a page instead of a gap that would hide just one', () => {
  expect(pageItems(4, 20)).toEqual([1, 2, 3, 4, 5, 'gap', 20])
  expect(pageItems(17, 20)).toEqual([1, 'gap', 16, 17, 18, 19, 20])
})

test('shows the range, the pages and marks the current one', () => {
  renderPagination(3, 95)
  expect(screen.getByText('21–30 из 95')).toBeInTheDocument()
  expect(labels()).toEqual(['', '1', '2', '3', '4', '…', '10', ''])
  expect(nav().getByRole('button', { name: 'Страница 3' })).toHaveAttribute('aria-current', 'page')
  expect(nav().getByRole('button', { name: 'Страница 4' })).not.toHaveAttribute('aria-current')
})

test('a page number, "previous" and "next" report the page to open', async () => {
  const { onChange, user } = renderPagination(3, 95)
  await user.click(nav().getByRole('button', { name: 'Страница 10' }))
  await user.click(nav().getByRole('button', { name: 'Предыдущая страница' }))
  await user.click(nav().getByRole('button', { name: 'Следующая страница' }))
  expect(onChange.mock.calls).toEqual([[10], [2], [4]])
})

test('"previous" is off on the first page and "next" on the last', () => {
  const { rerender } = render(<Pagination total={25} page={1} pageSize={10} onChange={() => {}} />)
  expect(nav().getByRole('button', { name: 'Предыдущая страница' })).toBeDisabled()
  expect(nav().getByRole('button', { name: 'Следующая страница' })).toBeEnabled()
  rerender(<Pagination total={25} page={3} pageSize={10} onChange={() => {}} />)
  expect(screen.getByText('21–25 из 25')).toBeInTheDocument()
  expect(nav().getByRole('button', { name: 'Следующая страница' })).toBeDisabled()
})

test('a single page shows only the range', () => {
  renderPagination(1, 7)
  expect(screen.getByText('1–7 из 7')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})

test('nothing is shown for an empty list', () => {
  renderPagination(1, 0)
  expect(screen.queryByRole('navigation')).toBeNull()
})
