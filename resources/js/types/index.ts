import type { LucideIcon } from "lucide-react"

export interface AuthUser {
  id: number
  name: string
  email: string
  roles: string[]
  permissions: string[]
  two_factor_enabled: boolean
}

export interface FlashMessages {
  success?: string | null
  error?: string | null
  status?: string | null
}

export interface SharedProps {
  auth: {
    user: AuthUser | null
  }
  flash: FlashMessages
  appName: string
  turnstileSiteKey: string | null
  [key: string]: unknown
}

export interface NavSubItem {
  title: string
  url: string
}

export interface NavItem {
  title: string
  url: string
  icon?: LucideIcon
  badge?: string
  items?: readonly NavSubItem[]
}

export interface NavGroup {
  label: string
  items: readonly NavItem[]
}
