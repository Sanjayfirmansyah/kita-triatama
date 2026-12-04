import * as React from "react"
import { Link, usePage } from "@inertiajs/react"
import { SearchIcon, XIcon } from "lucide-react"

import { NavMain } from "@/components/layout/nav-main"
import { NavUser } from "@/components/layout/nav-user"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { navigation } from "@/config/navigation"
import type { NavGroup, SharedProps } from "@/types"

export function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const { auth } = usePage<SharedProps>().props
  const [searchQuery, setSearchQuery] = React.useState("")

  const filteredNavigation = React.useMemo<readonly NavGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return navigation

    return navigation
      .map((group) => {
        const groupMatches = group.label.toLowerCase().includes(q)
        if (groupMatches) return group

        const matchedItems = group.items
          .map((item) => {
            const itemMatches = item.title.toLowerCase().includes(q)
            if (!item.items || item.items.length === 0) {
              return itemMatches ? item : null
            }

            if (itemMatches) return item

            const matchedSubs = item.items.filter((sub) =>
              sub.title.toLowerCase().includes(q)
            )
            if (matchedSubs.length === 0) return null

            return { ...item, items: matchedSubs }
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)

        if (matchedItems.length === 0) return null
        return { ...group, items: matchedItems }
      })
      .filter((group): group is NavGroup => group !== null)
  }, [searchQuery])

  return (
    <Sidebar variant="inset" {...props} collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
              <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-white dark:bg-[#1F2935]">
                <img
                  src="/images/brand/logo-icon-light.jpg"
                  alt="KITA ERP"
                  width={1024}
                  height={1024}
                  className="block size-full object-cover dark:hidden"
                />
                <img
                  src="/images/brand/logo-icon-dark.jpg"
                  alt="KITA ERP"
                  width={1024}
                  height={1024}
                  className="hidden size-full object-cover dark:block"
                />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-bold tracking-tight text-[#092f60] dark:text-[#edf5ff]">
                  KITA ERP
                </span>
                <span className="truncate text-[11px] font-medium text-[#159c9b] dark:text-[#4dd0cf]">
                  by Triatama Group
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <div className="px-1 pt-1 group-data-[collapsible=icon]:hidden">
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu sidebar..."
              aria-label="Cari menu sidebar"
              className="h-8 w-full rounded-lg border border-sidebar-border bg-white/90 pr-7 pl-8 text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-[#4386c4] focus:bg-white dark:bg-[#142b46] dark:focus:bg-[#17314e]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian menu"
                className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <ScrollArea className="h-full">
          <NavMain groups={filteredNavigation} searchQuery={searchQuery} />
        </ScrollArea>
      </SidebarContent>

      {auth.user && (
        <SidebarFooter>
          <NavUser user={auth.user} />
        </SidebarFooter>
      )}

      <SidebarRail className="hover:bg-transparent hover:after:bg-transparent" />
    </Sidebar>
  )
}
