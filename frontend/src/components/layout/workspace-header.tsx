import { LogOut } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import type { Workspace } from './types'

export function WorkspaceHeader({
  children,
  signOut,
}: {
  children?: React.ReactNode
  signOut: Workspace['signOut']
}) {
  const { state, isMobile } = useSidebar()
  return (
    <Header fixed>
      <Search />
      <div className='ms-auto flex items-center gap-2'>
        {children}
        <ThemeSwitch />
        {(isMobile || state === 'collapsed') && (
          <Button
            variant='ghost'
            size='icon'
            onClick={signOut.run}
            disabled={signOut.pending}
            aria-label={signOut.label}
          >
            <LogOut />
          </Button>
        )}
      </div>
    </Header>
  )
}
