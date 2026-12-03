import type { FormEvent } from 'react'
import type { CheckinsFilters } from '@/api/checkins'
import { useHotelsQuery } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { CheckinsSearch } from './useCheckinsFilters'

interface CheckinFiltersProps {
  filters: CheckinsFilters
  onSearch: (search: CheckinsSearch) => void
}

/**
 * Отель и телефон в одной форме: поиск запускает только «Найти» (или Enter в поле), выбор отеля сам ничего
 * не ищет. Третий фильтр API, статус, вынесен во вкладки (`StatusTabs`).
 */
export function CheckinFilters({ filters, onSearch }: CheckinFiltersProps) {
  const { data: hotels = [] } = useHotelsQuery()
  const hotelId = filters.hotelId ?? ''
  const phone = filters.guestPhone ?? ''
  // Отель из адресной строки, которого нет в справочнике (или справочник не загрузился): показываем его id,
  // иначе список был бы отфильтрован без видимой причины и без способа снять фильтр.
  const unknownHotel = hotelId !== '' && !hotels.some((hotel) => hotel.hotel_id === hotelId)
  const showHotel = hotels.length > 0 || unknownHotel

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSearch({
      // Без списка отелей поля `hotel` в форме нет: тогда фильтр по отелю не трогаем.
      hotel: showHotel ? String(form.get('hotel') ?? '') : undefined,
      phone: String(form.get('phone') ?? '').trim(),
    })
  }

  return (
    // key: поля берут начальные значения из адреса; при «назад / вперёд» форма создаётся заново с актуальными.
    <form
      key={`${phone}|${hotelId}`}
      onSubmit={submitSearch}
      className="flex flex-wrap items-end gap-4 rounded-xl border bg-card px-5 py-4"
    >
      {showHotel && (
        <div className="grid gap-1.5">
          <Label htmlFor="filter-hotel">Отель</Label>
          {/* key: когда догрузился справочник, список создаётся заново и выбирает отель из адреса.
              Форму при этом не трогаем: уже набранный телефон остаётся. */}
          <NativeSelect key={hotels.length} id="filter-hotel" name="hotel" defaultValue={hotelId}>
            <NativeSelectOption value="">Все отели</NativeSelectOption>
            {hotels.map((hotel) => (
              <NativeSelectOption key={hotel.hotel_id} value={hotel.hotel_id}>
                {hotel.name}
              </NativeSelectOption>
            ))}
            {unknownHotel && <NativeSelectOption value={hotelId}>{hotelId}</NativeSelectOption>}
          </NativeSelect>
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
          className="w-52"
        />
      </div>
      <Button type="submit">Найти</Button>
    </form>
  )
}
