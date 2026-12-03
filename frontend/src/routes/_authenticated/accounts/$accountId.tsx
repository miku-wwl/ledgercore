import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { AccountPage } from '@/features/accounts/accounts-page'

export const Route = createFileRoute('/_authenticated/accounts/$accountId')({
  validateSearch: z.object({
    transaction: z.string().optional().catch(undefined),
  }),
  component: AccountPage,
})
