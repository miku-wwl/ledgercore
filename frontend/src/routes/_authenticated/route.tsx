import { createFileRoute } from '@tanstack/react-router'
import { SessionGate } from '@/features/auth/session-gate'

export const Route = createFileRoute('/_authenticated')({
  component: SessionGate,
})
