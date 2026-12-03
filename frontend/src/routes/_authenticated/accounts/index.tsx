import { createFileRoute } from '@tanstack/react-router'
import { PersonalAccounts } from '@/features/accounts/personal-accounts'

export const Route = createFileRoute('/_authenticated/accounts/')({
  component: () => <PersonalAccounts standalone />,
})
