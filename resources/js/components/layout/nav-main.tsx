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
import type { NavGroup } from "@/types"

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

  const isExactUrlActive = (target: string) => pathname === target
  const isSectionActive = (target: string) =>
    pathname === target || pathname.startsWith(`${target}/`)

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  if (groups.length === 0 && searchQuery.trim()) {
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
              const Icon = item.icon
              const hasChildren = Boolean(item.items && item.items.length > 0)

              if (!hasChildren) {
                const active = isSectionActive(item.url)
                const isOpenInTab =
                  !active && openTabKeys.has(normalizeTabKey(item.url))

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      render={<Link href={item.url} onClick={closeOnMobile} />}
                      isActive={active}
                      className={`${menuButtonCollapsedClasses} ${itemClasses}`}
                    >
                      {Icon && <Icon />}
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

              const groupActive = isSectionActive(item.url)

              if (isIconCollapsed) {
                return (
                  <SidebarMenuItem key={item.title}>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <SidebarMenuButton
                            tooltip={item.title}
                            isActive={groupActive}
                            className={`${menuButtonCollapsedClasses} ${itemClasses}`}
                          />
                        }
                      >
                        {Icon && <Icon />}
                        <span className="group-data-[collapsible=icon]:hidden">
                          {item.title}
                        </span>
                      </DropdownMenuTrigger>

                      <DropdownMenuContent
                        side="right"
                        align="start"
                        className="w-48 rounded-xl p-2"
                      >
                        {item.items?.map((subItem) => {
                          const subActive = isExactUrlActive(subItem.url)

                          return (
                            <DropdownMenuItem
                              key={subItem.title}
                              render={
                                <Link
                                  href={subItem.url}
                                  onClick={closeOnMobile}
                                />
                              }
                              className={subActive ? "bg-accent" : undefined}
                            >
                              {subItem.title}
                            </DropdownMenuItem>
                          )
                        })}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuItem>
                )
              }

              return (
                <Collapsible
                  key={item.title}
                  className="group/collapsible"
                  defaultOpen={groupActive}
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger
                      render={
                        <SidebarMenuButton
                          tooltip={item.title}
                          isActive={groupActive}
                          className={`${menuButtonCollapsedClasses} ${itemClasses}`}
                        />
                      }
                    >
                      {Icon && <Icon />}
                      <span className="group-data-[collapsible=icon]:hidden">
                        {item.title}
                      </span>
                      <ChevronRight className="ml-auto text-current transition-transform duration-200 group-data-open/collapsible:rotate-90 group-data-[collapsible=icon]:hidden" />
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.items?.map((subItem) => {
                          const subActive = isExactUrlActive(subItem.url)

                          return (
                            <SidebarMenuSubItem key={subItem.title}>
                              <SidebarMenuSubButton
                                render={
                                  <Link
                                    href={subItem.url}
                                    onClick={closeOnMobile}
                                  />
                                }
                                isActive={subActive}
                                className={itemClasses}
                              >
                                <span>{subItem.title}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          )
                        })}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}
