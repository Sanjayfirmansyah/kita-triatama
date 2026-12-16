import * as React from "react"
import { Link, router } from "@inertiajs/react"
import axios from "axios"
import { PlusIcon, Trash2Icon } from "lucide-react"

import { JournalLookupPicker } from "@/components/accounting/journal-lookup-picker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/app-layout"
import { formatJournalAmount, journalAmountUnits } from "@/lib/accounting-format"

type Side = "D" | "C"

const SIDES = { D: "Debit", C: "Kredit" } as const

interface Bank {
  id: number
  code: string
  name: string
  holder: string
  last_four: string
  branch_id: number | null
  company_id: number | null
  coa_source: string
  coa_id: number
  coa_code: string | null
  coa_name: string | null
}

interface Branch {
  id: number
  name: string
  company_id: number
  company: string
  coa_source: string
}

interface CounterLine {
  key: number
  coa_id: number | null
  side: Side
  amount: string
}

interface BankJournalProps {
  options: { banks: Bank[]; branches: Branch[] } | null
  canCreate: boolean
  requestId: string
  today: string
}

interface Receipt {
  code: string
  status: string
  nextRequestId: string
}

const bankUrl = "/accounting/bank"
const opposite = (side: Side): Side => side === "D" ? "C" : "D"
const normalizeAmount = (value: string) => value.trim().replace(",", ".")

function allowedBranches(bank: Bank, branches: Branch[]) {
  return branches.filter((branch) => branch.coa_source === bank.coa_source
    && (bank.company_id === null || bank.company_id === branch.company_id))
}

function JournalAmountCells({ side, value, label, disabled, onChange }: {
  side: Side
  value: string
  label: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (["D", "C"] as const).map((column) => (
    <TableCell key={column} className="text-right tabular-nums">
      {column === side ? (
        <Input aria-label={`Nominal ${SIDES[column].toLowerCase()} ${label}`}
          inputMode="decimal" className="h-9 min-w-28 text-right" placeholder="0,00"
          value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      ) : <span className="text-muted-foreground">—</span>}
    </TableCell>
  ))
}

export default function BankJournalPage({ options, canCreate, requestId, today }: BankJournalProps) {
  const [side, setSide] = React.useState<Side>("D")
  const [bankId, setBankId] = React.useState("")
  const [branchId, setBranchId] = React.useState("")
  const [date, setDate] = React.useState(today)
  const [division, setDivision] = React.useState("")
  const [destination, setDestination] = React.useState<string | null>(null)
  const [description, setDescription] = React.useState("")
  const [bankAmount, setBankAmount] = React.useState("")
  const [lines, setLines] = React.useState<CounterLine[]>([{ key: 0, coa_id: null, side: "C", amount: "" }])
  const nextLine = React.useRef(1)
  const [transactionId, setTransactionId] = React.useState(requestId)
  const [saving, setSaving] = React.useState(false)
  const [receipt, setReceipt] = React.useState<Receipt>()
  const [error, setError] = React.useState("")

  const bank = options?.banks.find((item) => String(item.id) === bankId)
  const branches = bank && options ? allowedBranches(bank, options.branches) : []
  const bankUnits = journalAmountUnits(bankAmount)
  const totals = { D: 0n, C: 0n }
  totals[side] = bankUnits ?? 0n
  let validLines = lines.length > 0
  for (const line of lines) {
    const amount = journalAmountUnits(line.amount)
    totals[line.side] += amount ?? 0n
    if (!line.coa_id || amount === null || amount <= 0n) validLines = false
  }
  const balanced = totals.D > 0n && totals.D === totals.C && totals.D < 10n ** 50n
  const canSave = canCreate && Boolean(bank && branchId && date && division.trim() && destination && description.trim())
    && bankUnits !== null && bankUnits > 0n && validLines && balanced

  function selectSide(value: Side) {
    setSide(value)
    setLines((rows) => rows.map((row) => row.coa_id === null && !row.amount
      ? { ...row, side: opposite(value) } : row))
  }

  function selectBank(value: string) {
    const selected = options?.banks.find((item) => String(item.id) === value)
    setBankId(value)
    const nextBranches = selected && options ? allowedBranches(selected, options.branches) : []
    const preferred = nextBranches.find((branch) => branch.id === selected?.branch_id)
    setBranchId((current) => nextBranches.some((branch) => String(branch.id) === current)
      ? current : preferred ? String(preferred.id) : "")
    if (selected?.coa_source !== bank?.coa_source || selected?.company_id !== bank?.company_id) {
      setLines((rows) => rows.map((row) => ({ ...row, coa_id: null })))
    }
  }

  function changeLine(key: number, fields: Partial<Omit<CounterLine, "key">>) {
    setLines((rows) => rows.map((row) => row.key === key ? { ...row, ...fields } : row))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!canSave || !bank || saving) return

    setSaving(true)
    setError("")
    setReceipt(undefined)
    try {
      const { data: { data } } = await axios.post<{ data: Receipt }>(bankUrl, {
        request_id: transactionId, side, bank_id: bank.id, bank_coa_id: bank.coa_id,
        branch_id: Number(branchId), date, division: division.trim(), destination,
        description: description.trim(), bank_amount: normalizeAmount(bankAmount),
        lines: lines.map(({ coa_id, side, amount }) => ({ coa_id, side, amount: normalizeAmount(amount) })),
      })
      setReceipt(data)
      setTransactionId(data.nextRequestId)
      setBankAmount("")
      setDestination(null)
      setDescription("")
      setLines([{ key: nextLine.current++, coa_id: null, side: opposite(side), amount: "" }])
    } catch (failure) {
      const message = axios.isAxiosError(failure) ? failure.response?.data?.message : undefined
      setError(typeof message === "string" ? message : "Penyimpanan belum bisa dikonfirmasi. Coba lagi dengan isian yang sama.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppLayout title="Bank">
      <div className="space-y-4 p-4 md:p-6">
        <h1 className="text-2xl font-semibold">Jurnal Bank</h1>
        {options === null ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm">
            Master Bank W131 belum bisa dimuat.
            <Button type="button" variant="outline" onClick={() => router.reload()}>Muat ulang</Button>
          </div>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <Card>
              <CardHeader><CardTitle>Transaksi bank</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <fieldset className="flex flex-wrap gap-4" disabled={saving}>
                  <legend className="mb-2 text-sm font-medium">Jenis transaksi</legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="bank-side" value="D" checked={side === "D"}
                      onChange={() => selectSide("D")} /> Bank Debet
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="bank-side" value="C" checked={side === "C"}
                      onChange={() => selectSide("C")} /> Bank Credit
                  </label>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-master">Master Bank W131</Label>
                    <NativeSelect id="bank-master" value={bankId} onChange={(event) => selectBank(event.target.value)} disabled={saving}>
                      <option value="">Pilih rekening bank</option>
                      {options.banks.map((item) => (
                        <option key={item.id} value={item.id}>
                          {[item.code, item.name, item.last_four && `•••• ${item.last_four}`, item.holder].filter(Boolean).join(" · ")}
                        </option>
                      ))}
                    </NativeSelect>
                    {options.banks.length === 0 && <p className="text-xs text-muted-foreground">Belum ada bank aktif dengan COA di W131.</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-branch">Cabang</Label>
                    <NativeSelect id="bank-branch" value={branchId} disabled={!bank || saving}
                      onChange={(event) => setBranchId(event.target.value)}>
                      <option value="">Pilih cabang</option>
                      {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.company}</option>)}
                    </NativeSelect>
                    {bank && branches.length === 0 && <p className="text-xs text-muted-foreground">Belum ada cabang yang sesuai dengan perusahaan bank.</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-date">Tanggal</Label>
                    <Input id="bank-date" type="date" className="h-9" value={date} disabled={saving}
                      onChange={(event) => setDate(event.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-division">Divisi</Label>
                    <Input id="bank-division" className="h-9" value={division} disabled={saving} maxLength={100}
                      onChange={(event) => setDivision(event.target.value)} placeholder="Contoh ACCOUNTING" />
                  </div>
                  <JournalLookupPicker endpoint={`${bankUrl}/destinations`} title="Tujuan"
                    emptyLabel="Pilih vendor, customer, atau cabang" value={destination} disabled={saving} onChange={setDestination} />
                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor="bank-description">Deskripsi</Label>
                    <Textarea id="bank-description" value={description} disabled={saving} maxLength={2000}
                      onChange={(event) => setDescription(event.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle>Detail Jurnal</CardTitle>
                <Button type="button" variant="outline" disabled={saving || lines.length >= 100} onClick={() => {
                  const line = { key: nextLine.current++, coa_id: null, side: opposite(side), amount: "" }
                  setLines((rows) => [...rows, line])
                }}><PlusIcon aria-hidden="true" /> Tambah baris lawan</Button>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border">
                  <Table aria-label="Detail jurnal bank" className="min-w-[680px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">No.</TableHead>
                        <TableHead className="min-w-52">COA</TableHead>
                        <TableHead className="w-28">Posisi</TableHead>
                        <TableHead className="w-36 text-right">Debit</TableHead>
                        <TableHead className="w-36 text-right">Kredit</TableHead>
                        <TableHead className="w-12"><span className="sr-only">Aksi</span></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="bg-muted/40">
                        <TableCell className="tabular-nums">1</TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="block text-xs font-medium text-muted-foreground">COA Bank</span>
                          {bank
                            ? <span className="font-medium">{[bank.coa_code, bank.coa_name].filter(Boolean).join(" · ") || `#${bank.coa_id}`}</span>
                            : <span className="text-muted-foreground">Pilih Master Bank</span>}
                        </TableCell>
                        <TableCell className="font-medium">{SIDES[side]}</TableCell>
                        <JournalAmountCells side={side} value={bankAmount} label="COA Bank"
                          disabled={!bank || saving} onChange={setBankAmount} />
                        <TableCell />
                      </TableRow>
                      {lines.map((line, index) => {
                        const rowNumber = index + 2
                        return (
                          <TableRow key={line.key}>
                            <TableCell className="tabular-nums">{rowNumber}</TableCell>
                            <TableCell>
                              <JournalLookupPicker key={bankId} endpoint={`${bankUrl}/accounts?bank_id=${bankId}`}
                                title={`COA lawan baris ${rowNumber}`} hideLabel
                                emptyLabel="Pilih COA lawan" value={line.coa_id} disabled={!bank || saving}
                                onChange={(id) => changeLine(line.key, { coa_id: id })} />
                            </TableCell>
                            <TableCell>
                              <NativeSelect aria-label={`Posisi baris ${rowNumber}`} value={line.side} disabled={saving}
                                onChange={(event) => changeLine(line.key, { side: event.target.value === "D" ? "D" : "C" })}>
                                <option value="D">Debit</option>
                                <option value="C">Kredit</option>
                              </NativeSelect>
                            </TableCell>
                            <JournalAmountCells side={line.side} value={line.amount} label={`baris ${rowNumber}`}
                              disabled={saving} onChange={(amount) => changeLine(line.key, { amount })} />
                            <TableCell>
                              <Button type="button" variant="ghost" size="icon" className="text-destructive"
                                disabled={saving || lines.length < 2} aria-label={`Hapus baris ${rowNumber}`}
                                onClick={() => setLines((rows) => rows.filter((row) => row.key !== line.key))}>
                                <Trash2Icon aria-hidden="true" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                    <TableFooter aria-live="polite">
                      <TableRow>
                        <TableCell colSpan={3}>Total</TableCell>
                        <TableCell className="text-right tabular-nums">{formatJournalAmount(totals.D)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatJournalAmount(totals.C)}</TableCell>
                        <TableCell />
                      </TableRow>
                      <TableRow>
                        <TableCell colSpan={3}>Selisih</TableCell>
                        <TableCell colSpan={2} className={`text-right tabular-nums ${balanced ? "" : "text-destructive"}`}>
                          {formatJournalAmount(totals.D - totals.C)}
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </CardContent>
            </Card>
            {!balanced && <p className="text-sm text-muted-foreground">Samakan total debit dan kredit untuk menyimpan transaksi.</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {receipt && (
              <p role="status" className="text-sm">
                Jurnal <strong>{receipt.code}</strong> tersimpan di W131 dengan status {receipt.status}.{" "}
                <Link href="/accounting/monitoring/journals" className="underline">Buka Monitoring Jurnal</Link>
              </p>
            )}
            {canCreate ? <Button type="submit" disabled={!canSave || saving}>{saving ? "Menyimpan…" : "Simpan jurnal"}</Button>
              : <p className="text-sm text-muted-foreground">Penyimpanan memerlukan izin kelola jurnal dan koneksi tulis W131.</p>}
          </form>
        )}
      </div>
    </AppLayout>
  )
}
