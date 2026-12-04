# Rancangan Arsitektur: Accounting Satu Pintu (Multi-PT) & Auto-Journal

Dokumen ini merancang migrasi modul Accounting dari `w131` (CakePHP 4.2, DB `u1257849_triatama`) ke `kita` (Laravel 12 Modular Monolith, DB `triatama_kita`) dengan konsep **satu pintu Multi-PT**, **migrasi histori jurnal**, dan **mesin Auto-Journal** untuk 5 sumber transaksi utama.

---

## 1. Masalah di Sistem Lama (`w131`)

1. **Duplikasi tabel per PT**: `artama_acc_journals`, `artama_acc_journal_lines`, `artama_acc_chart_of_accounts`, `artama_acc_journal_mappings` dipisah dengan `triata_acc_journals`, `triata_acc_chart_of_accounts`, dst., padahal struktur dan proses bisnisnya sama. Setiap tambah PT harus duplikasi tabel, controller, dan view.
2. **Jurnal 100% manual**: hanya `ArtamaAccJournalsController` yang menulis ke tabel jurnal; modul transaksi (`InvoiceEntries`, `Invoices`, `CashReceipts`/`TrsCosts`, pembayaran, `PettyCash`) belum otomatis membentuk jurnal.
3. **Penomoran rawan bentrok**: `MAX(RIGHT(code, 3)) + 1` tidak menggunakan row lock, berisiko menghasilkan nomor jurnal kembar saat input bersamaan.
4. **Tidak ada kunci periode & immutable ledger**: jurnal lama bisa diubah/dihapus langsung tanpa mekanisme reversal, menyulitkan audit.

---

## 2. Prinsip Desain Satu Pintu (Multi-PT & PostgreSQL-Ready)

- **Satu set tabel untuk semua PT**: semua entitas PT masuk ke `master_companies`, dan seluruh tabel accounting wajib membawa `company_id` + `branch_id`.
- **PostgreSQL-ready**: tanpa tipe `ENUM` MySQL (pakai `string` + PHP backed `enum`), nominal pakai `decimal(18, 2)`, query lewat Eloquent/Query Builder, dan **tanpa hard foreign key lintas modul** (modul `Accounting` menyimpan `company_id`, `branch_id`, `source_type`, `source_id` sebagai referensi logis agar siap dipecah ke microservices saat pindah VPS).
- **Double-Entry Strict**: setiap jurnal wajib `SUM(debit) = SUM(credit)` dan `> 0` dalam satu `DB::transaction()`.
- **Immutable Posted Ledger**: jurnal berstatus `posted` tidak boleh diedit atau dihapus; perbaikan wajib melalui **Reversal Journal** (jurnal balik otomatis).

---

## 3. Rancangan Skema Database (`triatama_kita`)

### A. Modul `Master` (Referensi PT & Cabang)

| Tabel | Kolom Utama | Catatan |
|---|---|---|
| `master_companies` | `id`, `code` (`ARTAMA`, `TRIATA`, ...), `name`, `legal_name`, `npwp`, `legacy_prefix` (`artama`, `triata`), `is_active`, `timestamps` | Master entitas PT untuk mode satu pintu. |
| `master_branches` | `id`, `company_id`, `legacy_id`, `code`, `name`, `address`, `is_active`, `timestamps` | Migrasi dari `branches` (`mysql_legacy`). |

### B. Modul `Accounting` (Satu Pintu Semua PT)

| Tabel | Kolom Utama | Catatan |
|---|---|---|
| `acc_chart_of_accounts` | `id`, `company_id`, `branch_id` (nullable), `parent_id`, `code`, `name`, `account_type` (`asset`, `liability`, `equity`, `revenue`, `expense`), `normal_balance` (`D`, `C`), `level`, `is_postable` (bool), `is_active`, `legacy_source`, `legacy_id`, `timestamps` | Unik pada `(company_id, code)`. Menyatukan `artama_acc_chart_of_accounts`, `triata_acc_chart_of_accounts`, dll. |
| `acc_fiscal_periods` | `id`, `company_id`, `year`, `month`, `start_date`, `end_date`, `status` (`open`, `closed`), `closed_by`, `closed_at`, `timestamps` | Unik pada `(company_id, year, month)`. Transaksi ditolak jika periode `closed`. |
| `acc_sequences` | `id`, `company_id`, `branch_id`, `journal_type`, `period_key` (`YYMM` / `YYMMDD`), `last_number`, `timestamps` | Unik pada `(company_id, branch_id, journal_type, period_key)`. Diakses dengan `lockForUpdate()`. |
| `acc_posting_rules` | `id`, `company_id`, `branch_id` (nullable), `event_code`, `name`, `journal_type`, `condition_json` (nullable: `tax_type`, `payment_method`, `cost_category`), `is_active`, `timestamps` | Aturan pemetaan auto-journal yang bisa diubah dari UI tanpa ubah kode. |
| `acc_posting_rule_lines` | `id`, `posting_rule_id`, `line_order`, `side` (`D`/`C`), `account_source` (`fixed_coa`, `bank_coa`, `petty_cash_coa`, `expense_coa`, `partner_coa`), `coa_id` (nullable), `amount_source` (`dpp`, `ppn`, `pph`, `misc_expense`, `grand_total`, `paid_amount`, `admin_fee`, `variance`), `description_template` | Mendukung split baris otomatis (mis. DPP + PPN + PPh dalam satu jurnal). |
| `acc_journals` | `id`, `company_id`, `branch_id`, `journal_no`, `journal_type` (`JU`, `JKM`, `JKK`, `JBM`, `JBK`, `JPJ`, `JPB`), `journal_date`, `posting_date`, `status` (`draft`, `posted`, `reversed`), `source_module` (`manual`, `inv_in`, `inv_out`, `bop`, `payment`, `petty_cash`, `legacy_import`), `source_type` (nullable), `source_id` (nullable), `idempotency_key` (unique, nullable), `reference_no`, `partner_name`, `description`, `total_debit`, `total_credit`, `reversed_by_journal_id` (nullable), `reversal_of_journal_id` (nullable), `created_by`, `posted_by`, `posted_at`, `legacy_source` (`artama_acc_journals` / `triata_acc_journals`), `legacy_id`, `timestamps` | Satu tabel jurnal untuk semua PT. Unik pada `(company_id, journal_no)` dan `(legacy_source, legacy_id)`. |
| `acc_journal_lines` | `id`, `journal_id`, `company_id`, `branch_id`, `coa_id`, `line_no`, `description`, `debit`, `credit`, `cost_center_type` (nullable: `project`, `truck`, `division`), `cost_center_id` (nullable), `legacy_source`, `legacy_id`, `timestamps` | Index pada `(company_id, coa_id, journal_id)` untuk percepat Buku Besar & Neraca Saldo. |

---

## 4. Mekanisme Migrasi Histori Multi-PT (`w131` -> `kita`)

Migrasi dilakukan lewat Artisan command **idempotent** (bisa diulang aman karena pakai kunci unik `legacy_source + legacy_id`) membaca dari koneksi read-only `mysql_legacy` (`u1257849_triatama`).

### Urutan Command Migrasi
1. `php artisan legacy:sync-companies`
   - Seed `master_companies` (`ARTAMA` -> prefix `artama`, `TRIATA` -> prefix `triata`, plus PT lain jika ada) dan sync `branches` -> `master_branches`.
2. `php artisan legacy:sync-coa --company=all`
   - Tarik `artama_acc_chart_of_accounts` -> `acc_chart_of_accounts` (`company_id = ARTAMA`, `legacy_source = 'artama_acc_chart_of_accounts'`).
   - Tarik `triata_acc_chart_of_accounts` -> `acc_chart_of_accounts` (`company_id = TRIATA`, `legacy_source = 'triata_acc_chart_of_accounts'`).
   - Susun ulang relasi `parent_id` berdasarkan mapping `legacy_id`.
3. `php artisan legacy:sync-journals --company=artama --from=2024-01-01` (dan `--company=triata`)
   - Chunk per 500 header jurnal dari `<prefix>_acc_journals` + `<prefix>_acc_journal_lines`.
   - Abaikan record soft-deleted (`deleted IS NOT NULL` atau `is_active = 'N'`), atau simpan ke log terpisah untuk audit.
   - Map `coa_id` dari `(company_id, legacy_coa_id)`.
   - Validasi keseimbangan tiap jurnal:
     - Jika `SUM(debit) == SUM(credit)` -> simpan dengan `status = 'posted'`, `source_module = 'legacy_import'`.
     - Jika **tidak balance** atau COA tidak ditemukan -> catat ke tabel/report `acc_migration_anomalies` (jangan diam-diam dilewati) agar tim Accounting bisa rekonsiliasi sebelum cutover.
4. `php artisan legacy:verify-ledger --company=all`
   - Bandingkan total baris, total Debit, total Kredit, dan saldo per COA antara `mysql_legacy` dan `triatama_kita`. Migrasi dinyatakan lolos hanya jika selisih `= 0.00`.

---

## 5. Arsitektur Mesin Auto-Journal

```mermaid
flowchart LR
    Src["Modul Sumber (Inv Masuk / Inv Keluar / BOP / Payment / Petty Cash)"] -->|1. Approve / Post| Evt["Domain Event (InvoicePosted, BopSettled, dll.)"]
    Evt -->|2. Listener| Eng["JournalPostingService (Accounting)"]
    Rule["acc_posting_rules + COA"] --> Eng
    Period["acc_fiscal_periods (status=open)"] --> Eng
    Seq["acc_sequences (lockForUpdate)"] --> Eng
    Eng -->|3. Validasi Balance & Idempotency| Jnl["acc_journals + acc_journal_lines"]
    Eng -->|4. Audit Trail| Log["Spatie Activitylog"]
```

### Kontrak & Guardrail Wajib (`Modules\Accounting`)
- **Contract**: `Modules\Accounting\Contracts\JournalPosterInterface` dengan method `post(JournalPayload $payload): Journal` dan `reverse(int $journalId, string $reason, int $userId): Journal`.
- **Idempotency**: setiap event membawa `idempotency_key` deterministik, mis. `inv_in:{id}:posted`, `bop:{id}:disbursed`, `bop:{id}:settled`, `payment:{id}:paid`, `petty_cash:{id}:approved`. Request ulang mengembalikan jurnal yang sama, tidak pernah bikin duplikat.
- **Mode Auto-Post vs Draft**: konfigurasi per PT/event (`auto_post = true` langsung `posted`; atau `draft` untuk review tim Accounting sebelum diposting).
- **Cancel / Revisi Dokumen**: jika dokumen sumber dibatalkan setelah ter-jurnal, sistem otomatis memanggil `reverse()` untuk menerbitkan jurnal balik (tidak menghapus jurnal asli).

---

## 6. Rancangan Auto-Journal untuk 5 Sumber Transaksi

### 1) Invoice Masuk (AP / Tagihan Vendor — dari `invoice_entries`)
- **Trigger Event**: `IncomingInvoiceApproved` (saat tagihan vendor disetujui Accounting/Finance).
- **Pola Jurnal (contoh dengan PPN Masukan & PPh 23)**:
  - **Debit**: Biaya / Pembelian / Persediaan (`dpp`)
  - **Debit**: Biaya Lain-lain (`miscellaneous_expense`, jika `> 0`)
  - **Debit**: PPN Masukan (`ppn`, jika kena pajak)
  - **Kredit**: Utang PPh 23 / Pasal 4(2) (`pph`, jika dipotong)
  - **Kredit**: Utang Usaha / AP (`grand_total_payable`)
- **Cancel/Edit**: jika invoice masuk dibatalkan -> auto Reversal Journal.

### 2) Invoice Keluar (AR / Tagihan Customer — dari `invoices` + `invoice_lines`)
- **Trigger Event**: `OutgoingInvoiceIssued` (saat invoice diterbitkan/final ke customer).
- **Pola Jurnal**:
  - **Debit**: Piutang Usaha / AR (`grand_total_receivable`)
  - **Debit**: Uang Muka PPh 23 (`pph`, jika dipotong di awal; atau dicatat saat Payment jika bukti potong baru diterima saat pelunasan — dikonfigurasi di `acc_posting_rules`)
  - **Kredit**: Pendapatan Jasa / Penjualan (`dpp`)
  - **Kredit**: PPN Keluaran (`ppn`, jika kena pajak)
- **Nota Kredit / Batal Invoice**: auto Reversal Journal atau Credit Note Journal.

### 3) BOP — Biaya Operasional (`cash_receipts` + `trs_costs`)
BOP di `w131` memiliki pola **uang muka/kasbon operasional -> realisasi biaya**, sehingga idealnya menggunakan **2 tahap event** (atau 1 tahap jika langsung reimburse):
- **Tahap A — Pencairan BOP (`BopDisbursed`)**:
  - **Debit**: Uang Muka Operasional / Kasbon Driver (`nominal_dicairkan`)
  - **Kredit**: Kas / Bank Sumber (`bank_coa_id`)
- **Tahap B — Pertanggungjawaban / Realisasi BOP (`BopSettled`)**:
  - **Debit**: Biaya Operasional Transport / BBM / Tol / Uang Jalan (per kategori `trs_costs`)
  - **Kredit**: Uang Muka Operasional / Kasbon Driver (`nominal_dicairkan`)
  - **Jika ada sisa uang dikembalikan** (`sisa > 0`): **Debit** Kas/Bank sebesar `sisa`.
  - **Jika kurang bayar / reimburse** (`kurang > 0`): **Kredit** Utang Karyawan/Kas/Bank sebesar `kurang`.

### 4) Payment (Pelunasan AP & Penerimaan AR)
Menangani dua arah pembayaran (`payment_direction`: `outbound` untuk bayar vendor/fee, `inbound` untuk terima dari customer):
- **A. Payment Masuk / Pelunasan AR (`CustomerPaymentPosted`)**:
  - **Debit**: Bank / Kas Penerima (`net_received`)
  - **Debit**: Biaya Admin Bank (`bank_fee`, jika ada)
  - **Debit**: PPh 23 Dibayar Dimuka (`withholding_tax`, jika dipotong saat pelunasan)
  - **Kredit**: Piutang Usaha / AR (`allocated_invoice_amount`)
- **B. Payment Keluar / Pelunasan AP (`VendorPaymentPosted`)**:
  - **Debit**: Utang Usaha / AP (`allocated_bill_amount`)
  - **Debit**: Biaya Transfer / Admin Bank (`bank_fee`, jika ada)
  - **Kredit**: Bank / Kas Pembayar (`total_paid`)
- Mendukung **partial payment** (cicilan) dan **1 payment melunasi banyak invoice** via tabel alokasi `acc_payment_allocations`.

### 5) Petty Cash (`petty_cashes` + `petty_cash_lines` + `petty_cash_transactions`)
Mendukung sistem imprest/fluktuatif per cabang/PT:
- **A. Top-Up / Pengisian Kas Kecil (`PettyCashReplenished`)**:
  - **Debit**: Kas Kecil Cabang (`petty_cash_coa_id`)
  - **Kredit**: Bank / Kas Utama (`source_bank_coa_id`)
- **B. Pengeluaran Kas Kecil (`PettyCashApproved`)** — terpicu setelah approval berjenjang (`approved` + `approved_acc`):
  - **Debit**: Akun Biaya sesuai masing-masing baris `petty_cash_lines` (`expense_coa_id`)
  - **Kredit**: Kas Kecil Cabang (`petty_cash_coa_id`)

---

## 7. Urutan Implementasi (Roadmap)

1. **Sprint 1 — Fondasi Multi-PT & COA**: migrasi tabel `master_companies`, `master_branches`, `acc_chart_of_accounts`, `acc_fiscal_periods`, `acc_sequences` + command `legacy:sync-companies` & `legacy:sync-coa`.
2. **Sprint 2 — Journal Engine & Migrasi Histori**: bangun `acc_journals`, `acc_journal_lines`, `acc_posting_rules`, `JournalPostingService`, UI Jurnal Manual + Reversal, serta command `legacy:sync-journals` + `legacy:verify-ledger` untuk `artama` & `triata`.
3. **Sprint 3 — Auto-Journal Gelombang 1**: sambungkan **Petty Cash** & **BOP** ke `JournalPostingService` (volume harian paling tinggi & cepat terasa manfaatnya).
4. **Sprint 4 — Auto-Journal Gelombang 2**: sambungkan **Invoice Masuk**, **Invoice Keluar**, dan **Payment** (AR/AP + alokasi cicilan + PPN/PPh).
5. **Sprint 5 — Laporan Keuangan Satu Pintu**: Buku Besar (GL), Neraca Saldo (Trial Balance), Laba Rugi, Neraca — bisa filter per PT, per Cabang, atau **Konsolidasi Group**.
