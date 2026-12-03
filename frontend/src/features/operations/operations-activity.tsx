import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type {
  AuditEvent,
  ReconciliationException,
  OutboxEvent,
} from '@/api/client'
import { CorrelationButton, statusTone } from './operations-display'

type TimelineItem = {
  id: string
  occurredAt: string
  kind: string
  title: string
  state: string
  correlationId?: string
}

export function OperationsActivity({
  audit,
  outbox,
  exceptions,
  auditLoading,
  onSelectCorrelation,
}: {
  audit: AuditEvent[]
  outbox: OutboxEvent[]
  exceptions: ReconciliationException[]
  auditLoading: boolean
  onSelectCorrelation: (value: string) => void
}) {
  const timeline: TimelineItem[] = [
    ...outbox.map((event) => ({
      id: event.id ?? `${event.eventType}-${event.createdAt}`,
      occurredAt: event.createdAt ?? '',
      kind: 'Outbox event',
      title: event.eventType ?? 'Event',
      state: event.status ?? 'UNKNOWN',
      correlationId: event.correlationId,
    })),
    ...audit.map((event: AuditEvent) => ({
      id: event.id,
      occurredAt: event.occurredAt,
      kind: 'Audit',
      title: event.action,
      state: event.resourceType,
      correlationId: event.correlationId,
    })),
    ...exceptions.map((exception) => ({
      id: exception.id ?? `${exception.category}-${exception.detectedAt}`,
      occurredAt: exception.detectedAt ?? '',
      kind: 'Reconciliation',
      title: exception.category ?? 'Exception',
      state: exception.status ?? 'OPEN',
    })),
  ]
    .filter((item) => item.occurredAt)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
    .slice(0, 30)

  return (
    <div className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
      <Card className='min-w-0'>
        <CardHeader>
          <CardDescription>
            Durable operation, audit and exception records
          </CardDescription>
          <CardTitle>Incident timeline</CardTitle>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className='text-sm text-muted-foreground'>
              No incidents or organization events are recorded yet.
            </p>
          ) : (
            <ol className='grid grid-cols-1 gap-0'>
              {timeline.map((item) => (
                <li
                  key={`${item.kind}-${item.id}`}
                  className='grid grid-cols-[18px_1fr] gap-3 border-l pl-3 last:border-l-0'
                >
                  <span className='mt-1 -ml-[21px] h-3 w-3 rounded-full border-2 border-emerald-700 bg-card' />
                  <div className='min-w-0 border-b pb-3'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Badge variant='outline'>{item.kind}</Badge>
                      <Badge
                        variant='outline'
                        className={statusTone(item.state)}
                      >
                        {item.state}
                      </Badge>
                      <time className='text-xs text-muted-foreground'>
                        {new Date(item.occurredAt).toLocaleString()}
                      </time>
                    </div>
                    <p className='mt-1 truncate text-sm font-medium'>
                      {item.title}
                    </p>
                    {item.correlationId && (
                      <CorrelationButton
                        value={item.correlationId}
                        onSelect={onSelectCorrelation}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
      <Card className='min-w-0'>
        <CardHeader>
          <CardDescription>Recent organization audit entries</CardDescription>
          <CardTitle>Audit history</CardTitle>
        </CardHeader>
        <CardContent>
          {auditLoading ? (
            <p role='status' className='text-sm text-muted-foreground'>
              Loading audit history…
            </p>
          ) : audit.length === 0 ? (
            <p className='text-sm text-muted-foreground'>
              No audit actions have been recorded.
            </p>
          ) : (
            <div className='grid grid-cols-1 gap-3'>
              {audit.slice(0, 20).map((event) => (
                <div key={event.id} className='border-b pb-3 last:border-b-0'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <strong className='text-sm'>{event.action}</strong>
                    <time className='text-xs text-muted-foreground'>
                      {new Date(event.occurredAt).toLocaleString()}
                    </time>
                  </div>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {event.resourceType} ·{' '}
                    {event.resourceId ?? 'resource not specified'} · actor{' '}
                    {event.actorCustomerId ?? 'system'}
                  </p>
                  <CorrelationButton
                    value={event.correlationId}
                    onSelect={onSelectCorrelation}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
