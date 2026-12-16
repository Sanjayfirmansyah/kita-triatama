const idrFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function parseDecimal(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0
  if (typeof value === "number") return Number.isFinite(value) ? value : 0
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function formatIdr(value: string | number | null | undefined): string {
  return idrFormatter.format(parseDecimal(value))
}

export function formatIdrOrDash(
  value: string | number | null | undefined
): string {
  const num = parseDecimal(value)
  if (num === 0) return ""
  return idrFormatter.format(num)
}

export function formatPercent(value: number | null | undefined): string {
  const num = typeof value === "number" && Number.isFinite(value) ? value : 0
  return `${idrFormatter.format(num)}%`
}

export function formatDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "-"
  const parts = isoDate.slice(0, 10).split("-")
  if (parts.length !== 3) return isoDate
  return `${parts[2]}-${parts[1]}-${parts[0]}`
}

export function journalAmountUnits(value: string | number | null, signed = false): bigint | null {
  const normalized = String(value ?? "").trim().replace(",", ".") || "0"
  const pattern = signed ? /^-?\d{1,46}(?:\.\d{1,4})?$/ : /^\d{1,46}(?:\.\d{1,4})?$/
  if (!pattern.test(normalized)) return null

  const [whole, fraction = ""] = normalized.split(".")
  return BigInt(whole + fraction.padEnd(4, "0"))
}

export function formatJournalAmount(units: bigint): string {
  const absolute = units < 0n ? -units : units
  const whole = (absolute / 10000n).toLocaleString("id-ID")
  const fraction = (absolute % 10000n).toString().padStart(4, "0").replace(/0{1,2}$/, "")
  return `${units < 0n ? "-" : ""}${whole},${fraction}`
}
