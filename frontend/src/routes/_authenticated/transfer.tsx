import { createFileRoute } from '@tanstack/react-router'
import { TransferPage } from '@/features/transfers/transfers-page'

export const Route = createFileRoute('/_authenticated/transfer')({
  component: TransferPage,
})
