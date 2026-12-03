import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { HistoryPage } from '@/features/transactions/history-page'

export const Route = createFileRoute('/_authenticated/history')({
  validateSearch: z.object({
    accountId: z.string().optional().catch(undefined),
  }),
  component: HistoryPage,
})
