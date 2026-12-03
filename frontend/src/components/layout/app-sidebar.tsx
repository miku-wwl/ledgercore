import { useLayout } from '@/context/layout-provider'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar'
import { AppTitle } from './app-title'
import { NavGroup } from './nav-group'
import { NavUser } from './nav-user'
import type { Workspace } from './types'

export function AppSidebar({ workspace }: { workspace: Workspace }) {
  const { collapsible, variant } = useLayout()
  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <AppTitle
          name={workspace.name}
          description={workspace.description}
          icon={workspace.icon}
        />
      </SidebarHeader>
      <SidebarContent role='navigation' aria-label='Main navigation'>
        {workspace.groups.map((props) => (
          <NavGroup key={props.title} {...props} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser identity={workspace.identity} signOut={workspace.signOut} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
