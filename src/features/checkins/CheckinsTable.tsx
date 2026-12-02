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
import { formatDate, formatTime, relativeDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusBadge } from './StatusBadge'

const COLUMNS = ['Гость', 'Отель', 'Заезд', 'Выезд', 'Статус']
const SKELETON_ROWS = 5

interface CheckinsTableProps {
  items: CheckinOut[] | undefined
  /** Показаны данные прошлой выборки, новая ещё грузится. */
  isStale?: boolean
}

export function CheckinsTable({ items, isStale = false }: CheckinsTableProps) {
  const hotelName = useHotelName()

  return (
    <div className="rounded-lg border bg-card">
      {/* aria-busy: пока первой страницы нет, в таблице строки-заглушки. */}
      <Table aria-busy={!items} className={cn('transition-opacity', isStale && 'opacity-60')}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
            <TableHead>
              <span className="sr-only">Действие</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items
            ? items.map((checkin) => (
                <TableRow key={checkin.booking_id}>
                  {/* Имя и отель переносятся по словам, чтобы на узком экране таблица не уезжала за край. */}
                  <TableCell className="whitespace-normal">
                    <Link
                      href={`/checkins/${checkin.booking_id}`}
                      className="font-semibold text-foreground"
                    >
                      {checkin.guest_name}
                    </Link>
                    <span className="block text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                      {checkin.guest_phone}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">{hotelName(checkin.hotel_id)}</TableCell>
                  <TableCell className="tabular-nums">
                    <span className="font-medium">{formatDate(checkin.check_in)}</span>{' '}
                    {formatTime(checkin.check_in)}
                    <span className="block text-sm text-muted-foreground">
                      {relativeDay(checkin.check_in)}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatDate(checkin.check_out)} {formatTime(checkin.check_out)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={checkin.status} />
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/checkins/${checkin.booking_id}`}
                      aria-label={`Открыть: ${checkin.guest_name}`}
                      className="font-semibold"
                    >
                      Открыть →
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            : Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <TableRow key={row} className="hover:bg-transparent">
                  {[...COLUMNS, ''].map((column) => (
                    <TableCell key={column}>
                      <Skeleton className="h-6 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  )
}
