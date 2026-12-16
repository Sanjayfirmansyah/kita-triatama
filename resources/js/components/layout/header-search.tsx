import * as React from "react"
import { router, usePage } from "@inertiajs/react"
import { SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { getMenuIcon } from "@/lib/menu-icons"
import { getNavLinks } from "@/config/navigation"
import type { SharedProps } from "@/types"

export function HeaderSearch() {
  const { navigation = [] } = usePage<SharedProps>().props
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [])

  const navigate = (url: string) => {
    setOpen(false)
    router.visit(url)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative hidden w-64 items-center rounded-lg border bg-muted/40 px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted md:flex"
      >
        <SearchIcon aria-hidden="true" className="mr-2 size-3.5 shrink-0" />
        <span>Cari menu...</span>
        <kbd className="ml-auto rounded border bg-background px-1.5 py-0.5 text-[10px] font-medium">
          Ctrl K
        </kbd>
      </button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Cari menu"
      >
        <SearchIcon aria-hidden="true" className="size-4" />
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput placeholder="Ketik nama menu atau modul..." />
          <CommandList>
            <CommandEmpty>Menu tidak ditemukan.</CommandEmpty>
            {navigation.map((group) => (
              <CommandGroup key={group.label} heading={group.label}>
                {getNavLinks(group.items).map(({ item, path, icon }) => {
                  const Icon = getMenuIcon(icon)
                  return (
                    <CommandItem
                      key={item.id}
                      value={`${group.label} ${path} ${item.url}`}
                      onSelect={() => navigate(item.url)}
                    >
                      {Icon && (
                        <Icon aria-hidden="true" className="mr-2 size-4" />
                      )}
                      <span>{path}</span>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
