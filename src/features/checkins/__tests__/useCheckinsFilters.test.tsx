import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { PAGE_SIZE } from '@/api/checkins'
import { useCheckinsFilters } from '../useCheckinsFilters'

function setup(route: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
  )
  return renderHook(() => ({ ...useCheckinsFilters(), search: useLocation().search }), { wrapper })
}

test('defaults to on_moderation when status param is absent', () => {
  const { result } = setup('/checkins')
  expect(result.current.filters).toEqual({
    status: 'checkin_on_moderation',
    hotelId: undefined,
    guestPhone: undefined,
    limit: PAGE_SIZE,
    offset: 0,
  })
  expect(result.current.tab).toBe('checkin_on_moderation')
  expect(result.current.page).toBe(1)
})

test('empty status param means all', () => {
  const { result } = setup('/checkins?status=')
  expect(result.current.tab).toBe('all')
  expect(result.current.filters.status).toBeUndefined()
})

test('unknown status falls back to the default', () => {
  const { result } = setup('/checkins?status=hacked')
  expect(result.current.filters.status).toBe('checkin_on_moderation')
})

test('reads hotel, phone and page from the url', () => {
  const { result } = setup('/checkins?status=checkin_accepted&hotel=1&phone=%2B79991234567&page=3')
  expect(result.current.filters).toMatchObject({
    status: 'checkin_accepted',
    hotelId: '1',
    guestPhone: '+79991234567',
    offset: PAGE_SIZE * 2,
  })
  expect(result.current.page).toBe(3)
})

test.each(['0', '-2', 'abc', '1.5'])('broken page "%s" becomes page 1', (page) => {
  const { result } = setup(`/checkins?page=${page}`)
  expect(result.current.page).toBe(1)
  expect(result.current.filters.offset).toBe(0)
})

test('setSearch writes the url and resets the page', () => {
  const { result } = setup('/checkins?page=3')
  act(() => result.current.setSearch({ hotel: '1', phone: '' }))
  expect(result.current.filters.hotelId).toBe('1')
  expect(result.current.page).toBe(1)
  expect(result.current.search).toBe('?hotel=1')
})

test('choosing "all" keeps an explicit empty status, clearing other filters removes them', () => {
  const { result } = setup('/checkins?hotel=1&phone=123')
  act(() => result.current.setTab('all'))
  expect(result.current.filters.status).toBeUndefined()
  act(() => result.current.setSearch({ phone: '', hotel: '' }))
  expect(result.current.search).toBe('?status=')
})

test('setTab writes the status and resets the page', () => {
  const { result } = setup('/checkins?status=&page=2')
  act(() => result.current.setTab('checkin_rejected'))
  expect(result.current.search).toBe('?status=checkin_rejected')
})

test('setPage keeps filters; page 1 is not written to the url', () => {
  const { result } = setup('/checkins?status=checkin_accepted')
  act(() => result.current.setPage(2))
  expect(result.current.search).toBe('?status=checkin_accepted&page=2')
  act(() => result.current.setPage(1))
  expect(result.current.search).toBe('?status=checkin_accepted')
})

test('setSearch without a hotel leaves the hotel filter as it is', () => {
  // Так форма сообщает, что списка отелей в ней нет (справочник не загрузился).
  const { result } = setup('/checkins?hotel=1')
  act(() => result.current.setSearch({ phone: '123' }))
  expect(result.current.search).toBe('?hotel=1&phone=123')
})
