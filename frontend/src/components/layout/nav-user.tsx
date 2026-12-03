import { LogOut } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuAction,
} from '@/components/ui/sidebar'
import type { Workspace } from './types'

export function NavUser({
  identity,
  signOut,
}: Pick<Workspace, 'identity' | 'signOut'>) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size='lg'
          className='pointer-events-none pe-8'
          asChild
        >
          <div>
            <Avatar className='size-8 rounded-lg'>
              <AvatarFallback className='rounded-lg'>
                {identity.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className='grid flex-1 text-start text-sm leading-tight'>
              <span className='truncate font-semibold' title={identity.name}>
                {identity.name}
              </span>
              <span className='truncate text-xs' title={identity.detail}>
                {identity.detail}
              </span>
            </div>
          </div>
        </SidebarMenuButton>
        <SidebarMenuAction
          className='group-data-[collapsible=icon]:hidden'
          disabled={signOut.pending}
          aria-label={signOut.label}
          title={signOut.label}
          onClick={signOut.run}
        >
          <LogOut />
        </SidebarMenuAction>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
