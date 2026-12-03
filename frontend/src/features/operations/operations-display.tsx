import { ArrowRight } from 'lucide-react'
import { formatNzd } from '@/lib/money'

export function statusTone(status?: string): string {
  if (status === 'DEAD' || status === 'UNKNOWN' || status === 'OPEN')
    return 'border-amber-400/50 bg-amber-500/10 text-amber-900 dark:text-amber-200'
  if (status === 'DELIVERED' || status === 'RESOLVED' || status === 'SETTLED')
    return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
  return 'border-border bg-muted text-foreground'
}

export function formatMinor(minor?: number): string | undefined {
  if (minor === undefined || !Number.isSafeInteger(minor)) return undefined
  const units = BigInt(minor)
  const absolute = units < 0n ? -units : units
  const formatted = formatNzd(
    `${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`
  )
  return units < 0n ? '−' + formatted : formatted
}

export function CorrelationButton({
  value,
  onSelect,
}: {
  value?: string
  onSelect: (value: string) => void
}) {
  if (!value)
    return (
      <span className='text-xs text-muted-foreground'>No correlation ID</span>
    )
  return (
    <button
      type='button'
      className='mt-1 inline-flex max-w-full items-center gap-1 text-left text-xs text-foreground underline underline-offset-2'
      onClick={() => onSelect(value)}
      title='Use this ID in operation search'
    >
      <code className='max-w-48 truncate'>{value}</code>
      <ArrowRight size={12} />
    </button>
  )
}
