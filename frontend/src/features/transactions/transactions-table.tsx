import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from 'lucide-react'
import type { Transaction } from '@/api/client'
import {
  DataTableColumnHeader,
  DataTableToolbar,
} from '@/components/data-table'
import { DataTableRows } from '@/components/data-table/rows'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatTransactionAmount } from '@/lib/money'

const dateFormat = new Intl.DateTimeFormat('en-NZ', { dateStyle: 'medium' })

export function TransactionsList({
  items,
  onSelect,
  filterable = false,
  emptyLabel = 'No transactions yet.',
}: {
  items: Transaction[]
  onSelect?: (item: Transaction) => void
  filterable?: boolean
  emptyLabel?: string
}) {
  const [search, setSearch] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const columns = useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        accessorKey: 'counterparty',
        enableHiding: false,
        header: ({ column }) =>
          filterable ? (
            <DataTableColumnHeader column={column} title='Counterparty' />
          ) : (
            'Counterparty'
          ),
        cell: ({ row: { original: item } }) => (
          <div className='flex items-center gap-2'>
            <span className='grid size-7 place-items-center rounded-md bg-muted text-muted-foreground'>
              {item.direction === 'INCOMING' ? (
                <ArrowDownLeft size={15} />
              ) : (
                <ArrowUpRight size={15} />
              )}
            </span>
            <span className='font-medium'>
              {item.counterparty || 'Internal transfer'}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'direction',
        enableSorting: false,
        header: 'Direction',
        cell: ({ row }) => (
          <Badge variant='outline'>
            {row.original.direction === 'INCOMING' ? 'Credit' : 'Debit'}
          </Badge>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) =>
          filterable ? (
            <DataTableColumnHeader column={column} title='Posted' />
          ) : (
            'Posted'
          ),
        cell: ({ row }) => dateFormat.format(new Date(row.original.createdAt)),
      },
      {
        accessorKey: 'amount',
        enableSorting: false,
        header: 'Amount',
        cell: ({ row }) => (
          <span className='font-medium tabular-nums'>
            {formatTransactionAmount(
              row.original.amount,
              row.original.direction
            )}
          </span>
        ),
      },
      ...(onSelect
        ? [
            {
              id: 'detail',
              enableHiding: false,
              header: () => <span className='sr-only'>Details</span>,
              cell: ({ row: { original: item } }) => (
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-8'
                  onClick={() => onSelect(item)}
                  aria-label={
                    (item.direction === 'INCOMING' ? 'Incoming' : 'Outgoing') +
                    ' ' +
                    item.amount +
                    ' NZD with ' +
                    (item.counterparty || 'Internal transfer')
                  }
                >
                  <ChevronRight />
                </Button>
              ),
            } satisfies ColumnDef<Transaction>,
          ]
        : []),
    ],
    [filterable, onSelect]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: items,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { globalFilter: search, sorting },
    onGlobalFilterChange: setSearch,
    onSortingChange: setSorting,
  })

  return (
    <div className='space-y-3'>
      {filterable && items.length > 0 && (
        <>
          <DataTableToolbar
            table={table}
            searchPlaceholder='Filter loaded transactions…'
          />
          <p className='text-xs text-muted-foreground'>
            Filters and sorting apply to loaded entries. Load older entries from
            the server to extend the list.
          </p>
        </>
      )}
      <DataTableRows
        table={table}
        label='Posted transactions'
        empty={
          items.length ? 'No loaded entries match the filter.' : emptyLabel
        }
      />
    </div>
  )
}
