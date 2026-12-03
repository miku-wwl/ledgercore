import { type QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'
import { NavigationProgress } from '@/components/navigation-progress'
import { GeneralError } from '@/features/errors/general-error'
import { NotFoundError } from '@/features/errors/not-found-error'
import { Skeleton } from '@/components/ui/skeleton'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    component: Root,
    notFoundComponent: NotFoundError,
    errorComponent: GeneralError,
    pendingComponent: () => (
      <Skeleton className='mx-4 my-6 h-48' aria-label='Loading page' />
    ),
  }
)

// TanStack file routes export their route registration.
// eslint-disable-next-line react-refresh/only-export-components
function Root() {
  return (
    <>
      <NavigationProgress />
      <Outlet />
      <Toaster duration={5000} position='top-right' />
    </>
  )
}
