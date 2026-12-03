import { createFileRoute } from '@tanstack/react-router'
import { PaymentsPage } from '@/features/payments/payments-page'
import { useCustomer } from '@/features/auth/customer'

export const Route = createFileRoute('/_authenticated/payments')({
  component: Screen,
})

// TanStack file routes export their route registration.
// eslint-disable-next-line react-refresh/only-export-components
function Screen() {
  const { id } = useCustomer()
  return <PaymentsPage customerId={id} />
}
