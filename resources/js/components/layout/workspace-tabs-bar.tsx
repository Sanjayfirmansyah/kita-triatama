import * as React from "react"
import { usePage } from "@inertiajs/react"
import { FileTextIcon, XIcon, type LucideIcon } from "lucide-react"

import {
  MAX_WORKSPACE_TABS,
  normalizeTabKey,
  useWorkspaceTabs,
} from "@/components/layout/workspace-tabs-provider"
import { getMenuIcon } from "@/lib/menu-icons"
import { getNavLinks } from "@/config/navigation"
import type { SharedProps } from "@/types"

export function WorkspaceTabsBar() {
  const { navigation = [] } = usePage<SharedProps>().props
  const {
    tabs,
    activeKey,
    limitNotice,
    switchTab,
    closeTab,
    closeOtherTabs,
    dismissNotice,
  } = useWorkspaceTabs()

  const iconByPath = React.useMemo(() => {
    const map = new Map<string, LucideIcon>()
    for (const group of navigation) {
      for (const item of group.items) {
        const Icon = getMenuIcon(item.icon)
        if (Icon && item.url !== "#") {
          map.set(normalizeTabKey(item.url), Icon)
        }
      }
      for (const { item, icon } of getNavLinks(group.items)) {
        const Icon = getMenuIcon(icon)
        if (Icon) map.set(normalizeTabKey(item.url), Icon)
      }
    }
    return map
  }, [navigation])

  if (tabs.length === 0) {
    return null
  }

  return (
    <div className="shrink-0 border-b border-border/80 bg-[#edf4fc]/70 dark:bg-[#0d2037]/85">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
        <div
          role="tablist"
          aria-label="Tab menu terbuka"
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const isActive = tab.key === activeKey
            const Icon = iconByPath.get(tab.key) ?? FileTextIcon
            const canClose = tabs.length > 1 || tab.key !== "/dashboard"

            return (
              <div
                key={tab.key}
                role="presentation"
                onAuxClick={(e) => {
                  if (e.button === 1 && canClose) {
                    e.preventDefault()
                    closeTab(tab.key)
                  }
                }}
                className={[
                  "group relative flex max-w-[200px] shrink-0 items-center rounded-lg border text-xs transition-all",
                  isActive
                    ? "border-[#c9dced] bg-white font-semibold text-[#092f60] shadow-2xs dark:border-[#2e4d6e] dark:bg-[#142b46] dark:text-[#edf5ff]"
                    : "border-transparent bg-transparent text-[#4d6681] hover:border-[#d5e2f0] hover:bg-white/70 hover:text-[#092f60] dark:text-[#9fb3c8] dark:hover:border-[#243d59] dark:hover:bg-[#17314e]/70 dark:hover:text-[#edf5ff]",
                ].join(" ")}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-[#159c9b] dark:bg-[#2ec4c2]"
                  />
                )}

                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => switchTab(tab)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1.5 pr-1.5 pl-2.5 text-left"
                >
                  <Icon
                    aria-hidden="true"
                    className={[
                      "size-3.5 shrink-0",
                      isActive
                        ? "text-[#159c9b] dark:text-[#4dd0cf]"
                        : "text-current opacity-75",
                    ].join(" ")}
                  />
                  <span className="truncate">{tab.title}</span>
                </button>

                {canClose && (
                  <button
                    type="button"
                    onClick={() => closeTab(tab.key)}
                    aria-label={`Tutup tab ${tab.title}`}
                    title={`Tutup tab ${tab.title}`}
                    className="mr-1 grid size-5 shrink-0 cursor-pointer place-items-center rounded-md text-current/60 transition-colors hover:bg-[#092f60]/10 hover:text-[#092f60] dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className="hidden rounded-md border border-border/80 bg-card/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block"
            title={`Maksimal ${MAX_WORKSPACE_TABS} tab menu terbuka sekaligus`}
          >
            {tabs.length}/{MAX_WORKSPACE_TABS} tab
          </span>

          {tabs.length > 1 && (
            <button
              type="button"
              onClick={() => closeOtherTabs(activeKey)}
              className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              Tutup lain
            </button>
          )}
        </div>
      </div>

      {limitNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-t border-[#f5b313]/30 bg-[#f5b313]/12 px-4 py-1 text-[11px] text-[#7c5900] dark:bg-[#f5b313]/15 dark:text-[#f5c54e]"
        >
          <span>{limitNotice}</span>
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Tutup pemberitahuan"
            className="cursor-pointer rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <XIcon className="size-3" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
