import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  BadgeCheck,
  BookOpenText,
  ChevronDown,
  CircleCheck,
  Scale,
  ShieldCheck,
} from 'lucide-react'
import { getRouteApi } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getAccount,
  getReconciliation,
  getTransactionDetail,
  getTransactions,
} from '@/api/client'
import { formatNzd } from '@/lib/money'
import { TransactionsList } from '@/features/transactions/transactions-table'

const route = getRouteApi('/_authenticated/accounts/$accountId')

export function AccountPage() {
  const { accountId } = route.useParams()
  const { transaction: transactionId } = route.useSearch()
  const navigate = route.useNavigate()
  const accountQuery = useQuery({
    queryKey: ['account', accountId],
    queryFn: () => getAccount(accountId),
    enabled: Boolean(accountId),
  })
  const historyQuery = useInfiniteQuery({
    queryKey: ['transactions', accountId],
    queryFn: ({ pageParam }) =>
      getTransactions(accountId, pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor || undefined,
    enabled: Boolean(accountId),
  })
  const reconciliationQuery = useQuery({
    queryKey: ['reconciliation', accountId],
    queryFn: () => getReconciliation(accountId),
    enabled: Boolean(accountId),
  })
  const detailQuery = useQuery({
    queryKey: ['transaction-detail', accountId, transactionId],
    queryFn: () => getTransactionDetail(accountId, transactionId!),
    enabled: Boolean(accountId && transactionId),
  })
  const items =
    historyQuery.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const account = accountQuery.data

  function closeDetail(open: boolean) {
    if (open) return
    void navigate({ search: {}, replace: true, resetScroll: false })
  }

  if (accountQuery.isLoading)
    return (
      <div className='grid min-w-0 gap-5'>
        <Skeleton className='h-36' />
        <Skeleton className='grid gap-2 [&>*]:h-10' />
      </div>
    )
  if (accountQuery.isError || !account)
    return (
      <div className='grid min-w-0 gap-5'>
        <div className='space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
          <p className='text-xs font-medium text-muted-foreground'>
            Account unavailable
          </p>
          <h1>We could not find this account.</h1>
          <p className='text-sm text-muted-foreground'>
            It may have been removed, or it may belong to another customer.
          </p>
        </div>
      </div>
    )

  return (
    <div className='grid min-w-0 gap-5'>
      <div className='flex flex-wrap items-end justify-between gap-3 space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
        <div>
          <p className='text-xs font-medium text-muted-foreground'>
            Account details · NZD
          </p>
          <h1>{account.displayName}</h1>
          <p className='text-sm text-muted-foreground'>
            Your account view combines a current balance with its immutable
            transaction history.
          </p>
        </div>
        <Badge variant='outline' className='gap-1.5'>
          <span className='size-1.5 rounded-full bg-current' /> {account.status}
        </Badge>
      </div>
      <section className='grid gap-4 md:grid-cols-2'>
        <Card className='justify-center'>
          <CardContent>
            <p className='text-sm text-muted-foreground'>Current balance</p>
            <p className='mt-1 text-3xl font-bold tracking-tight tabular-nums'>
              {formatNzd(account.balance)}
            </p>
            <div className='mt-4 flex flex-wrap items-center gap-x-2 border-t pt-4 text-xs text-muted-foreground'>
              <span>Account reference</span>
              <code>
                {account.id.slice(0, 8).toUpperCase()} ····{' '}
                {account.id.slice(-4).toUpperCase()}
              </code>
            </div>
          </CardContent>
        </Card>
        <Card className='gap-3'>
          <CardHeader>
            <div className='mb-1 text-muted-foreground'>
              <Scale size={18} />
            </div>
            <CardDescription>Balance integrity</CardDescription>
            <CardTitle>Ledger reconciliation</CardTitle>
          </CardHeader>
          <CardContent>
            {reconciliationQuery.isLoading ? (
              <Skeleton className='h-12' />
            ) : reconciliationQuery.isError ? (
              <p className='text-sm text-muted-foreground'>
                Reconciliation is unavailable right now.
              </p>
            ) : (
              <>
                <div className='flex items-center gap-2 text-sm font-medium'>
                  {reconciliationQuery.data?.matches ? (
                    <CircleCheck size={17} />
                  ) : (
                    <BadgeCheck size={17} />
                  )}
                  <span>
                    {reconciliationQuery.data?.matches
                      ? 'Ledger and projection match'
                      : 'Balance mismatch detected'}
                  </span>
                </div>
                <div className='mt-4 grid grid-cols-2 gap-3 text-xs text-muted-foreground [&_strong]:mt-1 [&_strong]:block [&_strong]:text-sm [&_strong]:text-foreground'>
                  <span>
                    Ledger source
                    <strong>
                      {formatNzd(
                        reconciliationQuery.data?.authoritativeLedgerBalance
                      )}
                    </strong>
                  </span>
                  <span>
                    Fast view
                    <strong>
                      {formatNzd(reconciliationQuery.data?.projectedBalance)}
                    </strong>
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      <section className='grid min-w-0 gap-3'>
        <div className='flex flex-wrap items-end justify-between gap-3 [&_h2]:text-lg [&_h2]:font-semibold'>
          <div>
            <p className='text-xs font-medium text-muted-foreground'>
              Posted activity
            </p>
            <h2>Transaction history</h2>
          </div>
          <span className='text-sm text-muted-foreground'>Newest first</span>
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
                items={items}
                onSelect={(item) =>
                  void navigate({
                    search: { transaction: item.id },
                    resetScroll: false,
                  })
                }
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
      </section>

      <Card className='gap-4'>
        <CardHeader>
          <div className='text-muted-foreground'>
            <BookOpenText size={20} />
          </div>
          <div>
            <p className='text-xs font-medium text-muted-foreground'>
              A closer look
            </p>
            <CardTitle>What a posted transfer means</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            A successful transfer produces one journal entry with a debit and a
            credit. The UI labels money in and out for everyday understanding;
            the ledger labels the accounting side of each posting.
          </p>
          <div className='grid gap-2 text-sm text-muted-foreground'>
            <span>
              <ShieldCheck size={16} /> Authoritative postings
            </span>
            <span className='flex items-center gap-2' aria-hidden='true' />
            <span>
              <Scale size={16} /> Rebuilt balance view
            </span>
          </div>
        </CardContent>
      </Card>

      <Dialog open={Boolean(transactionId)} onOpenChange={closeDetail}>
        <DialogContent className='sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>Transfer record</DialogTitle>
            <DialogDescription>
              Posted transaction · {account.displayName}
            </DialogDescription>
          </DialogHeader>
          {detailQuery.isLoading && (
            <div className='grid gap-2 [&>*]:h-10'>
              <Skeleton />
              <Skeleton />
            </div>
          )}
          {detailQuery.isError && (
            <p className='text-sm text-muted-foreground'>
              This transaction could not be opened.
            </p>
          )}
          {detailQuery.data && (
            <>
              <div className='text-2xl font-bold tabular-nums'>
                <span>
                  {detailQuery.data.direction === 'INCOMING'
                    ? 'Received'
                    : 'Sent'}
                </span>
                <strong>{formatNzd(detailQuery.data.amount)}</strong>
                <small>
                  {new Date(detailQuery.data.createdAt).toLocaleString('en-NZ')}
                </small>
              </div>
              <Separator />
              <div className='grid divide-y rounded-md border px-3'>
                <p className='text-xs font-medium text-muted-foreground'>
                  Balanced journal entry
                </p>
                {(detailQuery.data.postings ?? []).map((posting, index) => (
                  <div
                    className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2 text-sm [&_small]:block [&_small]:text-muted-foreground'
                    key={`${posting.account}-${posting.side}-${index}`}
                  >
                    <span>{posting.account}</span>
                    <Badge variant='outline'>{posting.side}</Badge>
                    <strong>{formatNzd(posting.amount)}</strong>
                  </div>
                ))}
              </div>
              <p className='rounded-md bg-muted/50 p-3 text-sm text-muted-foreground'>
                {detailQuery.data.accountingExplanation}
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
