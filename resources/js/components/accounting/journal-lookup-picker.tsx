import * as React from "react"
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

interface LookupOption<Id extends number | string> {
  id: Id
  code: string | null
  name: string
}

async function fetchOptions<Id extends number | string>(endpoint: string, filters: Record<string, string>, signal: AbortSignal): Promise<LookupOption<Id>[]> {
  const query = new URLSearchParams(filters)
  const response = await fetch(`${endpoint}${endpoint.includes("?") ? "&" : "?"}${query}`, {
    headers: { Accept: "application/json" },
    signal,
  })
  if (!response.ok) throw new Error("Journal lookup failed")

  const result: { data: LookupOption<Id>[] } = await response.json()
  return result.data
}

export function JournalLookupPicker<Id extends number | string>({
  endpoint,
  title,
  emptyLabel,
  initialOption,
  disabled,
  hideLabel = false,
  value,
  onChange,
}: {
  endpoint: string
  title: string
  emptyLabel: string
  initialOption?: LookupOption<Id>
  disabled?: boolean
  hideLabel?: boolean
  value: Id | null
  onChange: (id: Id | null) => void
}) {
  const triggerId = React.useId()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [selected, setSelected] = React.useState(initialOption)
  const [options, setOptions] = React.useState<LookupOption<Id>[]>([])
  const [status, setStatus] = React.useState<"loading" | "error" | "ready">("loading")

  React.useEffect(() => {
    if (value === null || selected?.id === value) return
    const request = new AbortController()
    fetchOptions<Id>(endpoint, { id: String(value) }, request.signal)
      .then((parties) => setSelected(parties[0]))
      .catch(() => undefined)
    return () => request.abort()
  }, [endpoint, value, selected?.id])

  React.useEffect(() => {
    if (!open) return
    const request = new AbortController()
    const timer = window.setTimeout(() => {
      fetchOptions<Id>(endpoint, { q: query.trim() }, request.signal)
        .then((matches) => {
          if (request.signal.aborted) return
          setOptions(matches)
          setStatus("ready")
        })
        .catch(() => {
          if (!request.signal.aborted) setStatus("error")
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [endpoint, open, query])

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={triggerId} className={hideLabel ? "sr-only" : "text-sm font-medium"}>{title}</label>
      <Popover open={open} onOpenChange={(next) => {
        if (next) setStatus("loading")
        setOpen(next)
      }}>
        <PopoverTrigger
          render={<Button id={triggerId} type="button" variant="outline" disabled={disabled} className="w-full justify-between font-normal" />}
        >
          <span className="truncate">
            {value === null
              ? emptyLabel
              : selected?.id === value
                ? [selected.code, selected.name].filter(Boolean).join(" · ")
                : `${title} #${value}`}
          </span>
          <ChevronsUpDownIcon aria-hidden="true" className="size-4 text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="start" className="p-1">
          <Command label={`Pilih ${title}`} shouldFilter={false}>
            <CommandInput
              aria-label={`Cari ${title}`}
              placeholder="Cari nama atau kode..."
              value={query}
              maxLength={100}
              onValueChange={(term) => {
                setStatus("loading")
                setQuery(term)
              }}
            />
            <CommandList>
              {value !== null && (
                <CommandItem value="clear" onSelect={() => {
                  onChange(null)
                  setOpen(false)
                }}>
                  {emptyLabel}
                </CommandItem>
              )}
              <div role="status" className="text-center text-sm text-muted-foreground empty:hidden">
                {status === "loading" && "Memuat…"}
                {status === "error" && "Daftar dari W131 belum bisa dimuat."}
                {status === "ready" && options.length === 0 && "Tidak ada hasil."}
              </div>
              {status === "ready" && options.map((party) => (
                <CommandItem key={party.id} value={String(party.id)} onSelect={() => {
                  setSelected(party)
                  onChange(party.id)
                  setOpen(false)
                }}>
                  <span className="min-w-0 flex-1">
                    {party.name}
                    {party.code && <small className="block text-muted-foreground">{party.code}</small>}
                  </span>
                  {party.id === value && <CheckIcon aria-hidden="true" className="size-4" />}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
