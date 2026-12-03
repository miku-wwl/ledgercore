import { createFileRoute } from '@tanstack/react-router'
import { OrganizationPage } from '@/features/organizations/organizations-page'

export const Route = createFileRoute('/_authenticated/organizations')({
  component: OrganizationPage,
})
