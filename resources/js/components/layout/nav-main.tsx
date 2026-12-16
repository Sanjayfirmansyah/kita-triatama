import * as React from "react"
import { Link, usePage } from "@inertiajs/react"
import { ChevronRight } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  normalizeTabKey,
  useWorkspaceTabs,
} from "@/components/layout/workspace-tabs-provider"
import { getMenuIcon } from "@/lib/menu-icons"
import type { NavGroup, NavItem } from "@/types"

const menuButtonCollapsedClasses =
  "group-data-[collapsible=icon]:!size-8 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center"

const itemClasses = [
  "border border-transparent",
  "bg-transparent shadow-none",
  "text-[#455e7a] dark:text-[#9fb3c8]",
  "transition-all duration-150",
  "hover:!bg-white/90 dark:hover:!bg-[#17314e]",
  "hover:!border-[#d2e0ee] dark:hover:!border-[#29435f]",
  "hover:!shadow-xs",
  "hover:!text-[#092f60] dark:hover:!text-[#edf5ff]",
  "hover:[&_svg]:!text-[#07539a] dark:hover:[&_svg]:!text-[#4dd0cf]",
  "data-[active=true]:!bg-white dark:data-[active=true]:!bg-[#17314e]",
  "data-[active=true]:!border-[#c9dced] dark:data-[active=true]:!border-[#2e4d6e]",
  "data-[active=true]:!shadow-xs",
  "data-[active=true]:!text-[#092f60] dark:data-[active=true]:!text-[#edf5ff]",
  "data-[active=true]:!font-semibold",
  "data-[active=true]:[&_svg]:!text-[#159c9b] dark:data-[active=true]:[&_svg]:!text-[#4dd0cf]",
  "data-active:!bg-white dark:data-active:!bg-[#17314e]",
  "data-active:!border-[#c9dced] dark:data-active:!border-[#2e4d6e]",
  "data-active:!shadow-xs",
  "data-active:!text-[#092f60] dark:data-active:!text-[#edf5ff]",
  "data-active:!font-semibold",
  "data-active:[&_svg]:!text-[#159c9b] dark:data-active:[&_svg]:!text-[#4dd0cf]",
].join(" ")

type NavItemState = {
  isSearching: boolean
  isExactUrlActive: (target: string) => boolean
  openTabKeys: Set<string>
  closeOnMobile: () => void
}

function hasActiveChild(item: NavItem, isActive: (url: string) => boolean): boolean {
  return item.items?.some((child) =>
    child.items?.length ? hasActiveChild(child, isActive) : isActive(child.url)
  ) ?? false
}

function CollapsibleNavItem({
  item,
  isRoot = false,
  ...nav
}: NavItemState & {
  item: NavItem
  isRoot?: boolean
}) {
  const groupActive = hasActiveChild(item, nav.isExactUrlActive)
  const [open, setOpen] = React.useState(groupActive)
  const Icon = getMenuIcon(item.icon)
  const Row = isRoot ? SidebarMenuItem : SidebarMenuSubItem

  React.useEffect(() => {
    if (groupActive) {
      setOpen(true)
    }
  }, [groupActive])

  const effectiveOpen = nav.isSearching || open

  return (
    <Row>
      <Collapsible open={effectiveOpen} onOpenChange={setOpen}>
        <CollapsibleTrigger
          render={
            <SidebarMenuButton
              tooltip={isRoot ? item.title : undefined}
              isActive={groupActive}
              className={`${isRoot ? menuButtonCollapsedClasses : "h-7"} ${itemClasses}`}
            />
          }
        >
          {Icon && <Icon aria-hidden="true" />}
          <span className="truncate group-data-[collapsible=icon]:hidden">
            {item.title}
          </span>
          <ChevronRight
            aria-hidden="true"
            className={`ml-auto text-current transition-transform duration-200 group-data-[collapsible=icon]:hidden ${effectiveOpen ? "rotate-90" : ""}`}
          />
        </CollapsibleTrigger>

        <CollapsibleContent>
          <SidebarMenuSub className={isRoot ? undefined : "mx-2 px-1.5"}>
            {item.items?.map((subItem) => {
              if (subItem.items?.length) {
                return <CollapsibleNavItem key={subItem.id} item={subItem} {...nav} />
              }

              const subActive = nav.isExactUrlActive(subItem.url)
              const isOpenInTab =
                !subActive && nav.openTabKeys.has(normalizeTabKey(subItem.url))

              return (
                <SidebarMenuSubItem key={subItem.id}>
                  <SidebarMenuSubButton
                    render={
                      <Link href={subItem.url} onClick={nav.closeOnMobile} />
                    }
                    isActive={subActive}
                    className={itemClasses}
                  >
                    <span className="truncate">{subItem.title}</span>
                    {isOpenInTab && (
                      <span
                        title="Terbuka di tab"
                        className="ml-auto size-1.5 shrink-0 rounded-full bg-[#159c9b]"
                      />
                    )}
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </Row>
  )
}

function DropdownNavItem({
  item,
  isExactUrlActive,
  closeOnMobile,
}: Pick<NavItemState, "isExactUrlActive" | "closeOnMobile"> & { item: NavItem }) {
  if (item.items?.length) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className={hasActiveChild(item, isExactUrlActive) ? "bg-accent" : undefined}>
          {item.title}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-40 rounded-xl p-2">
          {item.items.map((child) => (
            <DropdownNavItem key={child.id} item={child} {...{ isExactUrlActive, closeOnMobile }} />
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  }

  return (
    <DropdownMenuItem
      render={<Link href={item.url} onClick={closeOnMobile} />}
      className={isExactUrlActive(item.url) ? "bg-accent" : undefined}
    >
      {item.title}
    </DropdownMenuItem>
  )
}

export function NavMain({
  groups,
  searchQuery = "",
}: {
  groups: readonly NavGroup[]
  searchQuery?: string
}) {
  const { url } = usePage()
  const pathname = url.split("?")[0]
  const { isMobile, setOpenMobile, state } = useSidebar()
  const { tabs } = useWorkspaceTabs()

  const openTabKeys = new Set(tabs.map((t) => t.key))
  const isIconCollapsed = state === "collapsed" && !isMobile
  const isSearching = searchQuery.trim().length > 0

  const isExactUrlActive = (target: string) => pathname === target
  const isSectionActive = (target: string) =>
    pathname === target || pathname.startsWith(`${target}/`)

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  if (groups.length === 0 && isSearching) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        Menu &ldquo;{searchQuery.trim()}&rdquo; tidak ditemukan.
      </div>
    )
  }

  return (
    <>
      {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel className="text-muted-foreground">
            {group.label}
          </SidebarGroupLabel>

          <SidebarMenu className="group-data-[collapsible=icon]:items-center">
            {group.items.map((item) => {
              const Icon = getMenuIcon(item.icon)
              const hasChildren = Boolean(item.items && item.items.length > 0)

              if (!hasChildren) {
                const active = isSectionActive(item.url)
                const isOpenInTab =
                  !active && openTabKeys.has(normalizeTabKey(item.url))

                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      render={<Link href={item.url} onClick={closeOnMobile} />}
                      isActive={active}
                      className={`${menuButtonCollapsedClasses} ${itemClasses}`}
                    >
                      {Icon && <Icon aria-hidden="true" />}
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {item.title}
                      </span>
                      {isOpenInTab && (
                        <span
                          title="Terbuka di tab"
                          className="ml-auto size-1.5 shrink-0 rounded-full bg-[#159c9b] group-data-[collapsible=icon]:hidden"
                        />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              }

              if (isIconCollapsed) {
                return (
                  <SidebarMenuItem key={item.id}>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <SidebarMenuButton
                            tooltip={item.title}
                            isActive={hasActiveChild(item, isExactUrlActive)}
                            className={`${menuButtonCollapsedClasses} ${itemClasses}`}
                          />
                        }
                      >
                        {Icon && <Icon aria-hidden="true" />}
                        <span className="group-data-[collapsible=icon]:hidden">
                          {item.title}
                        </span>
                      </DropdownMenuTrigger>

                      <DropdownMenuContent
                        side="right"
                        align="start"
                        className="w-52 rounded-xl p-2"
                      >
                        {item.items?.map((subItem) => (
                          <DropdownNavItem key={subItem.id} item={subItem} {...{ isExactUrlActive, closeOnMobile }} />
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuItem>
                )
              }

              return (
                <CollapsibleNavItem
                  key={item.id}
                  item={item}
                  isRoot
                  isSearching={isSearching}
                  isExactUrlActive={isExactUrlActive}
                  openTabKeys={openTabKeys}
                  closeOnMobile={closeOnMobile}
                />
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}
