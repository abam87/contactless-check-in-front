import { ApiError } from '@/api/client'
import { useCheckinsQuery, useStatusCounts } from '@/api/queries'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Pagination } from '@/components/common/Pagination'
import { CheckinFilters } from './CheckinFilters'
import { CheckinsTable } from './CheckinsTable'
import { StatusTabs } from './StatusTabs'
import { PAGE_SIZE, useCheckinsFilters } from './useCheckinsFilters'

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Не удалось загрузить заезды'
}

export function CheckinsPage() {
  const { filters, page, setFilter, setFilters, setPage } = useCheckinsFilters()
  const { data, error, isPlaceholderData } = useCheckinsQuery(filters)
  // Счётчик открытой вкладки берём из таблицы; остальные статусы запрашиваются первой страницей,
  // которая потом служит таблицей при открытии вкладки.
  const counts = useStatusCounts(
    filters,
    filters.status ?? 'all',
    isPlaceholderData ? undefined : data?.total,
  )

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Заезды</h1>
      <StatusTabs
        value={filters.status}
        counts={counts}
        onChange={(status) => setFilter('status', status)}
      />
      <CheckinFilters filters={filters} onChange={setFilters} />

      {error && !data && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      {/* Фоновое обновление не удалось: таблицу не убираем, с ней можно работать дальше. */}
      {error && data && (
        <ErrorMessage>
          Не удалось обновить список: {errorText(error)}. Показаны прежние данные.
        </ErrorMessage>
      )}

      {data?.items.length === 0 ? (
        <EmptyState title="Заездов не найдено">Попробуйте изменить фильтры.</EmptyState>
      ) : (
        !(error && !data) && <CheckinsTable items={data?.items} isStale={isPlaceholderData} />
      )}

      {data && (
        <Pagination total={data.total} page={page} pageSize={PAGE_SIZE} onChange={setPage} />
      )}
    </div>
  )
}
