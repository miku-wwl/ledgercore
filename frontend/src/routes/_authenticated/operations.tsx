import { createFileRoute } from '@tanstack/react-router'
import { OperationsPage } from '@/features/operations/operations-page'
import { useCustomer } from '@/features/auth/customer'

export const Route = createFileRoute('/_authenticated/operations')({
  component: Screen,
})

// TanStack file routes export their route registration.
// eslint-disable-next-line react-refresh/only-export-components
function Screen() {
  const { id } = useCustomer()
  return <OperationsPage customerId={id} />
}
