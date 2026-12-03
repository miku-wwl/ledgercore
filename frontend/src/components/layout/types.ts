import { type LinkProps } from '@tanstack/react-router'

type BaseNavItem = {
  title: string
  badge?: string
  icon?: React.ElementType
}

type NavLink = BaseNavItem & {
  url: LinkProps['to']
  items?: never
}

type NavCollapsible = BaseNavItem & {
  items: (BaseNavItem & { url: LinkProps['to'] })[]
  url?: never
}

type NavItem = NavCollapsible | NavLink

type NavGroup = { title: string; items: NavItem[] }

export type Workspace = {
  name: string
  description: string
  icon: React.ElementType
  groups: NavGroup[]
  identity: { name: string; detail: string }
  signOut: { label: string; pending: boolean; run: () => void }
}

export type { NavGroup, NavItem, NavCollapsible, NavLink }
