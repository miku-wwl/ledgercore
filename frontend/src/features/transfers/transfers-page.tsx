import { useCustomer } from '@/features/auth/customer'
import { useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  CircleHelp,
  KeyRound,
  ShieldCheck,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getTransferAccounts,
  submitTransfer,
  ApiError,
  type TransferIntent,
  type TransferReceipt,
} from '@/api/client'
import { formatNzd, parseNzdToMinorUnits } from '@/lib/money'

const LEGACY_PENDING_KEY = 'ledgercore.pending-transfer.v1'
const pendingSlot = (customerId: string) =>
  `ledgercore.pending-transfer.v2:${customerId}`

type StoredIntent = {
  customerId: string
  intent: TransferIntent
  idempotencyKey: string
}
type Outcome =
  | 'idle'
  | 'confirming'
  | 'submitting'
  | 'unknown'
  | 'success'
  | 'rejected'

function readPendingIntent(customerId: string): StoredIntent | null {
  try {
    const value = sessionStorage.getItem(pendingSlot(customerId))
    if (!value) return null
    const parsed = JSON.parse(value) as StoredIntent
    if (
      parsed.customerId === customerId &&
      parsed.intent?.sourceAccountId &&
      parsed.intent?.targetAccountId &&
      parsed.intent?.amount &&
      parsed.idempotencyKey
    )
      return parsed
  } catch {
    sessionStorage.removeItem(pendingSlot(customerId))
  }
  return null
}

export function TransferPage() {
  const { id: customerId } = useCustomer()
  const sending = useRef(false)
  const [hasUnboundIntent] = useState(
    () => sessionStorage.getItem(LEGACY_PENDING_KEY) !== null
  )
  const queryClient = useQueryClient()
  const accountsQuery = useQuery({
    queryKey: ['transfer-accounts'],
    queryFn: getTransferAccounts,
  })
  const accounts = accountsQuery.data ?? []
  const sourceAccounts = accounts.filter((account) => account.canDebit)
  const [pending, setPending] = useState<StoredIntent | null>(() =>
    readPendingIntent(customerId)
  )
  const [sourceId, setSourceId] = useState(
    () => pending?.intent.sourceAccountId ?? ''
  )
  const [targetId, setTargetId] = useState(
    () => pending?.intent.targetAccountId ?? ''
  )
  const [amount, setAmount] = useState(() => pending?.intent.amount ?? '')
  const [fieldError, setFieldError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>(() =>
    pending ? 'unknown' : 'idle'
  )
  const [receipt, setReceipt] = useState<TransferReceipt | null>(null)

  const source = sourceAccounts.find((account) => account.id === sourceId)
  const target = accounts.find((account) => account.id === targetId)

  function prepareTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldError('')
    setRequestError('')
    if (pending) {
      setFieldError('Resolve the saved transfer before starting another one.')
      return
    }
    if (!sourceId || !targetId) {
      setFieldError('Choose both a source and a destination account.')
      return
    }
    if (sourceId === targetId) {
      setFieldError('Choose two different accounts.')
      return
    }
    if (!parseNzdToMinorUnits(amount)) {
      setFieldError(
        'Enter a positive NZD amount with exactly two decimal places, such as 12.50.'
      )
      return
    }
    setOutcome('confirming')
    setConfirmOpen(true)
  }

  async function sendIntent(saved: StoredIntent) {
    if (sending.current || saved.customerId !== customerId) return
    sending.current = true
    setOutcome('submitting')
    setRequestError('')
    try {
      const result = await submitTransfer(
        saved.intent,
        saved.idempotencyKey,
        saved.customerId
      )
      sessionStorage.removeItem(pendingSlot(customerId))
      setPending(null)
      setReceipt(result)
      setOutcome('success')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['transfer-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['reconciliation'] }),
      ])
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        ![401, 403, 429].includes(error.status)
      ) {
        sessionStorage.removeItem(pendingSlot(customerId))
        setPending(null)
        setOutcome('rejected')
        setRequestError(
          error.status === 422
            ? 'The source account does not have enough available funds. No transfer was posted.'
            : error.message
        )
      } else {
        setPending(saved)
        setOutcome('unknown')
        setRequestError(
          'The connection ended before we could confirm the result. The original request is saved in this tab; check it using the same key.'
        )
      }
    } finally {
      sending.current = false
    }
  }

  async function confirmAndSend() {
    if (!source || !target || sending.current) return
    const saved: StoredIntent = {
      customerId,
      intent: {
        sourceAccountId: source.id,
        targetAccountId: target.id,
        amount,
      },
      idempotencyKey: window.crypto.randomUUID(),
    }
    sessionStorage.setItem(pendingSlot(customerId), JSON.stringify(saved))
    setPending(saved)
    setConfirmOpen(false)
    await sendIntent(saved)
  }

  function startAnotherTransfer() {
    setReceipt(null)
    setOutcome('idle')
    setAmount('')
  }

  const canStart =
    sourceAccounts.some((account) => account.status === 'OPEN') &&
    accounts.filter((account) => account.status === 'OPEN').length >= 2

  return (
    <div className='grid min-w-0 gap-5'>
      <div className='space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
        <p className='text-xs font-medium text-muted-foreground'>
          Move simulated funds
        </p>
        <h1>Make a transfer</h1>
        <p className='text-sm text-muted-foreground'>
          Choose two accounts, review the intent, then confirm once.
        </p>
      </div>

      {hasUnboundIntent && (
        <Alert role='status'>
          <AlertTitle>Previous-version transfer needs verification</AlertTitle>
          <AlertDescription>
            Check the account history for the earlier transfer before submitting
            a new one. Its saved request does not carry a verified customer
            identity.
          </AlertDescription>
        </Alert>
      )}

      {outcome === 'unknown' && pending && (
        <Alert role='alert'>
          <CircleHelp className='text-muted-foreground' size={20} />
          <div>
            <AlertTitle>Transfer result unknown</AlertTitle>
            <AlertDescription>
              {requestError ||
                'This tab has a saved transfer that has not been confirmed yet. Retry with the same intent and key to recover the original receipt.'}
            </AlertDescription>
            <div className='mt-3 flex flex-wrap items-center gap-3 [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1 [&_span]:text-xs'>
              <Button onClick={() => sendIntent(pending)}>
                Check the saved transfer
              </Button>
              <span>
                <KeyRound size={14} /> Original key is retained in this tab
              </span>
            </div>
          </div>
        </Alert>
      )}

      {outcome === 'submitting' && (
        <Alert role='status'>
          <AlertTitle>Confirming the transfer</AlertTitle>
          <AlertDescription>
            Keep this page open while LedgerCore records the transfer and its
            durable receipt.
          </AlertDescription>
        </Alert>
      )}

      {outcome === 'rejected' && requestError && (
        <Alert variant='destructive' role='alert'>
          <AlertCircle size={18} />
          <div>
            <AlertTitle>Transfer not posted</AlertTitle>
            <AlertDescription>{requestError}</AlertDescription>
          </div>
        </Alert>
      )}

      {outcome === 'success' && receipt && (
        <Card className='[&_[data-slot=card-content]]:flex [&_[data-slot=card-content]]:flex-wrap [&_[data-slot=card-content]]:items-start [&_[data-slot=card-content]]:gap-4 [&_h2]:mt-1 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-sm [&_p]:text-muted-foreground'>
          <CardContent>
            <span className='grid size-10 place-items-center rounded-md bg-muted text-foreground'>
              <Check size={21} />
            </span>
            <div>
              <Badge variant='secondary'>POSTED</Badge>
              <h2>Transfer complete</h2>
              <p>
                {formatNzd(receipt.amount)} moved. The original receipt is saved
                with the transaction.
              </p>
              <div className='mt-3 flex flex-wrap items-center gap-2 text-xs break-all text-muted-foreground'>
                <span>Receipt</span>
                <code>{receipt.transferId}</code>
              </div>
            </div>
            <Button variant='outline' onClick={startAnotherTransfer}>
              Make another transfer
            </Button>
          </CardContent>
        </Card>
      )}

      {accountsQuery.isError && (
        <Alert variant='destructive' role='alert'>
          <AlertTitle>Accounts could not load</AlertTitle>
          <AlertDescription>
            Refresh this page or sign in again to continue.
          </AlertDescription>
        </Alert>
      )}

      {!canStart && !accountsQuery.isLoading && (
        <Card className='text-center [&_h3]:font-semibold [&_p]:mt-1 [&_p]:text-sm [&_p]:text-muted-foreground'>
          <CardContent>
            <div className='mx-auto mb-3 grid size-10 place-items-center rounded-md bg-muted text-muted-foreground'>
              <ArrowRight size={25} />
            </div>
            <h3>An authorized source and an open destination are needed</h3>
            <p>
              Open another simulated account from your overview or ask an
              organization administrator to grant your member role. Every new
              account starts with balanced opening funds.
            </p>
          </CardContent>
        </Card>
      )}

      {canStart && outcome !== 'success' && (
        <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Card className='gap-4'>
            <CardHeader>
              <CardTitle>Transfer details</CardTitle>
              <CardDescription>
                The source account must have enough available funds.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className='grid gap-4' onSubmit={prepareTransfer}>
                <div className='grid gap-2'>
                  <Label htmlFor='source-account'>From account</Label>
                  <select
                    className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
                    id='source-account'
                    aria-label='From account'
                    value={sourceId}
                    disabled={Boolean(pending)}
                    onChange={(event) => {
                      setSourceId(event.target.value)
                      if (event.target.value === targetId) setTargetId('')
                    }}
                  >
                    <option value=''>Choose an account</option>
                    {sourceAccounts
                      .filter((account) => account.status === 'OPEN')
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.displayName} · {formatNzd(account.balance)}
                        </option>
                      ))}
                  </select>
                </div>
                <div className='text-muted-foreground' aria-hidden='true'>
                  <ArrowDown size={16} />
                </div>
                <div className='grid gap-2'>
                  <Label htmlFor='target-account'>To account</Label>
                  <select
                    className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
                    id='target-account'
                    aria-label='To account'
                    value={targetId}
                    disabled={Boolean(pending)}
                    onChange={(event) => setTargetId(event.target.value)}
                  >
                    <option value=''>Choose an account</option>
                    {accounts
                      .filter((account) => account.status === 'OPEN')
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.displayName}
                        </option>
                      ))}
                  </select>
                </div>
                <div className='grid gap-2'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <Label htmlFor='transfer-amount'>Amount</Label>
                    <span className='text-xs text-muted-foreground'>
                      NZD only
                    </span>
                  </div>
                  <div className='flex items-center gap-2 [&>span]:text-sm [&>span]:text-muted-foreground'>
                    <span>NZ$</span>
                    <Input
                      id='transfer-amount'
                      inputMode='decimal'
                      autoComplete='off'
                      placeholder='0.00'
                      value={amount}
                      disabled={Boolean(pending)}
                      onChange={(event) =>
                        setAmount(
                          event.target.value
                            .replace(/[^0-9.]/g, '')
                            .slice(0, 18)
                        )
                      }
                      aria-describedby='amount-hint'
                    />
                  </div>
                  <span
                    className='text-xs text-muted-foreground'
                    id='amount-hint'
                  >
                    Use two decimal places, for example 12.50.
                  </span>
                </div>
                {fieldError && (
                  <p className='text-sm text-destructive' role='alert'>
                    {fieldError}
                  </p>
                )}
                <Button
                  className='justify-self-start'
                  type='submit'
                  disabled={Boolean(pending)}
                >
                  Review transfer <ArrowRight size={17} />
                </Button>
              </form>
            </CardContent>
          </Card>

          <aside className='grid gap-4'>
            <Card className='gap-4'>
              <CardHeader>
                <CardDescription>Before you confirm</CardDescription>
                <CardTitle>A reliable transfer has a receipt.</CardTitle>
              </CardHeader>
              <CardContent>
                <div className='pb-3 [&_small]:text-xs [&_small]:text-muted-foreground [&_strong]:block [&_strong]:text-sm'>
                  <p>
                    <strong>Your intent is saved</strong>
                    <small>
                      We keep the same amount, accounts and key while checking
                      the result.
                    </small>
                  </p>
                </div>
                <div className='pb-3 [&_small]:text-xs [&_small]:text-muted-foreground [&_strong]:block [&_strong]:text-sm'>
                  <p>
                    <strong>The ledger commits once</strong>
                    <small>
                      Both postings and the success receipt share one database
                      transaction.
                    </small>
                  </p>
                </div>
                <div className='pb-3 [&_small]:text-xs [&_small]:text-muted-foreground [&_strong]:block [&_strong]:text-sm'>
                  <p>
                    <strong>Retry with the original key</strong>
                    <small>
                      If a response is lost, retrying recovers the saved
                      receipt.
                    </small>
                  </p>
                </div>
                <div className='mt-4 flex gap-2 border-t pt-4 text-xs text-muted-foreground'>
                  <ShieldCheck size={17} />
                  <span>CSRF protected · server checks account ownership</span>
                </div>
              </CardContent>
            </Card>
            {source && (
              <Card className='bg-muted/25 [&_[data-slot=card-content]]:space-y-1 [&_span]:text-sm [&_span]:text-muted-foreground [&_strong]:block [&_strong]:text-xl'>
                <CardContent>
                  <span>Available in {source.displayName}</span>
                  <strong>{formatNzd(source.balance)}</strong>
                </CardContent>
              </Card>
            )}
          </aside>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setOutcome('idle')
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review this transfer</DialogTitle>
            <DialogDescription>
              Check both accounts and the amount. The server will reserve an
              idempotency key when you confirm.
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-2 rounded-md border bg-muted/30 p-4 [&_span]:text-sm [&_span]:text-muted-foreground [&>div]:flex [&>div]:justify-between [&>div]:gap-2'>
            <div>
              <span>From</span>
              <strong>{source?.displayName}</strong>
            </div>
            <div className='text-muted-foreground'>
              <ArrowDown size={17} />
            </div>
            <div>
              <span>To</span>
              <strong>{target?.displayName}</strong>
            </div>
            <div className='border-t pt-3 text-lg tabular-nums'>
              <span>Amount</span>
              <strong>{formatNzd(amount)}</strong>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              type='button'
              onClick={() => {
                setConfirmOpen(false)
                setOutcome('idle')
              }}
            >
              Go back
            </Button>
            <Button type='button' onClick={confirmAndSend}>
              Confirm transfer <ArrowRight size={17} />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
