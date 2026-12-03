import type { TransferIntent } from '@/api/client'
import { parseNzdToMinorUnits } from '@/lib/money'

const legacySlot = 'ledgercore.pending-transfer.v1'
const customerSlot = (customerId: string) =>
  `ledgercore.pending-transfer.v2:${customerId}`

export type StoredIntent = {
  customerId: string
  intent: TransferIntent
  idempotencyKey: string
}

type Available = {
  available: true
  hasLegacy: boolean
  hasUnreadable: boolean
  pending: StoredIntent | null
}

export type TransferStorage = Available | { available: false }

function decode(raw: string | null, customerId: string): StoredIntent | null {
  if (raw === null) return null
  try {
    const saved = JSON.parse(raw) as Partial<StoredIntent> | null
    if (
      saved?.customerId === customerId &&
      typeof saved.intent?.sourceAccountId === 'string' &&
      saved.intent.sourceAccountId &&
      typeof saved.intent.targetAccountId === 'string' &&
      saved.intent.targetAccountId &&
      typeof saved.intent.amount === 'string' &&
      parseNzdToMinorUnits(saved.intent.amount) &&
      typeof saved.idempotencyKey === 'string' &&
      /^[\x21-\x7e]{1,128}$/.test(saved.idempotencyKey)
    ) {
      return {
        customerId,
        intent: {
          sourceAccountId: saved.intent.sourceAccountId,
          targetAccountId: saved.intent.targetAccountId,
          amount: saved.intent.amount,
        },
        idempotencyKey: saved.idempotencyKey,
      }
    }
  } catch {
    // The caller keeps undecodable data for reconciliation.
  }
  return null
}

export function readTransferStorage(customerId: string): TransferStorage {
  try {
    const raw = sessionStorage.getItem(customerSlot(customerId))
    const pending = decode(raw, customerId)
    return {
      available: true,
      // A legacy entry has no trusted owner. Its contents are never parsed.
      hasLegacy: sessionStorage.getItem(legacySlot) !== null,
      hasUnreadable: raw !== null && pending === null,
      pending,
    }
  } catch {
    return { available: false }
  }
}

export function savePendingTransfer(
  saved: StoredIntent,
  acknowledged: boolean
) {
  const slot = customerSlot(saved.customerId)
  const state = readTransferStorage(saved.customerId)
  if (
    !state.available ||
    state.pending ||
    ((state.hasLegacy || state.hasUnreadable) && !acknowledged)
  ) {
    return false
  }
  try {
    if (state.hasUnreadable) {
      const raw = sessionStorage.getItem(slot)
      if (raw !== null) {
        sessionStorage.setItem(
          `ledgercore.pending-transfer.quarantine:${saved.customerId}:${saved.idempotencyKey}`,
          raw
        )
      }
    }
    sessionStorage.setItem(slot, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

export function clearPendingTransfer(saved: StoredIntent) {
  try {
    const slot = customerSlot(saved.customerId)
    const current = decode(sessionStorage.getItem(slot), saved.customerId)
    if (current?.idempotencyKey === saved.idempotencyKey) {
      sessionStorage.removeItem(slot)
    }
  } catch {
    // A retained request stays safe to recover with its original key.
  }
}
