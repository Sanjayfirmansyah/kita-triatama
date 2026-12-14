export interface AuthUser {
  id: number
  code?: string | null
  name: string
  email: string
  roles: string[]
  permissions: string[]
  two_factor_enabled: boolean
}

export interface FlashMessages {
  success?: string | null
  error?: string | null
  warning?: string | null
  info?: string | null
  status?: string | null
}

export interface NavSubItem {
  id: number
  title: string
  url: string
  permission_name?: string | null
}

export interface NavItem {
  id: number
  title: string
  url: string
  icon?: string | null
  badge?: string | null
  permission_name?: string | null
  items?: readonly NavSubItem[]
}

export interface NavGroup {
  label: string
  items: readonly NavItem[]
}

export interface SharedProps {
  auth: {
    user: AuthUser | null
  }
  navigation: readonly NavGroup[]
  flash: FlashMessages
  appName: string
  turnstileSiteKey: string | null
  [key: string]: unknown
}
