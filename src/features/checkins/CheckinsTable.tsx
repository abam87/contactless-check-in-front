import type { MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHotelName } from '@/api/queries'
import type { CheckinOut } from '@/api/types'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusBadge } from './StatusBadge'

const COLUMNS = ['Гость', 'Телефон', 'Отель', 'Заезд', 'Выезд', 'Статус']
const SKELETON_ROWS = 5

interface CheckinsTableProps {
  items: CheckinOut[] | undefined
  /** Показаны данные прошлой выборки, новая ещё грузится. */
  isStale?: boolean
}

export function CheckinsTable({ items, isStale = false }: CheckinsTableProps) {
  const navigate = useNavigate()
  const hotelName = useHotelName()

  function openCheckin(event: MouseEvent, bookingId: string) {
    // Клик по ссылке в строке обрабатывает сама ссылка; выделение текста мышью не должно открывать карточку.
    if ((event.target as HTMLElement).closest('a') || window.getSelection()?.toString()) return
    navigate(`/checkins/${bookingId}`)
  }

  return (
    <div className="rounded-lg border bg-card">
      <Table className={cn('transition-opacity', isStale && 'opacity-60')}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody data-testid={items ? undefined : 'checkins-skeleton'}>
          {items
            ? items.map((checkin) => (
                <TableRow
                  key={checkin.booking_id}
                  className="cursor-pointer hover:bg-muted"
                  onClick={(event) => openCheckin(event, checkin.booking_id)}
                >
                  <TableCell className="font-medium">
                    <Link href={`/checkins/${checkin.booking_id}`} className="text-foreground">
                      {checkin.guest_name}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums">{checkin.guest_phone}</TableCell>
                  <TableCell>{hotelName(checkin.hotel_id)}</TableCell>
                  <TableCell className="tabular-nums">{formatDateTime(checkin.check_in)}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatDateTime(checkin.check_out)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={checkin.status} />
                  </TableCell>
                </TableRow>
              ))
            : Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <TableRow key={row} className="hover:bg-transparent">
                  {COLUMNS.map((column) => (
                    <TableCell key={column}>
                      <Skeleton className="h-5 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  )
}
