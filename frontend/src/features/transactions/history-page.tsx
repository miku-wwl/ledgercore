import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ArrowRightLeft, ChevronDown, History } from 'lucide-react'
import { getRouteApi } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getAccounts, getTransactions, type Transaction } from '@/api/client'
import { TransactionsList } from '@/features/transactions/transactions-table'

const route = getRouteApi('/_authenticated/history')

export function HistoryPage() {
  const navigate = route.useNavigate()
  const { accountId: requestedId } = route.useSearch()
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: getAccounts,
  })
  const accounts = accountsQuery.data ?? []
  const selectedAccount =
    accounts.find((account) => account.id === requestedId) ?? accounts[0]
  const accountId = selectedAccount?.id ?? ''
  const historyQuery = useInfiniteQuery({
    queryKey: ['transactions', accountId],
    queryFn: ({ pageParam }) =>
      getTransactions(accountId, pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor || undefined,
    enabled: Boolean(accountId),
  })
  const items =
    historyQuery.data?.pages.flatMap((page) => page.items ?? []) ?? []

  function chooseAccount(id: string) {
    void navigate({
      search: id ? { accountId: id } : {},
      replace: true,
      resetScroll: false,
    })
  }

  function openTransaction(transaction: Transaction) {
    void navigate({
      to: '/accounts/$accountId',
      params: { accountId },
      search: { transaction: transaction.id },
    })
  }

  if (accountsQuery.isLoading)
    return (
      <div className='grid min-w-0 gap-5'>
        <Skeleton className='h-36' />
        <Skeleton className='grid gap-2 [&>*]:h-10' />
      </div>
    )

  return (
    <div className='grid min-w-0 gap-5'>
      <div className='flex flex-wrap items-end justify-between gap-3 space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
        <div>
          <p className='text-xs font-medium text-muted-foreground'>
            Your activity
          </p>
          <h1>Transaction history</h1>
          <p className='text-sm text-muted-foreground'>
            Review posted money movements and open a balanced journal entry.
          </p>
        </div>
        {accounts.length > 0 && (
          <label className='grid min-w-52 gap-1.5 text-sm font-medium'>
            <span>Account</span>
            <select
              className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
              aria-label='Choose account for transaction history'
              value={accountId}
              onChange={(event) => chooseAccount(event.target.value)}
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {accounts.length === 0 ? (
        <Card className='text-center [&_h3]:font-semibold [&_p]:mt-1 [&_p]:text-sm [&_p]:text-muted-foreground'>
          <CardContent>
            <div className='mx-auto mb-3 grid size-10 place-items-center rounded-md bg-muted text-muted-foreground'>
              <History size={25} />
            </div>
            <h3>Nothing to review yet</h3>
            <p>Open an account to see activity here.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className='flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 [&_small]:block [&_small]:text-xs [&_small]:text-muted-foreground'>
            <span className='grid size-9 place-items-center rounded-md bg-muted text-muted-foreground'>
              <ArrowRightLeft size={18} />
            </span>
            <span>
              <strong>{selectedAccount?.displayName}</strong>
              <small>Newest activity first · paged from PostgreSQL</small>
            </span>
            <span className='ms-auto text-xs text-muted-foreground'>
              {items.length} shown
            </span>
          </div>
          <Card className='gap-3'>
            <CardContent className='min-w-0'>
              {historyQuery.isLoading ? (
                <div className='grid gap-2 [&>*]:h-10'>
                  <Skeleton />
                  <Skeleton />
                  <Skeleton />
                </div>
              ) : historyQuery.isError ? (
                <div className='rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground'>
                  History could not be loaded. Refresh to try again.
                </div>
              ) : (
                <TransactionsList
                  key={accountId}
                  items={items}
                  filterable
                  onSelect={openTransaction}
                  emptyLabel='No transactions for this account yet.'
                />
              )}
              {historyQuery.hasNextPage && (
                <div className='flex justify-center pt-4'>
                  <Button
                    variant='outline'
                    onClick={() => historyQuery.fetchNextPage()}
                    disabled={historyQuery.isFetchingNextPage}
                  >
                    {historyQuery.isFetchingNextPage
                      ? 'Loading…'
                      : 'Load older activity'}{' '}
                    <ChevronDown size={16} />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
