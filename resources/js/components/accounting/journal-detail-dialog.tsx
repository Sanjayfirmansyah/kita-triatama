import * as React from "react"
import axios from "axios"
import { PlusIcon, Trash2Icon } from "lucide-react"

import { JournalLookupPicker } from "@/components/accounting/journal-lookup-picker"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateId, formatJournalAmount, journalAmountUnits } from "@/lib/accounting-format"

interface JournalLine {
  id: number
  coa_id: number | null
  coa_code: string | null
  coa_name: string | null
  name: string | null
  debet: string | null
  credit: string | null
}

interface JournalDetail {
  code: string | null
  date: string | null
  subject: string | null
  description: string | null
  branch: string | null
  company: string | null
  status: string | null
  editable: boolean
  revision: string
  lines: JournalLine[]
}

interface EditableLine {
  key: string
  id?: number
  coa_id: number | null
  debit: string
  credit: string
}

function editableLines(detail: JournalDetail): EditableLine[] {
  return detail.lines.map((line) => ({
    key: `line-${line.id}`,
    id: line.id,
    coa_id: line.coa_id,
    debit: String(line.debet ?? "0"),
    credit: String(line.credit ?? "0"),
  }))
}

export function JournalDetailDialog({ journalId, onClose, onSaved }: {
  journalId: number
  onClose: () => void
  onSaved: () => void
}) {
  const endpoint = `/accounting/monitoring/journals/${journalId}`
  const [detail, setDetail] = React.useState<JournalDetail>()
  const [draft, setDraft] = React.useState<EditableLine[] | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState("")
  const [saved, setSaved] = React.useState(false)
  const [reload, setReload] = React.useState(0)
  const nextLine = React.useRef(0)
  const lines = draft ?? (detail ? editableLines(detail) : [])
  const originalLines = new Map(detail?.lines.map((line) => [line.id, line]))
  const debitTotal = lines.reduce((sum, row) => sum + (journalAmountUnits(row.debit, draft === null) ?? 0n), 0n)
  const creditTotal = lines.reduce((sum, row) => sum + (journalAmountUnits(row.credit, draft === null) ?? 0n), 0n)

  React.useEffect(() => {
    const request = new AbortController()
    axios.get<{ data: JournalDetail }>(endpoint, { signal: request.signal })
      .then(({ data }) => setDetail(data.data))
      .catch((failure: unknown) => {
        if (!request.signal.aborted) setError(errorMessage(failure, "Detail jurnal belum bisa dimuat."))
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false)
      })
    return () => request.abort()
  }, [endpoint, reload])

  function updateLine(key: string, fields: Pick<Partial<EditableLine>, "coa_id" | "debit" | "credit">) {
    setDraft((lines) => lines?.map((line) => line.key === key ? { ...line, ...fields } : line) ?? null)
  }

  function addLine() {
    const line = { key: `new-${nextLine.current++}`, coa_id: null, debit: "0", credit: "0" }
    setDraft((lines) => lines ? [...lines, line] : null)
    setError("")
  }

  function removeLine(key: string) {
    setDraft((lines) => lines?.filter((line) => line.key !== key) ?? null)
    setError("")
  }

  async function save() {
    if (!detail || !draft || saving) return
    setError("")
    if (draft.length < 2) {
      setError("Jurnal harus memiliki minimal dua baris.")
      return
    }
    const lines = draft.map((line) => ({
      id: line.id,
      coa_id: line.coa_id,
      debit: line.debit.trim().replace(",", ".") || "0",
      credit: line.credit.trim().replace(",", ".") || "0",
    }))
    const invalid = lines.findIndex((line) => {
      const debit = journalAmountUnits(line.debit)
      const credit = journalAmountUnits(line.credit)
      return !line.coa_id || debit === null || credit === null || (debit > 0n) === (credit > 0n)
    })
    if (invalid >= 0) {
      setError(`Baris ${invalid + 1} harus punya COA dan nominal pada satu sisi, dengan maksimal 4 angka desimal.`)
      return
    }
    if (debitTotal !== creditTotal) {
      setError("Total debit dan kredit harus sama.")
      return
    }
    setSaving(true)
    try {
      const { data } = await axios.patch<{ data: JournalDetail }>(endpoint, { revision: detail.revision, lines })
      setDetail(data.data)
      setDraft(null)
      setSaved(true)
      onSaved()
    } catch (failure) {
      setError(errorMessage(failure, "Penyimpanan belum dapat dikonfirmasi. Muat ulang detail jurnal."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-5xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{detail?.code ? `Jurnal ${detail.code}` : "Detail jurnal"}</DialogTitle>
          <DialogDescription>
            {detail ? [detail.subject, detail.branch || detail.company, formatDateId(detail.date), detail.status].filter(Boolean).join(" · ") : "Rincian jurnal W131"}
          </DialogDescription>
        </DialogHeader>
        {loading && <p role="status" className="text-sm text-muted-foreground">Memuat detail jurnal…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {saved && <p role="status" className="text-sm text-muted-foreground">Perubahan tersimpan di W131.</p>}
        {detail && (
          <>
            {detail.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{detail.description}</p>}
            {draft && (
              <div className="flex justify-end">
                <Button type="button" variant="outline" disabled={saving || draft.length >= 1000} onClick={addLine}>
                  <PlusIcon aria-hidden="true" /> Tambah baris
                </Button>
              </div>
            )}
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>COA</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Kredit</TableHead>
                    {draft && <TableHead className="w-12"><span className="sr-only">Aksi</span></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((row, index) => {
                    const line = row.id === undefined ? undefined : originalLines.get(row.id)
                    return (
                      <TableRow key={row.key}>
                        <TableCell className="min-w-52 whitespace-normal">
                          {draft ? (
                            <JournalLookupPicker endpoint={`${endpoint}/accounts`} title={`COA baris ${index + 1}`}
                              value={row.coa_id} emptyLabel="Pilih COA" hideLabel disabled={saving}
                              initialOption={line?.coa_id ? { id: line.coa_id, code: line.coa_code, name: line.coa_name ?? "" } : undefined}
                              onChange={(id) => updateLine(row.key, { coa_id: id })} />
                          ) : [line?.coa_code, line?.coa_name].filter(Boolean).join(" · ") || "—"}
                        </TableCell>
                        <TableCell className="whitespace-normal">{line?.name || "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {draft ? <Input aria-label={`Debit baris ${index + 1}`} className="min-w-28 text-right" inputMode="decimal" disabled={saving}
                            value={row.debit} onChange={(event) => updateLine(row.key, { debit: event.target.value })} />
                            : formatJournalAmount(journalAmountUnits(row.debit, true) ?? 0n)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {draft ? <Input aria-label={`Kredit baris ${index + 1}`} className="min-w-28 text-right" inputMode="decimal" disabled={saving}
                            value={row.credit} onChange={(event) => updateLine(row.key, { credit: event.target.value })} />
                            : formatJournalAmount(journalAmountUnits(row.credit, true) ?? 0n)}
                        </TableCell>
                        {draft && (
                          <TableCell>
                            <Button type="button" size="icon" variant="ghost" className="text-destructive"
                              aria-label={`Hapus baris ${index + 1}`} disabled={saving} onClick={() => removeLine(row.key)}>
                              <Trash2Icon aria-hidden="true" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                  {lines.length === 0 && (
                    <TableRow><TableCell colSpan={draft ? 5 : 4}>Jurnal ini belum punya baris transaksi.</TableCell></TableRow>
                  )}
                  <TableRow className="bg-muted/50 font-medium">
                    <TableCell colSpan={2}>Total</TableCell>
                    <TableCell className="text-right tabular-nums">{formatJournalAmount(debitTotal)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatJournalAmount(creditTotal)}</TableCell>
                    {draft && <TableCell />}
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </>
        )}
        <DialogFooter>
          {error && <Button variant="outline" disabled={saving} onClick={() => {
            setDraft(null)
            setDetail(undefined)
            setError("")
            setSaved(false)
            setLoading(true)
            setReload((value) => value + 1)
          }}>Muat ulang detail</Button>}
          {draft ? (
            <>
              <Button variant="outline" disabled={saving} onClick={() => { setDraft(null); setError("") }}>Batal edit</Button>
              <Button disabled={saving} onClick={save}>{saving ? "Menyimpan…" : "Simpan perubahan"}</Button>
            </>
          ) : detail?.editable && (
            <Button onClick={() => { setDraft(editableLines(detail)); setSaved(false) }}>Edit jurnal</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function errorMessage(failure: unknown, fallback: string) {
  if (!axios.isAxiosError(failure)) return fallback
  const message = failure.response?.data?.message
  return typeof message === "string" ? message : fallback
}
