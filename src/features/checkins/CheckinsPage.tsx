import { PAGE_SIZE } from '@/api/checkins'
import { ApiError } from '@/api/client'
import { useCheckinsQuery } from '@/api/queries'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Pagination } from '@/components/common/Pagination'
import { CheckinFilters } from './CheckinFilters'
import { CheckinsTable } from './CheckinsTable'
import { StatusTabs } from './StatusTabs'
import { useCheckinsFilters } from './useCheckinsFilters'
import { useStatusCounts } from './useStatusCounts'

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Не удалось загрузить заезды'
}

export function CheckinsPage() {
  const { filters, tab, page, setTab, setSearch, setPage } = useCheckinsFilters()
  const { data, error, isPlaceholderData } = useCheckinsQuery(filters)
  const counts = useStatusCounts(filters, tab, isPlaceholderData ? undefined : data?.total)
  // Список не загрузился ни разу: показать нечего, кроме ошибки.
  const failed = Boolean(error) && !data
  // Фоновое обновление не удалось: таблицу не убираем, с ней можно работать дальше.
  const refreshFailed = Boolean(error) && Boolean(data)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-brand-dark">Заезды</h1>
        <p className="text-muted-foreground">
          Проверьте документы гостей и примите решение о заселении
        </p>
      </div>
      <StatusTabs value={tab} counts={counts} onChange={setTab} />
      <CheckinFilters filters={filters} onSearch={setSearch} />

      {failed && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      {refreshFailed && (
        <ErrorMessage>
          Не удалось обновить список: {errorText(error)}. Показаны прежние данные.
        </ErrorMessage>
      )}

      {data?.items.length === 0 ? (
        <EmptyState title="Заездов не найдено">Попробуйте изменить фильтры.</EmptyState>
      ) : (
        !failed && <CheckinsTable items={data?.items} isStale={isPlaceholderData} />
      )}

      {data && (
        <Pagination total={data.total} page={page} pageSize={PAGE_SIZE} onChange={setPage} />
      )}
    </div>
  )
}
