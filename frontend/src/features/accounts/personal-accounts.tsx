import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Plus } from 'lucide-react'
import { createAccount, getAccounts, type Account } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNzd } from '@/lib/money'

export function PersonalAccounts({
  standalone = false,
}: {
  standalone?: boolean
}) {
  const client = useQueryClient()
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: getAccounts })
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('Everyday account')
  const creation = useMutation({
    mutationFn: createAccount,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['accounts'] }),
        client.invalidateQueries({ queryKey: ['transfer-accounts'] }),
      ])
      setOpen(false)
    },
  })

  function start() {
    setName('Everyday account')
    creation.reset()
    setOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim()) creation.mutate(name.trim())
  }

  const title = standalone ? (
    <h1 className='text-2xl font-bold tracking-tight'>Accounts</h1>
  ) : (
    <h2 className='text-lg font-semibold'>Personal accounts</h2>
  )
  return (
    <section className='grid min-w-0 gap-3'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          {title}
          <p className='text-sm text-muted-foreground'>
            Simulated NZD balances for accounts you own.
          </p>
        </div>
        <Button onClick={start}>
          <Plus />
          Open account
        </Button>
      </div>
      {accounts.isPending ? (
        <Skeleton className='h-32' aria-label='Loading accounts' />
      ) : accounts.isError ? (
        <p role='alert' className='text-sm text-destructive'>
          Accounts could not load.{' '}
          <Button variant='link' onClick={() => void accounts.refetch()}>
            Retry
          </Button>
        </p>
      ) : accounts.data.length ? (
        <AccountsTable accounts={accounts.data} personal />
      ) : (
        <Card>
          <CardContent className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='font-medium'>Start with an account</h3>
              <p className='text-sm text-muted-foreground'>
                Opening funds are recorded in a balanced journal entry.
              </p>
            </div>
            <Button variant='outline' onClick={start}>
              Open your first account
            </Button>
          </CardContent>
        </Card>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!creation.isPending) setOpen(value)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Open a simulated account</DialogTitle>
            <DialogDescription>
              Opening funds are added against the simulation reserve.
            </DialogDescription>
          </DialogHeader>
          <form
            id='create-account-form'
            onSubmit={submit}
            className='grid gap-3'
          >
            <div className='grid gap-2'>
              <Label htmlFor='account-name'>Account name</Label>
              <Input
                id='account-name'
                maxLength={80}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className='flex justify-between rounded-md bg-muted/40 p-3 text-sm'>
              <span>Opening balance</span>
              <strong>NZ$1,000.00</strong>
            </div>
            {creation.isError && (
              <p role='alert' className='text-sm text-destructive'>
                {creation.error.message}
              </p>
            )}
          </form>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setOpen(false)}
              disabled={creation.isPending}
            >
              Cancel
            </Button>
            <Button
              form='create-account-form'
              type='submit'
              disabled={creation.isPending || !name.trim()}
            >
              {creation.isPending ? 'Opening…' : 'Open account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

export function AccountsTable({
  accounts,
  personal = false,
}: {
  accounts: Account[]
  personal?: boolean
}) {
  return (
    <div className='overflow-hidden rounded-md border'>
      <Table
        aria-label={personal ? 'Personal accounts' : 'Organization accounts'}
      >
        <TableHeader>
          <TableRow>
            <TableHead>Account</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className='text-end'>Available balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {accounts.map((account) => (
            <TableRow key={account.id}>
              <TableCell>
                {personal ? (
                  <Link
                    to='/accounts/$accountId'
                    params={{ accountId: account.id }}
                    aria-label={
                      account.displayName + ', ' + formatNzd(account.balance)
                    }
                    className='group inline-flex flex-col gap-1'
                  >
                    <span className='inline-flex items-center gap-1 font-medium group-hover:underline'>
                      {account.displayName}
                      <ArrowUpRight className='size-3 text-muted-foreground' />
                    </span>
                    <span className='text-xs text-muted-foreground'>
                      {formatNzd(account.balance)} · ending{' '}
                      {account.id.slice(-4).toUpperCase()}
                    </span>
                  </Link>
                ) : (
                  <span className='font-medium'>{account.displayName}</span>
                )}
              </TableCell>
              <TableCell>
                <Badge variant='outline'>{account.status}</Badge>
              </TableCell>
              <TableCell className='text-end font-medium tabular-nums'>
                {formatNzd(account.balance)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
