import type { FormEvent } from 'react'
import type { CheckinsFilters } from '@/api/checkins'
import { useHotelsQuery } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { STATUS_OPTIONS } from './statuses'
import type { FilterName } from './useCheckinsFilters'

interface CheckinFiltersProps {
  filters: CheckinsFilters
  onChange: (patch: Partial<Record<FilterName, string>>) => void
}

/** Все три фильтра, которые умеет `GET /checkins`: статус, отель, телефон. */
export function CheckinFilters({ filters, onChange }: CheckinFiltersProps) {
  const { data: hotels, isPending: hotelsPending } = useHotelsQuery()
  const hotelId = filters.hotelId ?? ''
  const phone = filters.guestPhone ?? ''
  const hasDirectory = Boolean(hotels && hotels.length > 0)
  // Справочника нет (ручка не готова или не ответила): отель всё равно можно отфильтровать по id.
  const hotelById = !hotelsPending && !hasDirectory

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const patch: Partial<Record<FilterName, string>> = {
      phone: String(form.get('phone') ?? '').trim(),
    }
    if (hotelById) patch.hotel = String(form.get('hotel') ?? '').trim()
    onChange(patch)
  }

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="filter-status">Статус</Label>
        <NativeSelect
          id="filter-status"
          value={filters.status ?? ''}
          onChange={(event) => onChange({ status: event.target.value })}
        >
          {STATUS_OPTIONS.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {hasDirectory && (
        <div className="grid gap-1.5">
          <Label htmlFor="filter-hotel">Отель</Label>
          <NativeSelect
            id="filter-hotel"
            value={hotelId}
            onChange={(event) => onChange({ hotel: event.target.value })}
          >
            <NativeSelectOption value="">Все отели</NativeSelectOption>
            {hotels?.map((hotel) => (
              <NativeSelectOption key={hotel.id} value={hotel.id}>
                {hotel.name}
              </NativeSelectOption>
            ))}
            {/* Отель из адресной строки, которого нет в справочнике: иначе селект покажет «Все отели» при включённом фильтре. */}
            {hotelId && !hotels?.some((hotel) => hotel.id === hotelId) && (
              <NativeSelectOption value={hotelId}>{hotelId}</NativeSelectOption>
            )}
          </NativeSelect>
        </div>
      )}

      {/* key: поля перечитывают значения из адреса при переходах «назад / вперёд». */}
      <form
        key={`${phone}|${hotelId}`}
        onSubmit={submitSearch}
        className="flex flex-wrap items-end gap-4"
      >
        {hotelById && (
          <div className="grid gap-1.5">
            <Label htmlFor="filter-hotel-id">ID отеля</Label>
            <Input
              id="filter-hotel-id"
              name="hotel"
              type="search"
              autoComplete="off"
              defaultValue={hotelId}
              placeholder="Например, 12"
              className="w-36"
            />
          </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="filter-phone">Телефон</Label>
          <Input
            id="filter-phone"
            name="phone"
            type="search"
            inputMode="tel"
            autoComplete="off"
            defaultValue={phone}
            placeholder="+79991234567"
            className="w-48"
          />
        </div>
        <Button type="submit" variant="outline">
          Найти
        </Button>
      </form>
    </div>
  )
}
