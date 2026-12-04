import { HeaderSearch } from "@/components/layout/header-search"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { ThemeToggle } from "@/components/ui/theme-toggle"

export function AppHeader({ title }: { title: string }) {
  return (
    <header className="flex h-14 shrink-0 items-center border-b border-border/80 bg-card/85 backdrop-blur-xs">
      <div className="flex w-full items-center gap-3 px-4">
        <SidebarTrigger className="size-8 shrink-0 text-[#092f60] dark:text-[#edf5ff]" />
        <div className="h-5 w-px bg-border" />
        <div className="flex min-w-0 items-center">
          <h1 className="truncate text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
            {title}
          </h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <HeaderSearch />
          <ThemeToggle compact />
        </div>
      </div>
    </header>
  )
}
