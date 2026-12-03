import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Activity, Building2, Wallet, WalletCards } from 'lucide-react'
import {
  getAccounts,
  getCorporatePayments,
  getOrganizationAccounts,
  getOrganizationOperationsMetrics,
  getOrganizations,
  getPayrollBatches,
  getTransactions,
} from '@/api/client'
import {
  AccountsTable,
  PersonalAccounts,
} from '@/features/accounts/personal-accounts'
import { TransactionsList } from '@/features/transactions/transactions-table'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatNzd, sumNzd } from '@/lib/money'

export function Dashboard() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const personal = useQuery({ queryKey: ['accounts'], queryFn: getAccounts })
  const organizations = useQuery({
    queryKey: ['organizations'],
    queryFn: getOrganizations,
  })
  const featured = personal.data?.[0]
  const activity = useQuery({
    queryKey: ['transactions', 'recent', featured?.id],
    queryFn: () => getTransactions(featured!.id),
    enabled: Boolean(featured),
  })
  return (
    <section className='grid min-w-0 gap-4'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            Banking overview
          </h1>
          <p className='text-muted-foreground'>
            NZD balances and enterprise activity in the simulation.
          </p>
        </div>
        <Button
          variant='outline'
          onClick={() =>
            void Promise.all([
              client.invalidateQueries({ queryKey: ['accounts'] }),
              client.invalidateQueries({ queryKey: ['organizations'] }),
              client.invalidateQueries({ queryKey: ['transactions'] }),
            ])
          }
        >
          Refresh
        </Button>
      </div>
      <Tabs defaultValue='personal' className='min-w-0'>
        <TabsList>
          <TabsTrigger value='personal'>Personal banking</TabsTrigger>
          <TabsTrigger value='enterprise'>Enterprise</TabsTrigger>
        </TabsList>
        <TabsContent value='personal' className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            <Metric
              label='Available balance'
              amount={
                personal.data &&
                formatNzd(
                  sumNzd(personal.data.map((account) => account.balance))
                )
              }
              icon={Wallet}
              detail='Personal accounts · NZD'
              balance
            />
            <Metric
              label='Personal accounts'
              amount={personal.data?.length}
              icon={WalletCards}
              detail='Accounts you own'
            />
            <Metric
              label='Organizations'
              amount={organizations.data?.length}
              icon={Building2}
              detail='Workspaces you can access'
            />
          </div>
          <div className='grid min-w-0 gap-4'>
            <PersonalAccounts />
            <Card className='min-w-0 gap-3'>
              <CardHeader>
                <CardTitle>Recent transactions</CardTitle>
                <CardDescription>
                  {featured
                    ? 'Latest posted entries for ' + featured.displayName
                    : 'Open a personal account to see posted transactions.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {featured &&
                  (activity.isPending ? (
                    <Skeleton className='h-20' />
                  ) : activity.isError ? (
                    <p role='alert' className='text-sm text-destructive'>
                      Activity could not load.
                    </p>
                  ) : (
                    <>
                      <TransactionsList
                        items={activity.data.items.slice(0, 5)}
                        onSelect={(item) =>
                          void navigate({
                            to: '/accounts/$accountId',
                            params: { accountId: featured.id },
                            search: { transaction: item.id },
                          })
                        }
                      />
                      <Link
                        to='/history'
                        search={{ accountId: featured.id }}
                        className={buttonVariants({ variant: 'link' })}
                      >
                        View transaction history
                      </Link>
                    </>
                  ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value='enterprise'>
          <EnterpriseOverview />
        </TabsContent>
      </Tabs>
    </section>
  )
}

function EnterpriseOverview() {
  const [requestedId, setRequestedId] = useState('')
  const organizations = useQuery({
    queryKey: ['organizations'],
    queryFn: getOrganizations,
  })
  const active =
    organizations.data?.find(
      (organization) => organization.id === requestedId
    ) ?? organizations.data?.[0]
  const organizationId = active?.id
  const roles = new Set(active?.roles ?? [])
  const accounts = useQuery({
    queryKey: ['organizations', organizationId, 'accounts'],
    queryFn: () => getOrganizationAccounts(organizationId!),
    enabled: Boolean(organizationId),
  })
  const payroll = useQuery({
    queryKey: ['payroll-batches', organizationId],
    queryFn: () => getPayrollBatches(organizationId!),
    enabled:
      Boolean(organizationId) &&
      (roles.has('PAYROLL_MAKER') || roles.has('PAYROLL_APPROVER')),
  })
  const payments = useQuery({
    queryKey: ['corporate-payments', organizationId, 0],
    queryFn: () => getCorporatePayments(organizationId!),
    enabled:
      Boolean(organizationId) &&
      (roles.has('PAYMENT_MAKER') ||
        roles.has('PAYMENT_APPROVER') ||
        roles.has('OPERATIONS')),
  })
  const operations = useQuery({
    queryKey: ['operations', organizationId, 'metrics'],
    queryFn: () => getOrganizationOperationsMetrics(organizationId!),
    enabled: Boolean(organizationId) && roles.has('OPERATIONS'),
  })
  if (organizations.isPending) return <Skeleton className='h-36' />
  if (organizations.isError)
    return (
      <p role='alert' className='text-destructive'>
        Organization access could not be loaded.
      </p>
    )
  if (!active)
    return (
      <Card>
        <CardContent>
          <p className='text-sm text-muted-foreground'>
            You have no organization workspaces.
          </p>
          <Link
            to='/organizations'
            className={buttonVariants({ variant: 'link' })}
          >
            Manage organizations
          </Link>
        </CardContent>
      </Card>
    )
  return (
    <div className='grid gap-4'>
      <label className='grid max-w-xs gap-2 text-sm font-medium'>
        Organization
        <select
          className='h-9 rounded-md border border-input bg-background px-3'
          value={active.id}
          onChange={(event) => setRequestedId(event.target.value)}
        >
          {organizations.data.map((item) => (
            <option key={item.id} value={item.id}>
              {item.displayName}
            </option>
          ))}
        </select>
      </label>
      <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        {(roles.has('PAYROLL_MAKER') || roles.has('PAYROLL_APPROVER')) && (
          <Metric
            label='Payroll in progress'
            amount={
              payroll.data?.filter((batch) =>
                ['SUBMITTED', 'APPROVED', 'EXECUTING'].includes(batch.status)
              ).length
            }
            icon={Activity}
            detail='Submitted, approved or executing'
          />
        )}
        {(roles.has('PAYMENT_MAKER') ||
          roles.has('PAYMENT_APPROVER') ||
          roles.has('OPERATIONS')) && (
          <Metric
            label='Payments awaiting approval'
            amount={
              payments.data?.items.filter(
                (payment) => payment.status === 'SUBMITTED'
              ).length
            }
            icon={Activity}
            detail='Latest ten corporate payments'
          />
        )}
        {roles.has('OPERATIONS') && (
          <>
            <Metric
              label='Pending clearing'
              amount={operations.data?.pendingClearing}
              icon={Activity}
              detail='Open clearing operations'
            />
            <Metric
              label='Reconciliation exceptions'
              amount={operations.data?.openExceptions}
              icon={Activity}
              detail='Unresolved exceptions'
            />
          </>
        )}
      </div>
      {(payments.data?.items.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent payment status</CardTitle>
            <CardDescription>{active.displayName}</CardDescription>
          </CardHeader>
          <CardContent className='grid gap-2'>
            {payments.data?.items.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className='flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-sm last:border-0'
              >
                <span>{item.beneficiaryName}</span>
                <Badge variant='outline'>
                  {(item.status ?? 'UNKNOWN').replaceAll('_', ' ')}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <Card className='gap-3'>
        <CardHeader>
          <CardTitle>Organization accounts</CardTitle>
          <CardDescription>
            {active.displayName} · organization funds
          </CardDescription>
        </CardHeader>
        <CardContent>
          {accounts.isPending ? (
            <Skeleton className='h-20' />
          ) : accounts.isError ? (
            <p role='alert' className='text-sm text-destructive'>
              Organization accounts are unavailable for this session.
            </p>
          ) : accounts.data.length ? (
            <AccountsTable accounts={accounts.data} />
          ) : (
            <p className='text-sm text-muted-foreground'>
              No organization accounts yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Metric({
  label,
  amount,
  icon: Icon,
  detail,
  balance = false,
}: {
  label: string
  amount?: string | number
  icon: typeof Wallet
  detail: string
  balance?: boolean
}) {
  return (
    <Card className='gap-2'>
      <CardHeader className='flex flex-row items-center justify-between'>
        <CardTitle className='text-sm font-medium'>{label}</CardTitle>
        <Icon className='size-4 text-muted-foreground' />
      </CardHeader>
      <CardContent>
        <div
          className='text-2xl font-bold break-words tabular-nums'
          data-testid={balance ? 'total-balance' : undefined}
        >
          {amount ?? '—'}
        </div>
        <div className='text-xs text-muted-foreground'>{detail}</div>
      </CardContent>
    </Card>
  )
}
