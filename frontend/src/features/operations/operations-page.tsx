import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Clock3,
  RefreshCw,
  ShieldAlert,
  Wifi,
} from 'lucide-react'
import {
  ApiError,
  assignOrganizationReconciliationException,
  getOrganizationAuditHistory,
  getOrganizationOperationsMetrics,
  getOrganizationOutbox,
  getOrganizationReconciliationExceptions,
  getCorporatePayments,
  getOrganizations,
  inquireClearingOperation,
  resolveOrganizationReconciliationException,
  retryOrganizationOutboxEvent,
  runOrganizationReconciliation,
  searchOrganizationOperations,
  type CorporatePayment,
  type ReconciliationException,
  type ReconciliationRun,
} from '@/api/client'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatNzd } from '@/lib/money'
import { OperationsActivity } from './operations-activity'
import { OperationsSearch } from './operations-search'
import {
  CorrelationButton,
  formatMinor,
  statusTone,
} from './operations-display'

function errorText(error: unknown): string {
  if (error instanceof ApiError && error.status === 403)
    return 'Your Operations role is no longer active. Refresh your organization access or contact an administrator.'
  if (error instanceof ApiError && error.status === 404)
    return 'This organization or record is not available to your account.'
  return error instanceof Error
    ? error.message
    : 'The request failed. Refresh the console and review the saved backend state.'
}

function categoryResource(
  exception: ReconciliationException
): string | undefined {
  try {
    const facts = JSON.parse(exception.expectedFactsJson ?? '{}') as {
      resourceId?: string
    }
    return facts.resourceId
  } catch {
    return undefined
  }
}

export function OperationsPage({ customerId }: { customerId: string }) {
  const queryClient = useQueryClient()
  const organizationsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: getOrganizations,
  })
  const organizations = organizationsQuery.data ?? []
  const operatorOrganizations = organizations.filter((item) =>
    item.roles?.includes('OPERATIONS')
  )
  const [selectedId, setSelectedId] = useState('')
  const [queryText, setQueryText] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState<
    Record<string, string>
  >({})
  const [lastRun, setLastRun] = useState<{
    organizationId: string
    result: ReconciliationRun
  } | null>(null)
  const organization =
    operatorOrganizations.find((item) => item.id === selectedId) ??
    operatorOrganizations[0]
  const organizationId = organization?.id
  const currentRun =
    lastRun && lastRun.organizationId === organizationId ? lastRun.result : null

  const metricsQuery = useQuery({
    queryKey: ['operations', organizationId, 'metrics'],
    queryFn: () => getOrganizationOperationsMetrics(organizationId as string),
    enabled: Boolean(organizationId),
    refetchInterval: 10_000,
  })
  const outboxQuery = useQuery({
    queryKey: ['operations', organizationId, 'outbox'],
    queryFn: () => getOrganizationOutbox(organizationId as string),
    enabled: Boolean(organizationId),
    refetchInterval: 10_000,
  })
  const exceptionsQuery = useQuery({
    queryKey: ['operations', organizationId, 'exceptions'],
    queryFn: () =>
      getOrganizationReconciliationExceptions(organizationId as string),
    enabled: Boolean(organizationId),
    refetchInterval: 10_000,
  })
  const auditQuery = useQuery({
    queryKey: ['operations', organizationId, 'audit'],
    queryFn: () => getOrganizationAuditHistory(organizationId as string),
    enabled: Boolean(organizationId),
    refetchInterval: 10_000,
  })
  const paymentsQuery = useQuery({
    queryKey: ['corporate-payments', organizationId, 'operations'],
    queryFn: () => getCorporatePayments(organizationId as string, 0, 50),
    enabled: Boolean(organizationId),
    refetchInterval: 5000,
  })

  async function refreshConsole() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['operations', organizationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['corporate-payments', organizationId],
      }),
    ])
  }

  const reconcileMutation = useMutation({
    mutationFn: () => runOrganizationReconciliation(organizationId as string),
    onSuccess: async (run) => {
      if (organizationId) setLastRun({ organizationId, result: run })
      await refreshConsole()
    },
  })
  const inquiryMutation = useMutation({
    mutationFn: inquireClearingOperation,
    onSuccess: refreshConsole,
  })
  const retryMutation = useMutation({
    mutationFn: (eventId: string) =>
      retryOrganizationOutboxEvent(organizationId as string, eventId),
    onSuccess: refreshConsole,
  })
  const assignMutation = useMutation({
    mutationFn: (exceptionId: string) =>
      assignOrganizationReconciliationException(
        organizationId as string,
        exceptionId,
        customerId
      ),
    onSuccess: refreshConsole,
  })
  const resolveMutation = useMutation({
    mutationFn: ({
      exceptionId,
      note,
    }: {
      exceptionId: string
      note: string
    }) =>
      resolveOrganizationReconciliationException(
        organizationId as string,
        exceptionId,
        note
      ),
    onSuccess: refreshConsole,
  })
  const searchMutation = useMutation({
    mutationFn: () =>
      searchOrganizationOperations(organizationId as string, queryText.trim()),
  })

  const outbox = outboxQuery.data ?? []
  const audit = auditQuery.data ?? []
  const exceptions = exceptionsQuery.data ?? []
  const payments = paymentsQuery.data?.items ?? []
  const pendingClearing = payments.filter((payment) =>
    ['PENDING_CLEARING', 'UNKNOWN'].includes(payment.status)
  )
  const metrics = metricsQuery.data

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (queryText.trim().length >= 3 && organizationId) searchMutation.mutate()
  }

  function exceptionStillPresent(exception: ReconciliationException): boolean {
    const resourceId = categoryResource(exception)
    return Boolean(
      currentRun?.findings?.some(
        (finding) =>
          finding.category === exception.category &&
          finding.resourceId === resourceId
      )
    )
  }

  const firstError =
    metricsQuery.error ??
    outboxQuery.error ??
    exceptionsQuery.error ??
    auditQuery.error ??
    paymentsQuery.error
  const actionError =
    reconcileMutation.error ??
    inquiryMutation.error ??
    retryMutation.error ??
    assignMutation.error ??
    resolveMutation.error ??
    searchMutation.error

  return (
    <div className='grid min-w-0 grid-cols-1 gap-5'>
      <div className='flex flex-wrap items-end justify-between gap-3 space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
        <div>
          <p className='text-xs font-medium text-muted-foreground'>
            Controlled operations
          </p>
          <h1>Operations console</h1>
          <p className='text-sm text-muted-foreground'>
            Organization-scoped recovery, clearing state, reconciliation, audit
            history and correlation tracing.
          </p>
        </div>
        <div className='heading-actions'>
          <Button
            variant='outline'
            onClick={() => void refreshConsole()}
            disabled={metricsQuery.isFetching}
          >
            <RefreshCw size={15} />
            Refresh
          </Button>
        </div>
      </div>

      {organizationsQuery.isError && (
        <Alert variant='destructive'>
          <AlertTitle>Organization access could not be checked</AlertTitle>
          <AlertDescription>
            {errorText(organizationsQuery.error)}
          </AlertDescription>
        </Alert>
      )}
      {firstError && (
        <Alert variant='destructive'>
          <ShieldAlert size={17} />
          <div>
            <AlertTitle>Operations data is unavailable</AlertTitle>
            <AlertDescription>{errorText(firstError)}</AlertDescription>
          </div>
        </Alert>
      )}
      {actionError && (
        <Alert variant='destructive'>
          <AlertTitle>Action was not confirmed</AlertTitle>
          <AlertDescription>{errorText(actionError)}</AlertDescription>
        </Alert>
      )}

      {operatorOrganizations.length > 1 && (
        <div className='grid max-w-xl grid-cols-1 gap-2'>
          <Label htmlFor='operations-organization'>Organization</Label>
          <select
            className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
            id='operations-organization'
            value={organization?.id ?? ''}
            onChange={(event) => {
              setSelectedId(event.target.value)
              setLastRun(null)
            }}
          >
            {operatorOrganizations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.displayName}
              </option>
            ))}
          </select>
        </div>
      )}
      {!organizationsQuery.isLoading && operatorOrganizations.length === 0 && (
        <Card className='text-center [&_h3]:font-semibold [&_p]:mt-1 [&_p]:text-sm [&_p]:text-muted-foreground'>
          <CardContent>
            <ShieldAlert size={24} />
            <h3>Operations access is required</h3>
            <p>
              No organization currently grants this account the OPERATIONS role.
              Financial recovery actions remain protected by the backend.
            </p>
          </CardContent>
        </Card>
      )}

      {organization && (
        <>
          <Card className='border-border bg-muted/30'>
            <CardContent className='flex flex-wrap items-center gap-2 p-4 text-sm'>
              <Wifi size={16} className='text-foreground' />
              <strong>{organization.displayName}</strong>
              <span className='text-muted-foreground'>
                · Metrics are exact organization-scoped database counts.
              </span>
            </CardContent>
          </Card>

          <section
            className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
            aria-label='Operational metrics'
          >
            <MetricCard
              label='Pending clearing'
              value={metrics?.pendingClearing}
              note='Payment obligations still open'
              icon={<Clock3 size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Unknown outcomes'
              value={metrics?.unknownClearing}
              note='Require simulator inquiry'
              icon={<AlertTriangle size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Queued events'
              value={metrics?.pendingEvents}
              note={
                metrics?.oldestPendingEventAt
                  ? `Oldest since ${new Date(metrics.oldestPendingEventAt).toLocaleString()}`
                  : 'No pending or processing events'
              }
              icon={<Activity size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Retrying deliveries'
              value={metrics?.retryingEvents}
              note='Queued again after a failed attempt'
              icon={<RefreshCw size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Failed deliveries'
              value={metrics?.failedEvents}
              note='Dead-letter events'
              icon={<RefreshCw size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Owed settlements/refunds'
              value={metrics?.pendingFinancialEffects}
              note={
                metrics?.oldestPendingEffectAt
                  ? `Final outcome since ${new Date(metrics.oldestPendingEffectAt).toLocaleTimeString()}`
                  : 'Final external outcome, local journal pending'
              }
              icon={<AlertTriangle size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Reserve-blocked settlements'
              value={metrics?.reserveBlockedSettlements}
              note='Settlement refused: reserve insufficient'
              icon={<AlertTriangle size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Unresolved clearing payable'
              display={
                metrics
                  ? formatMinor(metrics.unresolvedPayableMinor)
                  : undefined
              }
              note='Booked, not yet settled or refunded'
              icon={<Clock3 size={17} />}
              loading={metricsQuery.isLoading}
            />
            <MetricCard
              label='Open exceptions'
              value={metrics?.openExceptions}
              note='Open or assigned cases'
              icon={<ClipboardList size={17} />}
              loading={metricsQuery.isLoading}
            />
          </section>

          <OperationsSearch
            queryText={queryText}
            setQueryText={setQueryText}
            onSubmit={submitSearch}
            isPending={searchMutation.isPending}
            results={searchMutation.isSuccess ? searchMutation.data : undefined}
          />
          <Card className='min-w-0'>
            <CardHeader className='flex flex-row flex-wrap items-end justify-between gap-3'>
              <div>
                <CardDescription>
                  Pending, accepted and unknown outcomes remain distinct
                </CardDescription>
                <CardTitle>Clearing instructions</CardTitle>
                <p className='mt-2 text-sm text-muted-foreground'>
                  Recent 50 payments · inquiry requests the persisted simulator
                  outcome.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              {paymentsQuery.isLoading ? (
                <p role='status' className='py-5 text-sm text-muted-foreground'>
                  Loading payment operations…
                </p>
              ) : pendingClearing.length === 0 ? (
                <p className='py-5 text-sm text-muted-foreground'>
                  No pending clearing instructions in the recent payment page.
                </p>
              ) : (
                <div className='min-w-0 overflow-x-auto'>
                  <Table className='w-full min-w-[690px] text-left text-sm'>
                    <TableHeader>
                      <TableRow className='border-b text-xs text-muted-foreground'>
                        <TableHead className='px-2 py-3'>
                          Payment / operation
                        </TableHead>
                        <TableHead className='px-2 py-3'>Beneficiary</TableHead>
                        <TableHead className='px-2 py-3'>Amount</TableHead>
                        <TableHead className='px-2 py-3'>
                          External outcome
                        </TableHead>
                        <TableHead className='px-2 py-3'>Recovery</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingClearing.map((payment: CorporatePayment) => (
                        <TableRow className='border-b' key={payment.id}>
                          <TableCell className='px-2 py-3'>
                            <code className='block max-w-48 truncate text-xs'>
                              {payment.operationId}
                            </code>
                            <small className='text-muted-foreground'>
                              {payment.status}
                            </small>
                          </TableCell>
                          <TableCell className='px-2 py-3'>
                            {payment.beneficiaryName}
                          </TableCell>
                          <TableCell className='px-2 py-3'>
                            {formatNzd(payment.amount)}
                          </TableCell>
                          <TableCell className='px-2 py-3'>
                            <Badge
                              variant='outline'
                              className={statusTone(
                                payment.externalStatus ?? 'PENDING'
                              )}
                            >
                              {payment.externalStatus ?? 'Not yet confirmed'}
                            </Badge>
                            <p className='mt-1 max-w-48 text-xs text-muted-foreground'>
                              {payment.externalStatus === 'UNKNOWN'
                                ? 'The request outcome is uncertain. Inquire before taking another action.'
                                : payment.externalStatus === 'SETTLED'
                                  ? 'Settled by clearing; the bank settlement journal is still owed.'
                                  : payment.externalStatus === 'REJECTED'
                                    ? 'Rejected by clearing; the refund journal is still owed.'
                                    : 'Accepted or pending does not mean settled.'}
                            </p>
                          </TableCell>
                          <TableCell className='px-2 py-3'>
                            {payment.operationId && (
                              <Button
                                size='sm'
                                variant='outline'
                                onClick={() =>
                                  inquiryMutation.mutate(
                                    payment.operationId as string
                                  )
                                }
                                disabled={
                                  inquiryMutation.isPending ||
                                  payment.externalStatus === 'SETTLED' ||
                                  payment.externalStatus === 'REJECTED'
                                }
                              >
                                Inquire
                                <ArrowRight size={14} />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className='grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_.85fr]'>
            <Card className='min-w-0'>
              <CardHeader className='flex flex-row flex-wrap items-end justify-between gap-3'>
                <div>
                  <CardDescription>
                    Safe recovery is limited to dead-letter events
                  </CardDescription>
                  <CardTitle>Retry queue</CardTitle>
                </div>
                <Badge variant='outline'>
                  {outbox.filter((event) => event.status === 'DEAD').length}{' '}
                  failed in recent 100
                </Badge>
              </CardHeader>
              <CardContent>
                {outboxQuery.isLoading ? (
                  <p
                    role='status'
                    className='py-4 text-sm text-muted-foreground'
                  >
                    Loading durable event status…
                  </p>
                ) : outbox.length === 0 ? (
                  <p className='py-4 text-sm text-muted-foreground'>
                    No organization events are recorded.
                  </p>
                ) : (
                  <div className='min-w-0 overflow-x-auto'>
                    <Table className='w-full min-w-[570px] text-left text-sm'>
                      <TableHeader>
                        <TableRow className='border-b text-xs text-muted-foreground'>
                          <TableHead className='px-2 py-2'>Event</TableHead>
                          <TableHead className='px-2 py-2'>Status</TableHead>
                          <TableHead className='px-2 py-2'>Attempts</TableHead>
                          <TableHead className='px-2 py-2'>Trace</TableHead>
                          <TableHead className='px-2 py-2'>Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {outbox.slice(0, 30).map((event) => (
                          <TableRow className='border-b' key={event.id}>
                            <TableCell className='px-2 py-3'>
                              <strong>{event.eventType}</strong>
                              <code className='mt-1 block max-w-44 truncate text-xs text-muted-foreground'>
                                {event.id}
                              </code>
                              {event.lastError && (
                                <small className='mt-1 block max-w-48 text-destructive'>
                                  {event.lastError}
                                </small>
                              )}
                            </TableCell>
                            <TableCell className='px-2 py-3'>
                              <Badge
                                variant='outline'
                                className={statusTone(event.status)}
                              >
                                {event.status}
                              </Badge>
                            </TableCell>
                            <TableCell className='px-2 py-3'>
                              {event.attemptCount}
                            </TableCell>
                            <TableCell className='px-2 py-3'>
                              <CorrelationButton
                                value={event.correlationId}
                                onSelect={(value) => setQueryText(value)}
                              />
                            </TableCell>
                            <TableCell className='px-2 py-3'>
                              {event.status === 'DEAD' ? (
                                <Button
                                  size='sm'
                                  variant='outline'
                                  onClick={() =>
                                    event.id && retryMutation.mutate(event.id)
                                  }
                                  disabled={retryMutation.isPending}
                                >
                                  Retry dead event
                                </Button>
                              ) : (
                                <span className='text-xs text-muted-foreground'>
                                  No action
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className='min-w-0'>
              <CardHeader className='flex flex-row flex-wrap items-end justify-between gap-3'>
                <div>
                  <CardDescription>
                    Fresh scan before a case can be resolved
                  </CardDescription>
                  <CardTitle>Reconciliation exceptions</CardTitle>
                </div>
                <Button
                  onClick={() => reconcileMutation.mutate()}
                  disabled={reconcileMutation.isPending}
                >
                  <RefreshCw size={15} />
                  {reconcileMutation.isPending
                    ? 'Scanning…'
                    : 'Run reconciliation'}
                </Button>
              </CardHeader>
              <CardContent className='grid grid-cols-1 gap-3'>
                {currentRun && (
                  <Alert>
                    <AlertTitle>
                      Latest scan: {currentRun.findingCount} finding(s)
                    </AlertTitle>
                    <AlertDescription>
                      Completed{' '}
                      {currentRun.completedAt
                        ? new Date(currentRun.completedAt).toLocaleString()
                        : 'just now'}
                      . Checked:{' '}
                      {(currentRun.checkedDomains ?? []).join(', ') || 'none'}.
                    </AlertDescription>
                  </Alert>
                )}
                {exceptionsQuery.isLoading ? (
                  <p role='status' className='text-sm text-muted-foreground'>
                    Loading reconciliation cases…
                  </p>
                ) : exceptions.length === 0 ? (
                  <p className='text-sm text-muted-foreground'>
                    No exceptions have been recorded.
                  </p>
                ) : (
                  exceptions.slice(0, 20).map((exception) => {
                    const stillPresent = exceptionStillPresent(exception)
                    const canResolve =
                      Boolean(currentRun) &&
                      !stillPresent &&
                      exception.status !== 'RESOLVED'
                    return (
                      <div key={exception.id} className='rounded-lg border p-3'>
                        <div className='flex flex-wrap items-center justify-between gap-2'>
                          <strong className='text-sm'>
                            {exception.category}
                          </strong>
                          <Badge
                            variant='outline'
                            className={statusTone(exception.status)}
                          >
                            {exception.severity} · {exception.status}
                          </Badge>
                        </div>
                        <p className='mt-2 text-xs text-muted-foreground'>
                          Exception <code>{exception.id}</code>
                          <br />
                          Resource{' '}
                          <code>
                            {categoryResource(exception) ??
                              exception.operationId ??
                              'not specified'}
                          </code>
                        </p>
                        {exception.status !== 'RESOLVED' && (
                          <div className='mt-3 grid gap-2'>
                            <div className='flex flex-wrap gap-2'>
                              <Button
                                size='sm'
                                variant='outline'
                                onClick={() =>
                                  exception.id &&
                                  assignMutation.mutate(exception.id)
                                }
                                disabled={
                                  assignMutation.isPending ||
                                  exception.assignedToCustomerId === customerId
                                }
                              >
                                Assign to me
                              </Button>
                              <Button
                                size='sm'
                                variant='outline'
                                onClick={() =>
                                  exception.id &&
                                  resolveMutation.mutate({
                                    exceptionId: exception.id,
                                    note: resolutionNotes[exception.id] ?? '',
                                  })
                                }
                                disabled={
                                  !canResolve ||
                                  !(
                                    resolutionNotes[exception.id] ?? ''
                                  ).trim() ||
                                  resolveMutation.isPending
                                }
                              >
                                Resolve after verified scan
                              </Button>
                            </div>
                            <Label
                              htmlFor={`resolve-note-${exception.id}`}
                              className='sr-only'
                            >
                              Resolution note for {exception.category}
                            </Label>
                            <Input
                              id={`resolve-note-${exception.id}`}
                              value={resolutionNotes[exception.id] ?? ''}
                              onChange={(event) =>
                                setResolutionNotes((current) => ({
                                  ...current,
                                  [exception.id as string]: event.target.value,
                                }))
                              }
                              maxLength={500}
                              placeholder='Document the completed correction'
                            />
                            {!currentRun && (
                              <small className='text-amber-800'>
                                Run reconciliation after correcting the
                                underlying issue before resolving this case.
                              </small>
                            )}
                            {currentRun && stillPresent && (
                              <small className='text-amber-800'>
                                The latest scan still finds this issue; the case
                                cannot be resolved yet.
                              </small>
                            )}
                            {currentRun && !stillPresent && (
                              <small className='text-foreground'>
                                Latest scan did not find this category and
                                resource. Add the correction record above.
                              </small>
                            )}
                          </div>
                        )}
                        {exception.status === 'RESOLVED' && (
                          <p className='mt-2 text-xs text-muted-foreground'>
                            Resolved by an authorized operator on{' '}
                            {exception.resolvedAt
                              ? new Date(exception.resolvedAt).toLocaleString()
                              : 'recorded time'}
                            .
                          </p>
                        )}
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          </div>

          <OperationsActivity
            audit={audit}
            outbox={outbox}
            exceptions={exceptions}
            auditLoading={auditQuery.isLoading}
            onSelectCorrelation={setQueryText}
          />
          <p className='text-xs text-muted-foreground'>
            The console never forces a payment to succeed. Clearing inquiries
            read the simulator’s saved state; event retries are offered only for
            dead-letter records; exception resolution requires a fresh scan that
            no longer finds the issue.
          </p>
        </>
      )}
    </div>
  )
}

function MetricCard({
  label,
  value,
  display,
  note,
  icon,
  loading,
}: {
  label: string
  value?: number
  display?: string
  note: string
  icon: ReactNode
  loading: boolean
}) {
  return (
    <Card className='min-w-0'>
      <CardContent className='min-h-28 p-4'>
        <div className='flex items-center justify-between gap-2 text-sm text-muted-foreground'>
          <span>{label}</span>
          {icon}
        </div>
        <div
          className='mt-3 text-2xl font-semibold text-foreground'
          aria-live='polite'
        >
          {loading ? '…' : (display ?? value ?? '—')}
        </div>
        <p className='mt-1 text-xs text-muted-foreground'>{note}</p>
      </CardContent>
    </Card>
  )
}
