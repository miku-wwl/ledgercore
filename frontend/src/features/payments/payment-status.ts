import type { CorporatePayment } from '@/api/client'

export function paymentStatusLabel(payment: CorporatePayment): {
  label: string
  detail: string
  tone: string
} {
  if (payment.externalStatus === 'UNKNOWN') {
    return {
      label: 'Outcome unknown',
      detail: 'Check the saved operation before taking another action.',
      tone: 'border-border bg-muted text-amber-900',
    }
  }
  if (
    payment.externalStatus === 'PENDING' ||
    payment.externalStatus === 'ACCEPTED'
  ) {
    return {
      label:
        payment.externalStatus === 'ACCEPTED'
          ? 'Accepted by clearing'
          : 'Pending at clearing',
      detail: 'Acceptance does not confirm settlement.',
      tone: 'border-blue-200 bg-blue-50 text-blue-900',
    }
  }
  if (payment.status === 'COMPLETED') {
    return {
      label: 'Settled',
      detail: 'Settled by clearing and posted to the ledger.',
      tone: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    }
  }
  if (payment.externalStatus === 'SETTLED') {
    return {
      label: 'Settled externally, posting pending',
      detail:
        'Clearing settled; the bank settlement journal is still owed. Do not resend or refund.',
      tone: 'border-border bg-muted text-amber-900',
    }
  }
  if (payment.status === 'REJECTED') {
    return {
      label: 'Rejected',
      detail: payment.bookingJournalEntryId
        ? 'Rejected by clearing; the booking was refunded.'
        : 'Rejected before booking.',
      tone: 'border-rose-200 bg-rose-50 text-destructive',
    }
  }
  if (payment.externalStatus === 'REJECTED') {
    return {
      label: 'Rejected externally, refund pending',
      detail:
        'Clearing rejected the payment; the refund journal is still owed.',
      tone: 'border-border bg-muted text-amber-900',
    }
  }
  if (payment.status === 'PENDING_CLEARING') {
    return {
      label: 'Pending clearing',
      detail: 'The booking remains payable until a terminal outcome arrives.',
      tone: 'border-amber-200 bg-amber-50 text-amber-900',
    }
  }
  return {
    label: payment.status ?? 'Unknown state',
    detail: 'Review the approval history before proceeding.',
    tone: 'border-slate-200 bg-slate-50 text-slate-800',
  }
}
