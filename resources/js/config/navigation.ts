export { getMenuIcon, MENU_ICON_OPTIONS } from "@/lib/menu-icons"

import type { NavItem } from "@/types"

export function getNavLinks(
  items: readonly NavItem[],
  parents: readonly NavItem[] = []
): { item: NavItem; path: string; icon?: string | null }[] {
  return items.flatMap((item) => {
    const trail = [...parents, item]
    return item.items?.length
      ? getNavLinks(item.items, trail)
      : [{
          item,
          path: trail.map((node) => node.title).join(" / "),
          icon: item.icon ?? trail.find((node) => node.icon)?.icon,
        }]
  })
}
