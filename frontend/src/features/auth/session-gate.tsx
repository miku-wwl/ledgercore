import { useEffect, useLayoutEffect, useState } from 'react'
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Outlet, useRouter } from '@tanstack/react-router'
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  Building2,
  CreditCard,
  Landmark,
  LayoutDashboard,
  ShieldAlert,
  WalletCards,
} from 'lucide-react'
import {
  getCurrentCustomer,
  getOrganizations,
  setActiveCustomer,
  signOut,
  type Customer,
} from '@/api/client'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { Main } from '@/components/layout/main'
import type { NavGroup, Workspace } from '@/components/layout/types'
import { WorkspaceHeader } from '@/components/layout/workspace-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AuthLayout } from './auth-layout'
import { CustomerContext } from './customer'
import { AuthPage } from './sign-in'

const signal = 'ledgercore:session-change'

export function SessionGate() {
  const router = useRouter()
  const sessionClient = useQueryClient()
  const session = useQuery({
    queryKey: ['me'],
    queryFn: getCurrentCustomer,
    staleTime: 0,
    refetchOnWindowFocus: 'always',
  })

  useEffect(() => {
    function sessionChanged(event: StorageEvent) {
      if (event.key !== signal) return
      setActiveCustomer(null)
      sessionClient.clear()
      window.location.reload()
    }

    window.addEventListener('storage', sessionChanged)
    return () => window.removeEventListener('storage', sessionChanged)
  }, [sessionClient])

  if (session.isPending)
    return (
      <AuthLayout>
        <Skeleton className='h-52' aria-label='Checking your session' />
      </AuthLayout>
    )
  if (session.isError)
    return (
      <AuthLayout>
        <Alert variant='destructive' role='alert'>
          <AlertTitle>LedgerCore is unavailable</AlertTitle>
          <AlertDescription>
            <p>We could not verify your session.</p>
            <Button variant='outline' onClick={() => void session.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      </AuthLayout>
    )
  if (!session.data)
    return (
      <AuthPage
        onAuthenticated={(customer) => {
          sessionClient.setQueryData(['me'], customer)
          localStorage.setItem(signal, crypto.randomUUID())
        }}
      />
    )

  return (
    <CustomerSession
      key={session.data.id}
      customer={session.data}
      onSignedOut={() => {
        sessionClient.setQueryData(['me'], null)
        void router.navigate({ to: '/', replace: true })
        localStorage.setItem(signal, crypto.randomUUID())
      }}
    />
  )
}

function CustomerSession({
  customer,
  onSignedOut,
}: {
  customer: Customer
  onSignedOut: () => void
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: false,
            refetchOnWindowFocus: false,
          },
          mutations: { retry: false },
        },
      })
  )

  useLayoutEffect(() => {
    setActiveCustomer(customer.id)
    return () => {
      setActiveCustomer(null)
      // StrictMode replays initial effects. Query isolation is provided by this client instance.
    }
  }, [customer.id])

  return (
    <CustomerContext value={customer}>
      <QueryClientProvider client={client}>
        <BankingWorkspace customer={customer} onSignedOut={onSignedOut} />
      </QueryClientProvider>
    </CustomerContext>
  )
}

function BankingWorkspace({
  customer,
  onSignedOut,
}: {
  customer: Customer
  onSignedOut: () => void
}) {
  const client = useQueryClient()
  const organizations = useQuery({
    queryKey: ['organizations'],
    queryFn: getOrganizations,
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  })
  const roles = new Set(
    organizations.data?.flatMap((organization) => organization.roles ?? [])
  )
  const logout = useMutation({
    mutationFn: async () => {
      setActiveCustomer(null)
      await client.cancelQueries()
      await signOut()
    },
    onSuccess: () => {
      client.clear()
      onSignedOut()
    },
    onError: () => setActiveCustomer(customer.id),
  })

  const enterprise: NavGroup['items'] = [
    { title: 'Organizations', url: '/organizations', icon: Building2 },
  ]
  if (
    roles.has('PAYROLL_MAKER') ||
    roles.has('PAYROLL_APPROVER') ||
    roles.has('OPERATIONS')
  )
    enterprise.push({ title: 'Payroll', url: '/payroll', icon: Banknote })
  if (
    roles.has('PAYMENT_MAKER') ||
    roles.has('PAYMENT_APPROVER') ||
    roles.has('OPERATIONS')
  )
    enterprise.push({ title: 'Payments', url: '/payments', icon: CreditCard })
  if (roles.has('OPERATIONS'))
    enterprise.push({
      title: 'Operations',
      url: '/operations',
      icon: ShieldAlert,
    })

  const workspace: Workspace = {
    name: 'LedgerCore',
    description: 'NZD banking simulation',
    icon: Landmark,
    identity: { name: customer.displayName, detail: customer.email },
    groups: [
      {
        title: 'Banking',
        items: [
          { title: 'Overview', url: '/', icon: LayoutDashboard },
          { title: 'Accounts', url: '/accounts', icon: WalletCards },
          { title: 'Transfer', url: '/transfer', icon: ArrowLeftRight },
          { title: 'History', url: '/history', icon: Activity },
        ],
      },
      { title: 'Enterprise', items: enterprise },
    ],
    signOut: {
      label: 'Sign out',
      pending: logout.isPending,
      run: () => logout.mutate(),
    },
  }

  return (
    <AuthenticatedLayout workspace={workspace}>
      <WorkspaceHeader signOut={workspace.signOut}>
        <Badge variant='outline' className='hidden sm:inline-flex'>
          Simulation
        </Badge>
      </WorkspaceHeader>
      <Main id='content' className='min-w-0'>
        {logout.isError && (
          <Alert className='mb-4' variant='destructive' role='alert'>
            <AlertTitle>Sign-out did not complete</AlertTitle>
            <AlertDescription>Try signing out again.</AlertDescription>
          </Alert>
        )}
        <Outlet />
      </Main>
    </AuthenticatedLayout>
  )
}
