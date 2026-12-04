import * as React from "react"
import { router } from "@inertiajs/react"

export const MAX_WORKSPACE_TABS = 4
const STORAGE_KEY = "kita_erp_workspace_tabs"

export interface WorkspaceTab {
  key: string
  url: string
  title: string
}

interface WorkspaceTabsContextValue {
  tabs: WorkspaceTab[]
  activeKey: string
  limitNotice: string | null
  registerTab: (url: string, title: string) => void
  switchTab: (tab: WorkspaceTab) => void
  closeTab: (key: string) => void
  closeOtherTabs: (keepKey: string) => void
  clearTabs: () => void
  dismissNotice: () => void
}

const WorkspaceTabsContext = React.createContext<
  WorkspaceTabsContextValue | undefined
>(undefined)

export function normalizeTabKey(url: string): string {
  const path = url.split("?")[0].split("#")[0] || "/"
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1)
  }
  return path
}

function readStoredTabs(): WorkspaceTab[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is WorkspaceTab =>
          Boolean(item) &&
          typeof item.key === "string" &&
          typeof item.url === "string" &&
          typeof item.title === "string"
      )
      .slice(0, MAX_WORKSPACE_TABS)
  } catch {
    return []
  }
}

function writeStoredTabs(tabs: WorkspaceTab[]) {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tabs))
  } catch {
    // Ignore storage quota errors
  }
}

export function WorkspaceTabsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [tabs, setTabs] = React.useState<WorkspaceTab[]>(() => readStoredTabs())
  const [activeKey, setActiveKey] = React.useState<string>("")
  const [limitNotice, setLimitNotice] = React.useState<string | null>(null)
  const noticeTimerRef = React.useRef<number | null>(null)
  const activeKeyRef = React.useRef<string>("")

  activeKeyRef.current = activeKey

  const showLimitNotice = React.useCallback((message: string) => {
    setLimitNotice(message)
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setLimitNotice(null)
    }, 3500)
  }, [])

  React.useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    writeStoredTabs(tabs)
  }, [tabs])

  const registerTab = React.useCallback(
    (url: string, title: string) => {
      const key = normalizeTabKey(url)
      setActiveKey(key)

      setTabs((prev) => {
        const existingIndex = prev.findIndex((t) => t.key === key)
        if (existingIndex !== -1) {
          const existing = prev[existingIndex]
          if (existing.url === url && existing.title === title) {
            return prev
          }
          const next = [...prev]
          next[existingIndex] = { key, url, title }
          return next
        }

        if (prev.length < MAX_WORKSPACE_TABS) {
          return [...prev, { key, url, title }]
        }

        const replaceIndex = prev.findIndex(
          (t) => t.key !== activeKeyRef.current
        )
        const targetIndex = replaceIndex !== -1 ? replaceIndex : 0
        const replaced = prev[targetIndex]
        const next = prev.filter((_, idx) => idx !== targetIndex)
        next.push({ key, url, title })

        showLimitNotice(
          `Maksimal ${MAX_WORKSPACE_TABS} tab menu. Tab "${replaced.title}" diganti.`
        )
        return next
      })
    },
    [showLimitNotice]
  )

  const switchTab = React.useCallback(
    (tab: WorkspaceTab) => {
      if (tab.key === activeKeyRef.current) return
      router.visit(tab.url, { preserveScroll: true })
    },
    []
  )

  const closeTab = React.useCallback((key: string) => {
    let nextUrlToVisit: string | null = null

    setTabs((prev) => {
      const index = prev.findIndex((t) => t.key === key)
      if (index === -1) return prev

      if (prev.length === 1) {
        if (key === "/dashboard") {
          return prev
        }
        nextUrlToVisit = "/dashboard"
        return [{ key: "/dashboard", url: "/dashboard", title: "Beranda" }]
      }

      const next = prev.filter((t) => t.key !== key)

      if (key === activeKeyRef.current) {
        const fallback = next[Math.max(0, index - 1)] ?? next[0]
        nextUrlToVisit = fallback?.url ?? "/dashboard"
      }

      return next
    })

    if (nextUrlToVisit) {
      router.visit(nextUrlToVisit, { preserveScroll: true })
    }
  }, [])

  const closeOtherTabs = React.useCallback((keepKey: string) => {
    setTabs((prev) => prev.filter((t) => t.key === keepKey))
  }, [])

  const clearTabs = React.useCallback(() => {
    setTabs([])
    setActiveKey("")
    setLimitNotice(null)
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(STORAGE_KEY)
      } catch {
        // Ignore
      }
    }
  }, [])

  const dismissNotice = React.useCallback(() => {
    setLimitNotice(null)
  }, [])

  const value = React.useMemo(
    () => ({
      tabs,
      activeKey,
      limitNotice,
      registerTab,
      switchTab,
      closeTab,
      closeOtherTabs,
      clearTabs,
      dismissNotice,
    }),
    [
      tabs,
      activeKey,
      limitNotice,
      registerTab,
      switchTab,
      closeTab,
      closeOtherTabs,
      clearTabs,
      dismissNotice,
    ]
  )

  return (
    <WorkspaceTabsContext.Provider value={value}>
      {children}
    </WorkspaceTabsContext.Provider>
  )
}

export function useWorkspaceTabs() {
  const ctx = React.useContext(WorkspaceTabsContext)
  if (!ctx) {
    throw new Error(
      "useWorkspaceTabs must be used within WorkspaceTabsProvider"
    )
  }
  return ctx
}
