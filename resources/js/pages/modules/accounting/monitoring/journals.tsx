import * as React from "react"
import { Link, router, useForm } from "@inertiajs/react"
import axios from "axios"
import { EyeIcon } from "lucide-react"

import { JournalDetailDialog } from "@/components/accounting/journal-detail-dialog"
import { JournalLookupPicker } from "@/components/accounting/journal-lookup-picker"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AppLayout } from "@/layouts/app-layout"
import { formatDateId, formatJournalAmount, journalAmountUnits } from "@/lib/accounting-format"

interface Journal {
  id: number
  company: string | null
  branch: string | null
  number: string | null
  date: string | null
  name: string | null
  status: string | null
  revision: string | null
  debit: string
  credit: string
}

interface Filters {
  customer_id?: number
  vendor_id?: number
  branch_id?: number
  invoice_no?: string
  journal_type?: string
  date_from?: string
  date_to?: string
}

interface JournalsPageProps {
  filters: Filters
  journalTypes: string[]
  canPostJournals: boolean
  journals: {
    data: Journal[]
    current_page: number
    last_page: number
    prev_page_url: string | null
    next_page_url: string | null
  } | null
}

interface PostingResult {
  posted_ids: number[]
  already_posted_ids: number[]
  posting_date: string | null
}

const journalUrl = "/accounting/monitoring/journals"

function JournalFilters({ filters, journalTypes }: { filters: Filters; journalTypes: string[] }) {
  const form = useForm({
    customer_id: filters.customer_id ?? null,
    vendor_id: filters.vendor_id ?? null,
    branch_id: filters.branch_id ?? null,
    invoice_no: filters.invoice_no ?? "",
    journal_type: filters.journal_type ?? "",
    date_from: filters.date_from ?? "",
    date_to: filters.date_to ?? "",
  })

  return (
    <form
      className="space-y-3 rounded-lg border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault()
        form.transform(({ customer_id, vendor_id, branch_id, invoice_no, journal_type, date_from, date_to }) => ({
          customer_id: customer_id ?? undefined,
          vendor_id: vendor_id ?? undefined,
          branch_id: branch_id ?? undefined,
          invoice_no: invoice_no.trim() || undefined,
          journal_type: journal_type || undefined,
          date_from: date_from || undefined,
          date_to: date_to || undefined,
        }))
        form.get(journalUrl, { preserveScroll: true })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <JournalLookupPicker endpoint={`${journalUrl}/parties?type=customer`} title="Customer" emptyLabel="Semua customer"
          value={form.data.customer_id} onChange={(id) => form.setData("customer_id", id)} />
        <JournalLookupPicker endpoint={`${journalUrl}/parties?type=vendor`} title="Vendor" emptyLabel="Semua vendor"
          value={form.data.vendor_id} onChange={(id) => form.setData("vendor_id", id)} />
        <JournalLookupPicker endpoint={`${journalUrl}/parties?type=branch`} title="Cabang" emptyLabel="Semua cabang"
          value={form.data.branch_id} onChange={(id) => form.setData("branch_id", id)} />
        <div className="space-y-1.5">
          <Label htmlFor="journal-type">Jenis jurnal</Label>
          <NativeSelect id="journal-type" value={form.data.journal_type}
            onChange={(event) => form.setData("journal_type", event.target.value)}>
            <option value="">Semua jenis</option>
            {filters.journal_type && !journalTypes.includes(filters.journal_type) && (
              <option value={filters.journal_type}>{filters.journal_type}</option>
            )}
            {journalTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="journal-invoice-number">No. invoice</Label>
          <Input id="journal-invoice-number" value={form.data.invoice_no} maxLength={100}
            placeholder="Cari nomor invoice di Subject"
            onChange={(event) => form.setData("invoice_no", event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="journal-date-from">Periode mulai</Label>
          <Input id="journal-date-from" type="date" value={form.data.date_from} max={form.data.date_to || undefined}
            onChange={(event) => form.setData("date_from", event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="journal-date-to">Periode akhir</Label>
          <Input id="journal-date-to" type="date" value={form.data.date_to} min={form.data.date_from || undefined}
            onChange={(event) => form.setData("date_to", event.target.value)} />
        </div>
      </div>
      {form.data.customer_id !== null && form.data.vendor_id !== null && (
        <p className="text-sm text-muted-foreground">Hasil mencakup jurnal customer atau vendor yang dipilih.</p>
      )}
      {Object.values(form.errors).map((error) => (
        <p key={error} className="text-sm text-destructive">{error}</p>
      ))}
      <div className="flex gap-2">
        <Button type="submit" disabled={form.processing}>Terapkan filter</Button>
        <Button variant="outline" render={<Link href={journalUrl} preserveScroll />} nativeButton={false}>Reset</Button>
      </div>
    </form>
  )
}

export default function JournalsPage({ journals, filters, journalTypes, canPostJournals }: JournalsPageProps) {
  const [selectedJournal, setSelectedJournal] = React.useState<number | null>(null)
  const [checkedIds, setCheckedIds] = React.useState<Set<number>>(new Set())
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [posting, setPosting] = React.useState(false)
  const [postingError, setPostingError] = React.useState("")
  const [postingNotice, setPostingNotice] = React.useState("")
  const selectionScope = JSON.stringify([filters, journals?.current_page])
  const drafts = journals?.data.filter((journal) => journal.status === "draft" && journal.revision) ?? []
  const selected = drafts.filter((journal) => checkedIds.has(journal.id))

  React.useEffect(() => {
    setCheckedIds(new Set())
    setConfirmOpen(false)
  }, [selectionScope])

  function checkJournal(id: number, checked: boolean) {
    setCheckedIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function postSelected() {
    if (posting || selected.length === 0) return
    setPosting(true)
    setPostingError("")
    setPostingNotice("")
    try {
      const { data: { data } } = await axios.post<{ data: PostingResult }>(`${journalUrl}/posting`, {
        journals: selected.map(({ id, revision }) => ({ id, revision })),
      })
      const messages = []
      if (data.posted_ids.length > 0) {
        messages.push(`${data.posted_ids.length} jurnal berhasil diposting pada ${formatDateId(data.posting_date)}.`)
      }
      if (data.already_posted_ids.length > 0) {
        messages.push(`${data.already_posted_ids.length} jurnal sudah berstatus posting.`)
      }
      setPostingNotice(messages.join(" "))
      setCheckedIds(new Set())
      router.reload({ only: ["journals"] })
    } catch (failure) {
      const response = axios.isAxiosError(failure) ? failure.response : undefined
      const message = response?.data?.message
      setPostingError(typeof message === "string" ? message : "Posting belum dapat dikonfirmasi. Periksa status jurnal.")
      if (!response || response.status !== 422) {
        setCheckedIds(new Set())
        router.reload({ only: ["journals"] })
      }
    } finally {
      setPosting(false)
      setConfirmOpen(false)
    }
  }

  return (
    <AppLayout title="Jurnal">
      <div className="space-y-4 p-4 md:p-6">
        <h1 className="text-2xl font-semibold">Jurnal</h1>
        <JournalFilters key={JSON.stringify(filters)} filters={filters} journalTypes={journalTypes} />
        {postingError && <p role="alert" className="text-sm text-destructive">{postingError}</p>}
        {postingNotice && <p role="status" className="text-sm text-muted-foreground">{postingNotice}</p>}
        {journals === null ? (
          <p role="alert" className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
            Jurnal dari W131 belum bisa dimuat. Terapkan filter untuk mencoba lagi.
          </p>
        ) : (
          <>
            {canPostJournals && (
              <div className="flex items-center justify-end gap-3">
                {selected.length > 0 && (
                  <span className="text-sm text-muted-foreground">{selected.length} jurnal dipilih</span>
                )}
                <AlertDialog open={confirmOpen} onOpenChange={(open) => { if (!posting) setConfirmOpen(open) }}>
                  <AlertDialogTrigger
                    render={<Button type="button" disabled={selected.length === 0 || posting} />}
                  >
                    Posting terpilih
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Posting {selected.length} jurnal?</AlertDialogTitle>
                      <AlertDialogDescription>
                        W131 akan mencatat tanggal posting hari ini. Jurnal yang diposting menjadi baca-saja di Monitoring.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={posting}>Batal</AlertDialogCancel>
                      <AlertDialogAction type="button" disabled={posting || selected.length === 0} onClick={postSelected}>
                        {posting ? "Memposting…" : "Posting jurnal"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
            <div className="rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canPostJournals && (
                      <TableHead className="w-10 px-3">
                        <Checkbox
                          aria-label="Pilih semua jurnal draft di halaman ini"
                          disabled={drafts.length === 0 || posting}
                          checked={drafts.length > 0 && selected.length === drafts.length}
                          indeterminate={selected.length > 0 && selected.length < drafts.length}
                          onCheckedChange={(checked) => setCheckedIds(new Set(checked ? drafts.map(({ id }) => id) : []))}
                        />
                      </TableHead>
                    )}
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Detail</TableHead>
                    <TableHead>Nomor Jurnal</TableHead>
                    <TableHead>Perusahaan</TableHead>
                    <TableHead>Cabang</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Kredit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {journals.data.map((journal) => (
                    <TableRow key={journal.id}>
                      {canPostJournals && (
                        <TableCell className="px-3">
                          {journal.status === "draft" && journal.revision && (
                            <Checkbox
                              aria-label={`Pilih jurnal ${journal.number || journal.id}`}
                              checked={checkedIds.has(journal.id)}
                              disabled={posting}
                              onCheckedChange={(checked) => checkJournal(journal.id, checked)}
                            />
                          )}
                        </TableCell>
                      )}
                      <TableCell>{formatDateId(journal.date)}</TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger render={<Button type="button" variant="ghost" size="sm"
                            aria-label={`Lihat detail jurnal ${journal.number ?? journal.id}`}
                            onClick={() => setSelectedJournal(journal.id)} />}>
                            <EyeIcon aria-hidden="true" />
                          </TooltipTrigger>
                          <TooltipContent>Lihat detail jurnal</TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="font-medium">{journal.number || `#${journal.id}`}</TableCell>
                      <TableCell>{journal.company || "—"}</TableCell>
                      <TableCell>{journal.branch || "—"}</TableCell>
                      <TableCell className="min-w-48 whitespace-normal">{journal.name || "—"}</TableCell>
                      <TableCell className="capitalize">{journal.status || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatJournalAmount(journalAmountUnits(journal.debit, true) ?? 0n)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatJournalAmount(journalAmountUnits(journal.credit, true) ?? 0n)}</TableCell>
                    </TableRow>
                  ))}
                  {journals.data.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={canPostJournals ? 10 : 9} className="py-8 text-center text-muted-foreground">
                        Tidak ada jurnal untuk filter ini.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            {journals.last_page > 1 && (
              <nav aria-label="Halaman jurnal" className="flex flex-wrap items-center justify-end gap-2">
                <span className="mr-2 text-sm text-muted-foreground">
                  Halaman {journals.current_page} dari {journals.last_page}
                </span>
                {journals.prev_page_url && (
                  <Button variant="outline" render={<Link href={journals.prev_page_url} />} nativeButton={false}>
                    Sebelumnya
                  </Button>
                )}
                {journals.next_page_url && (
                  <Button variant="outline" render={<Link href={journals.next_page_url} />} nativeButton={false}>
                    Berikutnya
                  </Button>
                )}
              </nav>
            )}
          </>
        )}
        {selectedJournal !== null && (
          <JournalDetailDialog key={selectedJournal} journalId={selectedJournal}
            onClose={() => setSelectedJournal(null)}
            onSaved={() => router.reload({ only: ["journals"] })} />
        )}
      </div>
    </AppLayout>
  )
}
