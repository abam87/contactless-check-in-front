import { useSearchParams } from 'react-router-dom'
import { PAGE_SIZE, type CheckinsFilters } from '@/api/checkins'
import { isCheckinStatus, type StatusTab } from './statuses'

const DEFAULT_TAB: StatusTab = 'checkin_on_moderation'

/** То, что задаёт форма поиска. Отель `undefined` — списка отелей в форме нет, фильтр по отелю не трогаем. */
export interface CheckinsSearch {
  hotel?: string
  phone: string
}

/** Нет параметра — вкладка по умолчанию; пустой `status=` — «Все»; мусор в адресе — тоже по умолчанию. */
function parseTab(raw: string | null): StatusTab {
  if (raw === '') return 'all'
  return raw !== null && isCheckinStatus(raw) ? raw : DEFAULT_TAB
}

function parsePage(raw: string | null): number {
  return raw !== null && /^[1-9]\d*$/.test(raw) ? Number(raw) : 1
}

/** Пустое значение убирает параметр из адреса. */
function setOrDelete(params: URLSearchParams, name: string, value: string) {
  if (value) params.set(name, value)
  else params.delete(name)
}

/** Вкладка, фильтры и страница списка живут в адресной строке: ссылкой можно поделиться, «назад» возвращает выборку. */
export function useCheckinsFilters() {
  const [params, setParams] = useSearchParams()

  const tab = parseTab(params.get('status'))
  const page = parsePage(params.get('page'))
  const filters: CheckinsFilters = {
    status: tab === 'all' ? undefined : tab,
    hotelId: params.get('hotel') || undefined,
    guestPhone: params.get('phone') || undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  }

  /** Любой переход списка — правка текущего адреса, остальные параметры сохраняются. */
  function updateParams(change: (next: URLSearchParams) => void) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      change(next)
      return next
    })
  }

  function setTab(nextTab: StatusTab) {
    updateParams((next) => {
      // «Все» пишется пустым `status=`: без параметра вернулась бы вкладка по умолчанию.
      next.set('status', nextTab === 'all' ? '' : nextTab)
      next.delete('page') // новая выборка начинается с первой страницы
    })
  }

  function setSearch({ hotel, phone }: CheckinsSearch) {
    updateParams((next) => {
      if (hotel !== undefined) setOrDelete(next, 'hotel', hotel)
      setOrDelete(next, 'phone', phone)
      next.delete('page')
    })
  }

  function setPage(nextPage: number) {
    updateParams((next) => setOrDelete(next, 'page', nextPage > 1 ? String(nextPage) : ''))
  }

  return { filters, tab, page, setTab, setSearch, setPage }
}
