# Bedah Rumus & Query Asli Aplikasi Accounting Legacy (`acc`)

Dokumen referensi teknis ini membedah seluruh rumus perhitungan, query SQL, helper agregasi, mekanisme `contra_account`, siklus status (`draft` / `posting` / `closing`), auto-journal, perbedaan implementasi **PT Artama Sentosa Indonesia (`Artama`)** vs **PT Triata Mulia Indonesia (`Triata`)**, serta daftar temuan bug/anomali riil pada kode sumber dan database live aplikasi legacy `acc` (CakePHP 4).

Tujuan dokumen ini adalah menjadi acuan tunggal (*single source of truth*) saat migrasi menu accounting 1-per-1 ke aplikasi **KITA** (Laravel 12 + Inertia + React), sehingga setiap angka laporan dapat direkonsiliasi dengan selisih `0,00` (atau setiap selisih akibat perbaikan bug legacy dapat dijelaskan secara eksak hingga ke rupiah dan nomor jurnal).

---

## 1. Ringkasan Arsitektur, File Sumber & Statistik Live DB (`u1257849_triatama`)

Aplikasi legacy `acc` berlokasi di `d:\APPEditing\Project\TRIATAMA GROUP\app-triatama\acc`, dibangun dengan **CakePHP 4 (PHP 7.4.4)** dan terhubung ke database MySQL **`u1257849_triatama`** (host lokal `127.0.0.1:3308`).

### 1.1 Peta File Sumber Utama

| Komponen | Lokasi File (relatif terhadap `acc/`) | Ukuran / Peran |
|---|---|---|
| Controller Jurnal Artama | `src/Controller/Acc/ArtamaAccJournalsController.php` | 9.670 baris — seluruh CRUD jurnal, posting, import, dan 7 laporan keuangan Artama |
| Controller Jurnal Triata | `src/Controller/Acc/TriataAccJournalsController.php` | 4.395 baris — duplikasi terpisah untuk Triata (memiliki perbedaan logika pada `dataLabaRugi` & `workSheetBalanceReport`) |
| Controller COA Artama | `src/Controller/Acc/ArtamaAccChartOfAccountsController.php` | CRUD COA 5-level & import/export Saldo Awal (`beginningBalanceExportImport` L665-1050) |
| Controller Auto-Journal | `src/Controller/Acc/ArtamaAccJournalAutoController.php` | Auto-jurnal Invoice Keluar (AR), Invoice Masuk (AP), dan Petty Cash (belum selesai) |
| Controller Mapping | `ArtamaAccJournalMappingsController.php`, `ArtamaAccAccountMappingsController.php` | Pengelolaan tabel mapping jurnal & akun |
| Model / Table | `src/Model/Table/ArtamaAccJournalsTable.php`, `ArtamaAccChartOfAccountsTable.php` | Query `datarowCOA()` dan penomoran jurnal `getMax()` |
| Engine Agregasi | `src/Controller/Component/KrsComponent.php` | 950 baris — `sumDataJournalShow`, `GetSchemaCOAShow`, `GetSchemaCOAGlobalShow`, `GetSchemaCOAGlobalMultiShow`, `flipTheValue`, `totalLabaRugi` |
| View Helper | `src/View/Helper/KrsHelper.php` | 962 baris — `selectCOAType`, `journalType`, `statusDC`, `statusPost`, `incomeMultiPercentNew`, format mata uang `cur()` |
| Template Laporan (berisi rumus view) | `templates/Acc/ArtamaAccJournals/{general_ledger_report,trial_balance_report,work_sheet_balance_report,balance_sheet_percent_report,income_global_report,income_multi_report}.php` | Sebagian besar kalkulasi subtotal, grand total, running balance, dan persentase berada di layer template PHP |

### 1.2 Statistik Tabel & Integritas Live DB (`u1257849_triatama`)

| Entitas / Tabel | Jumlah Row | Catatan Penting |
|---|---:|---|
| `artama_acc_chart_of_accounts` | 2.037 | Tree 5 level; Saldo Awal tersimpan di kolom `beginning_balance_debet` & `beginning_balance_credit` |
| `artama_acc_journals` | 12.058 | Rentang tanggal: `2025-02-14` s/d `2026-04-17` (1 jurnal di 2025, 12.057 jurnal di 2026) |
| `artama_acc_journal_lines` | 24.117 | Detail debet/kredit per COA Level 5 |
| `artama_acc_journal_mappings` | 35 | Mapping tipe jurnal legacy |
| `artama_acc_account_mappings` | 6 | Mapping akun default |
| `artama_acc_beginning_balances` | **0** | **TIDAK DIPAKAI!** Saldo awal disimpan langsung di tabel COA |
| `triata_acc_chart_of_accounts` | 4.760 | Tree 5 level (termasuk ~4.004 akun piutang pelanggan) |
| `triata_acc_journals` | 17.789 | Rentang tanggal: `2026-01-01` s/d `2026-04-30` |
| `triata_acc_journal_lines` | 35.586 | Detail debet/kredit per COA Level 5 |
| `triata_acc_journal_mappings` | 35 | Mapping tipe jurnal legacy |
| `triata_acc_account_mappings` | 6 | Mapping akun default |
| `triata_acc_beginning_balances` | **0** | **TIDAK DIPAKAI!** Saldo awal disimpan langsung di tabel COA |
| `coa_mappings` & `jenis_biaya` | Aktif | Digunakan oleh `ArtamaAccJournalAutoController` untuk auto-jurnal AR/AP |

### 1.3 Hasil Cek Integritas Saldo Awal & Keseimbangan Jurnal (Live DB)

1. **Keseimbangan Saldo Awal (Beginning Balance) Level 5:**
   - **Artama:** `SUM(beginning_balance_debet) = 79.376.467.318,61` vs `SUM(beginning_balance_credit) = 79.376.467.318,61` — **selisih `0,00` (Balance)**.
   - **Triata:** `SUM(beginning_balance_debet) = 116.057.500.116,20` vs `SUM(beginning_balance_credit) = 116.057.500.116,20` — **selisih `0,00` (Balance)**.
2. **Keseimbangan Jurnal (`SUM(debet) = SUM(credit)` per `journal_id`):**
   - **Artama:** ditemukan **1 jurnal tidak balance**:
     - `id = 6196`, `code = '260126-032'`, `date = '2026-01-26'`, `journal_type = 'Bank Credit'`, `status = 'posting'`, hanya memiliki **1 baris detail** (`debet = 0,00`, `credit = 500.000,00`, **selisih `-500.000,00`**).
   - **Triata:** **0 jurnal tidak balance**.

---

## 2. Status Jurnal (`draft` / `posting` / `closing`), Penomoran & Siklus Hidup

### 2.1 Definisi Status & Jenis Jurnal

- **Kolom DB `status`:** `ENUM('draft', 'posting', 'closing') DEFAULT 'draft'`.
- **11 Nilai `journal_type` (`KrsHelper::journalType()` L637-641):**
  - `BKM` (BKM), `BKK` (BKK), `Bank Debet` (Bank Debet), `Bank Credit` (Bank Credit), `Memorial` (Umum), `Adjustment` (Penyesuaian), `Closing` (Penutup), `Beginning Balance` (Saldo Awal), `Invoice` (Invoice), `Invoice Masuk` (Invoice Masuk), `Operational` (Operasional).
- **Distribusi Live DB:**
  - **Artama (12.058 jurnal):** 100% berstatus **`posting`** (`is_active = NULL`, `tax = 'D'`). Rincian per tipe: `Invoice` (3.494), `Operational` (2.632), `Bank Credit` (2.428), `Bank Debet` (1.709), `Memorial` (761), `BKK` (456), `Invoice Masuk` (378), `BKM` (187), `Adjustment` (13). **0 `draft`, 0 `closing`.**
  - **Triata (17.789 jurnal):**
    - `status = 'posting'` (17.693 jurnal): `Operational` (6.692), `Bank Credit` (5.215), `Invoice` (2.525), `Bank Debet` (1.842), `Memorial` (957), `Invoice Masuk` (360), `BKK` (91), `BKM` (11).
    - `status = 'draft'` (**96 jurnal**): seluruhnya bertipe `Invoice Masuk`.
    - `status = 'closing'`: **0 jurnal**.

### 2.2 Transisi Status di Controller

1. **Pembuatan Jurnal (`draft`):**
   - Input manual `addMany()` (`ArtamaAccJournalsController.php` L322-484), import Excel `import()` (L1355-1490), serta auto-jurnal `saveJurnalInvoices()` & `saveJurnalInvoiceMasuk()` (`ArtamaAccJournalAutoController.php`) selalu menyimpan jurnal baru dengan `status = 'draft'`.
2. **Posting (`draft` menjadi `posting`):**
   - Method `postingSave()` (Artama L592-677 / Triata L579-664) memperbarui jurnal terpilih via `updateAll`:
     ```php
     $this->ArtamaAccJournals->updateAll(
         ['status' => 'posting', 'date_posting' => $dataDate, 'is_log' => $auditLog],
         ['id' => $journalMemorialId]
     );
     ```
3. **Status `closing`:**
   - **TIDAK PERNAH ditulis, diperiksa, atau di-enforce di seluruh controller aktif `acc`!** Tidak ada fitur tutup buku (*period lock*) maupun *closing entry* otomatis di `acc`.

### 2.3 Mekanisme Penomoran Jurnal & Revisi Kode

- **Generator kode (`ArtamaAccJournalsTable::getMax()`, L219-238):**
  - Format: `YYMMDD-NNN`.
  - Menghitung `MAX(RIGHT(code, 3)) + 1` yang dikelompokkan berdasarkan `SUBSTRING(code, 1, 6)` dan `journal_type`.
  - **Catatan risiko:** tidak menggunakan row lock (`SELECT ... FOR UPDATE`), sehingga rawan bentrok nomor saat input bersamaan.
- **Revisi tanggal saat edit (`editMany()`, Artama L516-526):**
  - Jika user mengubah tanggal jurnal pada form edit, kode lama di-append ke kolom `code_revision`, lalu kode baru di-generate berdasarkan tanggal baru.

### 2.4 TEMUAN KRITIS — Matriks Inkonsistensi Filter `status = 'posting'` Antar Laporan

Aplikasi legacy `acc` **tidak konsisten** menerapkan filter `status = 'posting'` antar laporan:

| Laporan / Method | Filter `status = 'posting'`? | Referensi Baris (Artama / Triata) | Dampak Riil (khususnya Triata dengan 96 `draft`) |
|---|:---:|---|---|
| `trialBalanceReport` (Neraca Saldo) | **YA** | Artama L5889, L5898 / Triata L1887, L1896 | Mengecualikan 96 jurnal `draft` Triata |
| `workSheetBalanceReport` (Neraca Lajur) | **YA** | Artama L2176, L2185, L2194 / Triata L2371, L2380 | Mengecualikan 96 jurnal `draft` Triata |
| `rowSaldoDitahan` (Legacy, tidak dipanggil) | **YA** | Artama L3100, L3109, L3118 / Triata L2906, L2915, L2924 | Tidak aktif dipakai |
| `generalLedgerReport` (Buku Besar) | **TIDAK** | Artama L788 | **Mengikutsertakan jurnal `draft`!** |
| `dataBalanceActivaPasiva` (Neraca %) | **TIDAK** | Artama L8841 / Triata L3618 | **Mengikutsertakan jurnal `draft`!** |
| `dataLabaRugi` & `dataLabaRugiBerjalan` (L/R Global & Neraca) | **TIDAK** | Artama L5806, L5816 / Triata L3280, L3290 | **Mengikutsertakan jurnal `draft`!** |
| `dataLabaRugiMulti` (L/R Multi Bulan) | **TIDAK** | Artama L4900 | **Mengikutsertakan jurnal `draft`!** |

> **Implikasi:** Pada **Triata**, angka **Neraca Saldo & Neraca Lajur** akan berbeda dengan angka **Neraca %, Laba Rugi, dan Buku Besar** tepat sebesar nilai 96 jurnal `Invoice Masuk` yang masih berstatus `draft`.

---

## 3. Struktur COA, Beginning Balance & Posisi `contra_account`

### 3.1 Hierarki COA & Sumber Saldo Awal

- COA memakai struktur tree 5 level (`parent_id`, `lft`, `rght`, `level`).
  - `level = 4`: header sub-kelompok akun (ditampilkan sebagai judul dan baris `TOTAL <NAMA LEVEL 4>` di laporan).
  - `level = 5`: akun detail tempat seluruh baris jurnal (`*_acc_journal_lines`) dan saldo awal dicatat.
- Query master COA di model (`ArtamaAccChartOfAccountsTable::datarowCOA()`) mengurutkan data berdasarkan `code ASC, lft ASC`.
- **Sumber Saldo Awal (Beginning Balance):**
  - Tabel `artama_acc_beginning_balances` dan `triata_acc_beginning_balances` berjumlah **0 baris (tidak digunakan)**.
  - Saldo awal disimpan langsung di kolom `beginning_balance_debet` dan `beginning_balance_credit` pada tabel COA (`*_acc_chart_of_accounts`), dan di-upload massal melalui menu **Saldo Awal** (`ArtamaAccChartOfAccountsController::beginningBalanceExportImport`, L665-1050).

### 3.2 Daftar Lengkap 42 Nilai `journal_type` COA & Kolom `groups`

Didefinisikan di `KrsHelper::selectCOAType()` (L571-582):

1. **19 Kelompok Aktiva (Neraca Sisi Debet):**
   `aset`, `aset_lancar`, `kas_setara_kas`, `investasi`, `investasi_jangka_panjang`, `piutang`, `piutang_pemegang_saham`, `piutang_afiliasi`, `piutang_karyawan`, `piutang_lain_lain`, `piutang_pajak`, `persediaan_barang`, `uang_muka_pembelian`, `pajak_dibayar_dimuka`, `beban_dibayar_dimuka`, `aset_tidak_lancar`, `aset_tetap`, `akumulasi_depresiasi`, `aset_lain_lain`.
2. **15 Kelompok Pasiva & Ekuitas (Neraca Sisi Kredit):**
   `kewajiban`, `kewajiban_lancar`, `hutang_usaha`, `hutang_afiliasi`, `pendapatan_diterima_dimuka`, `biaya_yang_masih_harus_dibayar`, `hutang_pajak`, `hutang_bank`, `hutang_leasing`, `hutang_pemegang_saham`, `hutang_karyawan`, `hutang_lain_lain`, `kewajiban_tidak_lancar`, `kewajiban_pajak_tangguhan`, `ekuitas`.
3. **8 Kelompok Laba Rugi:**
   `pendapatan`, `retur_pendapatan`, `potongan_pendapatan`, `beban_pokok_pendapatan`, `beban_pendapatan`, `beban_administrasi_umum`, `pendapatan_non_operasional`, `beban_non_operasional`.

- **Kolom `groups` (`KrsHelper::statusPost()`, L615-619):** bernilai `'neraca'` atau `'laba-rugi'`. Kolom ini **hanya digunakan pada Neraca Lajur (`workSheetBalanceReport`)** untuk memisahkan kolom **Laba Rugi** vs kolom **Neraca**.

### 3.3 TEMUAN KRITIS — Posisi `contra_account` & Akun Kontra Nyata di DB

1. **Status Kolom `contra_account`:**
   - Pada database live, kolom `contra_account` bernilai **`NULL` pada 100% baris** di **Artama (2.037 / 2.037 baris)** maupun **Triata (4.760 / 4.760 baris)**.
   - Kolom `contra_account` **TIDAK PERNAH dibaca** di satu pun controller, model, component, ataupun template laporan di `acc`.
2. **Daftar Akun Kontra & Akun Ber-`normal_balance` Berlawanan di Live DB:**

| Entitas | Kode COA | Nama Akun | `journal_type` | `normal_balance` | `groups` | Saldo Awal Kredit (`bb_c`) |
|---|---|---|---|---:|---|---:|
| Artama / Triata | `1.10.3.03.0001` | Cadangan Penyisihan Piutang Tak Tertagih | `piutang` | `C` | `neraca` | Artama: `4.084.750.203,67` / Triata: `1.154.336.718,76` |
| Artama / Triata | `1.20.4.02.0001` | Akumulasi Depresiasi - Bangunan | **`aset_tetap`** | `C` | `neraca` | Artama: `2.092.370.798,00` / Triata: `1.522.500.174,00` |
| Artama / Triata | `1.20.4.02.0002` | Akumulasi Depresiasi - Fasilitas Pendukung | **`aset_tetap`** | `C` | `neraca` | Artama: `163.901.230,67` / Triata: `NULL` |
| Artama / Triata | `1.20.4.02.0003` | Akumulasi Depresiasi - Mesin & Peralatan | **`aset_tetap`** | `C` | `neraca` | Artama: `771.210.230,97` / Triata: `1.139.034.243,52` |
| Artama / Triata | `1.20.4.02.0004` | Akumulasi Depresiasi - Inventaris Kantor | **`aset_tetap`** | `C` | `neraca` | Artama: `1.673.863.062,58` / Triata: `691.911.033,54` |
| Artama / Triata | `1.20.4.02.0005` | Akumulasi Depresiasi - Kendaraan | **`aset_tetap`** | `C` | `neraca` | Artama: `6.465.750.017,03` / Triata: `26.589.768.338,62` |
| Artama / Triata | `1.20.5.01.0002` | Akumulasi Amortisasi Aset Tidak Berwujud | **`aset_tetap`** | `C` | `neraca` | `NULL` |
| Artama / Triata | `1.20.7.01.0005` | Akumulasi Depresiasi - Aset Sewa Guna Usaha | `aset_lain_lain` | `C` | `neraca` | `NULL` |
| **Artama** | `3.30.1.01.0001` | **Laba (Rugi) Ditahan** | `ekuitas` | **`D`** (anomali!) | `neraca` | `43.860.860.999,40` |
| **Triata** | `2.10.1.01.0020` | Hutang Usaha - PT. Bumi Nyiur Ecopratama | `hutang_usaha` | **`D`** (anomali!) | `neraca` | `NULL` |
| **Triata** | `2.10.2.01.0020` | Pendapatan Diterima Dimuka - PT. Bumi Nyiur Ecopratama | `pendapatan_diterima_dimuka` | **`D`** (anomali!) | `neraca` | `NULL` |
| **Triata** | `3.20.1.01.0001` | Dividen | `ekuitas` | `D` | `neraca` | `NULL` |
| **Triata** | `7.10.1.01.0099` | Beban lain-lain | `beban_administrasi_umum` | `D` | **`neraca`** (anomali!) | `NULL` |

> **Perhatikan:** Tidak ada satu pun akun di database Artama maupun Triata yang memakai `journal_type = 'akumulasi_depresiasi'` (0 baris!). Seluruh akun Akumulasi Depresiasi disimpan di bawah `journal_type = 'aset_tetap'` (dan 1 akun di `aset_lain_lain`).

3. **Mekanisme Kerja Akun Kontra di Laporan `acc`:**
   - **Di Neraca (`dataBalanceActivaPasiva`):** seluruh 19 bucket Aktiva (termasuk `piutang`, `aset_tetap`, `akumulasi_depresiasi`, `aset_lain_lain`) diproses dengan mode `'debetMinuscredit'`.
     - Pada `KrsComponent::GetSchemaCOAShow()`:
       - Saldo awal dihitung: `($bb_credit > 0) ? ($bb_debet - $bb_credit) : $bb_debet`. Untuk `Cadangan Penyisihan Piutang`, hasilnya `0 - 4.084.750.203,67 = -4.084.750.203,67` (**negatif**).
       - Mutasi jurnal dihitung: `totalDebet - totalCredit`. Penambahan akumulasi penyusutan di sisi Kredit otomatis menghasilkan angka **negatif**.
     - Karena nilainya sudah negatif, saat template `balance_sheet_percent_report.php` menjumlahkan dengan operator `+` (`$totalAsetTidakLancar = ... + $grandTotalAsetTetap + $grandTotalAkumulasiDepresiasi + ...`), akun kontra secara otomatis **mengurangi** nilai total Aktiva tanpa perlu membaca kolom `contra_account`.
   - **Di Neraca Saldo (`trialBalanceReport`) & Neraca Lajur (`workSheetBalanceReport`):** keduanya membaca `normal_balance` (`'D'` vs `'C'`), **bukan** `journal_type`.
     - Akibat anomali pada Artama COA `3.30.1.01.0001` (`Laba (Rugi) Ditahan`) yang `normal_balance = 'D'`: di **Neraca %**, akun ini diproses sebagai `ekuitas` (`creditMinusdebet`) sehingga saldo awal kreditnya tampil **+43,86 M**; namun di **Neraca Saldo / Neraca Lajur**, jika suatu saat ada jurnal mutasi ke akun ini, mutasinya akan ditaruh di kolom **Debet** bukan Kredit!

---

## 4. Bedah Lengkap Engine Agregasi `KrsComponent.php`

Seluruh laporan Neraca dan Laba Rugi bergantung pada `src/Controller/Component/KrsComponent.php` (baris 370–838). Struktur data antar method dikemas dalam string berpemisah caret (`^`).

### 4.1 `sumDataJournalShow($data, $idJournal, $dk)` (L570-594)

```php
if ($dk == 'debet') {
    $resultTotal = $totalDebet;
} elseif ($dk == 'credit') {
    $resultTotal = $totalCredit;
} elseif ($dk == 'creditMinusdebet') {
    $resultTotal = $totalCredit - $totalDebet;
} elseif ($dk == 'debetMinuscredit') {
    $resultTotal = $totalDebet - $totalCredit;
} else {
    $resultTotal = $totalDebet - $totalCredit;
}
// Jika $data[$idJournal] kosong -> return false (di-coerce menjadi 0 saat round() / penjumlahan)
```

### 4.2 `flipTheValue($value)` (L596-607)

Membalik tanda angka (`< 0` dikembalikan `abs($value)`, `>= 0` dikembalikan `0 - $value`). Dipakai hanya pada `rowSaldoDitahan` (legacy).

### 4.3 `GetSchemaCOAShow($dataCOA, $dataJournalCOA, $dataStatusDebetCredit, $flip = false)` (L443-504)

Digunakan oleh **Neraca (`dataBalanceActivaPasiva`)** dan **`rowSaldoDitahan`**.

- Melakukan loop linear atas hasil `datarowCOA()` (terurut `code ASC, lft ASC`):
  - Saat bertemu `level == 4`, menyimpan `$parentIdLevel4 = $coaData['id']` dan `$listCOA[$id]['Level4'] = "code^name"`.
  - Saat bertemu `level == 5`, hanya diproses jika `$coaData['parent_id'] == $parentIdLevel4`. *(Rapuh: jika kode COA anak terurut sebelum parent Level 4-nya, akun anak akan hilang dari laporan!)*
- **Rumus Beginning Balance (L477-481 — identik juga di L407-411, L540-544, L671-675, L741-745):**
  ```php
  if ($dataStatusDebetCredit == 'debet' || $dataStatusDebetCredit == 'debetMinuscredit') {
      $totalBeginningBalance = ($data5['beginning_balance_credit'] > 0)
          ? $data5['beginning_balance_debet'] - $data5['beginning_balance_credit']
          : $data5['beginning_balance_debet'];
  } else {
      // BUG LATEN: untuk akun sisi kredit, jika beginning_balance_debet > 0,
      // rumus menghitung (D - C) bukannya (C - D)!
      $totalBeginningBalance = ($data5['beginning_balance_debet'] > 0)
          ? $data5['beginning_balance_debet'] - $data5['beginning_balance_credit']
          : $data5['beginning_balance_credit'];
  }
  ```
  *(Verifikasi live DB: saat ini di Artama & Triata terdapat **0 akun** sisi Pasiva/Ekuitas yang memiliki `beginning_balance_debet > 0`, sehingga bug ini belum aktif pada data 2026 namun wajib diperbaiki di KITA menjadi `C - D`.)*
- **Total baris:**
  ```php
  $totalJournals = round($dataJournalDebetCredit, 2) + $totalBeginningBalance;
  $totalJournal  = ($flip == true) ? $this->flipTheValue($totalJournals) : $totalJournals;
  if ($totalJournal != 0) {
      $listCOA[$data4['id']]['Level5'][] =
          $data5['code'].'^'.$data5Name.'^'.$dataJournalDebetCredit.'^'.$totalBeginningBalance.'^'.$totalJournal;
  }
  ```

### 4.4 `GetSchemaCOAGlobalShow(...)` (L370-441)

Digunakan oleh **Laba Rugi Global (`dataLabaRugi`)** dan **`dataLabaRugiBerjalan`**.

- Menghitung sekaligus 2 periode:
  - `Now`: mutasi bulan terpilih (`$dataJournalCOA`).
  - `After`: mutasi kumulatif Year-to-Date (`$dataJournalCOAAfter`).
- Mengemisi baris jika `$totalJournalNow != 0 || $totalJournalAfter != 0`, dengan format 7 elemen:
  `code^name^debetCreditNow^debetCreditAfter^totalBeginningBalance^totalJournalNow^totalJournalAfter`
- **Detail krusial:** Baik view `income_global_report.php` maupun helper `KrsComponent::totalLabaRugi($listCOA, $statusCOA, $usingBeginningBalance = false)` (L818-838) hanya mengambil **elemen index `[2]` (`debetCreditNow`) dan index `[3]` (`debetCreditAfter`)**, yaitu **mutasi jurnal murni TANPA Beginning Balance**.

### 4.5 `GetSchemaCOAGlobalMultiShow(...)` (L506-568)

Digunakan oleh **Laba Rugi Multi Bulan (`dataLabaRugiMulti`)**.

- Melakukan loop `for ($i = $monthFrom; $i <= $monthEnd; $i++)`, mengambil `$dataJournalCOA[$monthData]` untuk setiap bulan, dan mengisi:
  - `$listCOA[$id4]['Level5Name'][] = "coaId^code^name"`
  - `$listCOA[$id4]['Level5'][$monthData][$coaId] = "coaId^debetCredit^totalBeginningBalance^totalJournal"`

### 4.6 `totalLabaRugi(...)` (L818-838) & `totalCOADetail(...)` (L799-815)

- `totalLabaRugi($listCOA, 'after', false)`: mengembalikan array berisi nilai `debetCreditAfter` (index `[3]`) untuk semua baris Level 5 dalam satu bucket, lalu dijumlahkan oleh pemanggil dengan `round(array_sum(...), 2)`.
- `totalCOADetail($listCOA, false)`: mengembalikan array berisi nilai `debetCredit` (index `[2]`) dari output `GetSchemaCOAShow` (dipakai di `rowSaldoDitahan`).

---

## 5. Bedah `dataBalance`, `dataBalanceActivaPasiva`, `dataLabaRugiBerjalan` & Neraca %

- **Entry point:** `balanceSheetPercentReport()` (Artama L6251-6284 / Triata L3335-3368) memanggil `dataBalance($filterDate, $filterCheckGlobal)` (Artama L8607-8648 / Triata L3370-3429).
- **Parameter input:**
  - `$filterDate`: tanggal posisi Neraca (`YYYY-MM-DD`, dikonversi dari `dd-mm-yyyy`).
  - `$filterCheckGlobal`: `'N'` = Detail (tampil sampai Level 5), `'Y'` = Global (hanya subtotal Level 4).

### 5.1 Query SQL Aktiva & Pasiva (`dataBalanceActivaPasiva`, Artama L8839-8847)

```sql
SELECT
    l.artama_acc_chart_of_account_id AS coaId,
    SUM(l.debet)  AS totalDebet,
    SUM(l.credit) AS totalCredit
FROM artama_acc_journals j
LEFT JOIN artama_acc_journal_lines l
    ON l.artama_acc_journal_id = j.id
WHERE l.artama_acc_chart_of_account_id IN (<gabungan ID level 5 dari 19 bucket Aktiva + 15 bucket Pasiva>)
  AND j.date <= :filterDate
GROUP BY l.artama_acc_chart_of_account_id
ORDER BY l.artama_acc_chart_of_account_id ASC;
```

> **Perhatian:** Query ini **TIDAK memfilter `j.status = 'posting'`** (baik di Artama L8841 maupun Triata L3618).

### 5.2 Peta Lengkap 34 Bucket `journal_type` di `dataBalanceActivaPasiva`

| Bagian Neraca | `journal_type` yang Diekstrak di Kode | Mode `dk` | Catatan / Bug di Kode Asli |
|---|---|---|---|
| **Aset Lancar** (14 bucket) | `aset`, `aset_lancar`, `kas_setara_kas`, `investasi`, `piutang`, `piutang_pemegang_saham`, `piutang_afiliasi`, `piutang_karyawan`, `piutang_lain_lain`, `piutang_pajak`, `persediaan_barang`, `uang_muka_pembelian`, `pajak_dibayar_dimuka`, `beban_dibayar_dimuka` | `debetMinuscredit` | `piutang` memuat `1.10.3.03.0001` (Cadangan Penyisihan) yang otomatis bernilai negatif |
| **Aset Tidak Lancar** (5 bucket) | **`AsetTidakLancar_tidak_lancar`** | `debetMinuscredit` | **BUG TYPO** di Artama L8739 & Triata L3516! Di DB tersimpan `aset_tidak_lancar` |
| *(lanjutan)* | **`InvestasiJangkaPanjang`** | `debetMinuscredit` | **BUG TYPO CamelCase** di Artama L8684 & Triata L3461! Di DB tersimpan `investasi_jangka_panjang` (4 akun Level 5 di Artama, 16 akun Level 5 di Triata; saat ini semua bersaldo 0) |
| *(lanjutan)* | `aset_tetap` | `debetMinuscredit` | Memuat 6 akun Akumulasi Depresiasi/Amortisasi yang otomatis bernilai negatif |
| *(lanjutan)* | `akumulasi_depresiasi` | `debetMinuscredit` | 0 akun di live DB; bila ada, dijumlahkan dengan `+` karena nilainya negatif |
| *(lanjutan)* | `aset_lain_lain` | `debetMinuscredit` | Memuat `1.20.7.01.0005` Akumulasi Depresiasi Aset Sewa Guna Usaha |
| **Kewajiban Lancar** (12 bucket) | `kewajiban`, `kewajiban_lancar`, `hutang_usaha`, `hutang_afiliasi`, `pendapatan_diterima_dimuka`, `biaya_yang_masih_harus_dibayar`, `hutang_pajak`, `hutang_bank`, `hutang_leasing`, `hutang_pemegang_saham`, `hutang_karyawan`, `hutang_lain_lain` | `creditMinusdebet` | — |
| **Kewajiban Tidak Lancar** (2 bucket) | `kewajiban_tidak_lancar`, `kewajiban_pajak_tangguhan` | `creditMinusdebet` | — |
| **Ekuitas** (1 bucket) | `ekuitas` | `creditMinusdebet` | Sudah mencakup akun COA `3.30.1.01.0001` (`Laba (Rugi) Ditahan`) |

### 5.3 Rumus Penjumlahan di View `balance_sheet_percent_report.php`

- Setiap Level 4: `$totalLevel4 = array_sum($subTotalLevel5)` menggunakan index `[4]` (`$totalJournal = round(D-C atau C-D, 2) + $totalBeginningBalance`).
- Setiap bucket: `$grandTotal<Bucket> = empty($arr) ? 0 : round(array_sum($arr), 2)`.
- **Total Aset Lancar (L1051):** penjumlahan 14 bucket Aset Lancar.
- **Total Aset Tidak Lancar (L1404):**
  ```php
  $totalAsetTidakLancar = $grandTotalAsetTidakLancar
      + $grandTotalInvestasiJangkaPanjang
      + $grandTotalAsetTetap
      + $grandTotalAkumulasiDepresiasi
      + $grandTotalAsetLainLain;
  ```
- **Total Aktiva (L1413):** `$totalAktiva = $totalAsetLancar + $totalAsetTidakLancar`.
- **Total Kewajiban Lancar (L2258):** penjumlahan 12 bucket Kewajiban Lancar.
- **Total Kewajiban Tidak Lancar (L2407):** `$totalKewajibanTidakLancar = $grandTotalKewajibanTidakLancar + $grandTotalKewajibanPajakTangguhan`.
- **Total Ekuitas (L2542):**
  ```php
  $totalEkuitas = $grandTotalEkuitas + $grandTotalLabaRugiDitahan + $grandTotalLabaRugiBerjalan;
  ```
- **Total Pasiva / Kewajiban & Ekuitas (L2552):** `$totalPasiva = $totalKewajibanLancar + $totalKewajibanTidakLancar + $totalEkuitas`.
- **Indikator Balance (L2576):** `(round($totalAktiva, 2) == round($totalPasiva, 2)) ? "table-success" : "table-danger"`.

### 5.4 Rumus `dataLabaRugiBerjalan` di Dalam `dataBalance` (Artama L8626-8641 & L9034-9076; Triata L3388-3423)

```php
$filterDateStart = date("Y-m-d", mktime(0, 0, 0, (int)$month, 1, (int)$year));
$filterDateEnd   = date("Y-m-t", mktime(0, 0, 0, (int)$month + 1, 0, (int)$year)); // BUG: selalu akhir bulan!

$filterConditionDateNow   = ["ArtamaAccJournals.date BETWEEN '$filterDateStart' AND '$filterDateEnd'"];
$filterConditionDateAfter = ["YEAR(ArtamaAccJournals.date) =" => $year, "ArtamaAccJournals.date <=" => $filterDateEnd];

$this->dataLabaRugiBerjalan($filterConditionDateNow, $filterConditionDateAfter, $grandTotalLabaRugiBerjalan);
$grandTotalLabaRugiDitahan = 0; // HARDCODED 0!
```

Di dalam `dataLabaRugiBerjalan()` (L9034-9076):
1. Memanggil `$this->dataLabaRugi(...)`.
2. Mengambil total kumulatif YTD (`'after'`, **tanpa Beginning Balance**) untuk ke-8 bucket L/R memakai `$this->Krs->totalLabaRugi($listCOA..., 'after')`, masing-masing dibulatkan `round(array_sum(...), 2)`.
3. Menghitung cascade P&L (L9072-9075):
   ```text
   Total Pendapatan Bersih = GrandTotalPendapatan - (GrandTotalReturPendapatan + GrandTotalPotonganPendapatan)
   Total Laba Kotor        = Total Pendapatan Bersih - GrandTotalBebanPokokPendapatan
   Total Laba Operasional  = Total Laba Kotor - (GrandTotalBebanPendapatan + GrandTotalBebanAdministrasiUmum)
   Laba/Rugi Berjalan      = (Total Laba Operasional + GrandTotalPendapatanNonOperasional) - GrandTotalBebanNonOperasional
   ```

**3 Catatan Kritis pada `dataBalance`:**
1. **Bug Cutoff Tengah Bulan:** Karena `$filterDateEnd` memakai akhir bulan (`Y-m-t`) alih-alih `$filterDate`, jika user membuka Neraca per tengah bulan (mis. `15-03-2026`), Aktiva & Pasiva dihitung s/d `2026-03-15`, sedangkan **Laba/Rugi Berjalan dihitung s/d `2026-03-31`** -> Neraca pasti tidak balance untuk tanggal selain akhir bulan.
2. **Hardcode `$grandTotalLabaRugiDitahan = 0`:** Di Artama (L8641) dan Triata (L3422, blok lama tahun 2022/2023 di-comment out), `grandTotalLabaRugiDitahan` di-set `0` karena Saldo Laba Ditahan awal tahun sudah dibukukan ke akun COA `3.30.1.01.0001` di bawah bucket `ekuitas`.
3. **Dampak Lintas Tahun pada Live DB Artama:** Di `artama_acc_journals` terdapat **1 jurnal bertanggal `2025-02-14`** dengan dampak P&L neto sebesar **`-150.000,00`** (dan belum ditutup ke `3.30.1.01.0001`). Saat Neraca 2026 ditarik, sisi Neraca (Kas/Hutang) dari jurnal 2025 ikut terbaca karena `j.date <= 2026-xx-xx`, tetapi sisi P&L-nya (`-150.000,00`) **tidak terbaca** oleh `dataLabaRugiBerjalan` (`YEAR(date) = 2026`) maupun `grandTotalLabaRugiDitahan` (`0`) -> memicu selisih Neraca permanen sebesar **Rp 150.000,00**.

---

## 6. Bedah `rowSaldoDitahan` (Legacy / Tidak Dipanggil di Kode Aktif)

- **Lokasi:** `ArtamaAccJournalsController.php` L3025-3233 dan `TriataAccJournalsController.php` L2831-3040.
- **Status:** **DEAD CODE / LEGACY** dari taksonomi COA lama (`KrsHelper::selectCOATypeOld()`, era 2021–2022). Method ini sudah **tidak dipanggil** oleh `dataBalance()` maupun `balanceSheetPercentReport()` (hanya dipakai oleh method lama `workSheetBalanceReport230306` dan `trialBalanceReport_230703`).
- **Ringkasan Perilaku Asli:**
  - Lookback tanggal mundur 2 tahun: `$beforeDate = date("Y-m-d", mktime(0, 0, 0, 12, 31, $year - 2))` (`$year - 2`, bukan `$year - 1`).
  - Memfilter COA berdasarkan nama `journal_type` lama yang sudah tidak ada di database aktif: `aktiva_tetap`, `saldo_ditahan`, `prive`, `pendapatan`, `pendapatan_lain`, `harga_pokok_penjualan`, `beban_lain_lain`, `beban`, `beban_pemasaran`.
  - Memfilter `'status' => 'posting'` pada ketiga query-nya (`priveBeforeRows`, `saldoDitahanBeforeRows`, `labaRugiBerjalanBeforeRows`).
  - Memanggil `GetSchemaCOAShow(..., 'debetMinuscredit', true)` (`$flip = true`) untuk `saldo_ditahan` dan `prive`.
  - Nilai return (L3229): `$resultBeforeSaldoDitahan = $grandTotalBeforeSaldoDitahan + $grandTotalBeforePrive + $totalGrandBeforeLabaRugiBerjalan`.
- **Keputusan Arsitektur di KITA:** **Jangan mem-port `rowSaldoDitahan` legacy.** Ganti dengan desain Retained Earnings resmi: fitur Closing Akhir Tahun (membuat jurnal penutup P&L ke akun `3.30.1.01.0001 Laba (Rugi) Ditahan`), atau hitung otomatis akumulasi L/R tahun-tahun sebelumnya yang belum di-closing sesuai kesepakatan tim accounting.

---

## 7. Bedah `dataLabaRugi` (L/R Global) & `dataLabaRugiMulti` (L/R Multi Bulan)

### 7.1 Laba Rugi Global (`incomeGlobalReport` + `dataLabaRugi`)

- **Lokasi:** `incomeGlobalReport()` (Artama L4942-4980), `dataLabaRugi()` (Artama L5751-5856 / Triata L3226-3330), template `income_global_report.php`.
- **Input:** `filterMYDate` (`MM-YYYY`).
- **Dua Query SQL (keduanya TANPA `status = 'posting'`):**
  1. `rows` (**Bulan Berjalan / `Now`**): `j.date BETWEEN 'YYYY-MM-01' AND 'YYYY-MM-t'`
  2. `rowAfter` (**Kumulatif YTD / `After`**): `YEAR(j.date) = YYYY AND j.date <= 'YYYY-MM-t'`
  - Keduanya melakukan `LEFT JOIN *_acc_journal_lines`, `WHERE coa_id IN (<8 bucket L/R level 5>)`, `GROUP BY coa_id`.

#### Tabel Perbandingan Mode `dk` di `dataLabaRugi`: Artama vs Triata (TEMUAN KRITIS!)

| `journal_type` | Mode `dk` di Artama (L5830-5853) | Mode `dk` di Triata (L3304-3327) | Dampak & Bukti Live DB |
|---|---|---|---|
| `pendapatan` | `creditMinusdebet` | `creditMinusdebet` | Benar (`C - D`) |
| `retur_pendapatan` | `debet` | `debet` | Mengabaikan sisi kredit jika ada koreksi retur (0 baris kredit di live DB saat ini) |
| `potongan_pendapatan` | `creditMinusdebet` | `creditMinusdebet` | **BUG TANDA!** Normal balance potongan = `D`, tetapi dihitung `C - D` lalu dikurangkan (`Pendapatan - (Retur + Potongan)`). Jika ada potongan di Debet, nilainya negatif sehingga malah **MENAMBAH** Pendapatan Bersih! |
| `beban_pokok_pendapatan` | `debetMinuscredit` | **`debet` (BEDA!)** | **Di Triata, 5 baris kredit sebesar Rp 1.004.178,00 DIABAIKAN!** |
| `beban_pendapatan` | `debet` | `debet` | Mengabaikan sisi kredit! Live DB: **Artama 2 baris (Rp 85.500,00)** & **Triata 1 baris (Rp 24.000,00)** diabaikan! |
| `beban_administrasi_umum` | `debetMinuscredit` | **`debet` (BEDA!)** | Di Triata saat ini 0 baris kredit, tetapi akan salah bila ada koreksi kredit beban G&A |
| `pendapatan_non_operasional` | `creditMinusdebet` | `creditMinusdebet` | Benar (`C - D`) |
| `beban_non_operasional` | `debet` | `debet` | Mengabaikan sisi kredit! Live DB: **Artama 2 baris (Rp 4.652.092,00)** & **Triata 3 baris (Rp 7.500,00)** diabaikan! |

> **Total Dampak Kredit Beban yang Diabaikan oleh `dataLabaRugi` (sekaligus membuat Neraca tidak balance!):**
> - **Artama 2026:** **Rp 4.737.592,00** (`260110-004` Rp 75.000 + `260214-005` Rp 10.500 + `260228-002` Rp 2.326.046 + `260228-003` Rp 2.326.046).
> - **Triata 2026:** **Rp 1.035.678,00** (5 baris `beban_pokok_pendapatan` Rp 1.004.178 + `260129-023` Rp 24.000 + 3 baris `Administrasi Bank` Rp 7.500).

- **Cascade Rumus di `income_global_report.php` (L364-682, mutasi jurnal murni tanpa Beginning Balance):**
  ```text
  Pendapatan Bersih          = Pendapatan - (Retur Pendapatan + Potongan Pendapatan)
  Laba Kotor                 = Pendapatan Bersih - Beban Pokok Pendapatan
  Laba Operasional           = Laba Kotor - (Beban Pendapatan + Beban Administrasi Umum)
  Laba Bersih Sebelum Pajak  = (Laba Operasional + Pendapatan Non Operasional) - Beban Non Operasional
  ```

### 7.2 Laba Rugi Multi Bulan (`incomeMultiReport` + `dataLabaRugiMulti` + `income_multi_report.php`)

- **Lokasi:** `ArtamaAccJournalsController::dataLabaRugiMulti()` (L4814-4940), template `income_multi_report.php` (L1-981), helper `KrsHelper::incomeMultiPercentNew()` (L643-677).
- **Query:** loop `for ($i = $monthFrom; $i <= $monthEnd; $i++)` menjalankan 1 query per bulan dengan `WHERE SUBSTRING(ArtamaAccJournals.date, 1, 7) = "$yearFrom-$monthData"` (**tanpa `status = 'posting'`**). Mode `dk` identik dengan `dataLabaRugi` Artama.
- **4 Bug Parah yang Ditemukan pada L/R Multi:**
  1. **Gagal Lintas Tahun (`dataLabaRugiMulti` L4892-4896):** Variabel `$yearEnd` di-parse tetapi **tidak pernah dipakai**; loop memakai `$yearFrom` saja. Jika user memilih rentang lintas tahun (mis. `11-2025` s/d `02-2026`), `$monthFrom (11) > $monthEnd (2)` sehingga loop berjalan 0 kali!
  2. **Copy-Paste Bug di `Beban Non Operasional` (`income_multi_report.php` L889-890):**
     ```php
     $totalNominalRow += $debetCreditPendapatan; // SALAH! Menjumlahkan variabel Pendapatan terakhir, bukan $debetCreditBebanNonOperasional!
     $totalPercentRow += $percenTotalPendapatan; // SALAH!
     ```
  3. **Copy-Paste Bug di Baris `LABA BERSIH SEBELUM PAJAK` Kolom `TOTAL` (`income_multi_report.php` L956 & L620/631):**
     ```php
     // L956 mencetak $grandTotalBebanPokokPendapatanAll (yang sebelumnya juga tertimpa oleh Beban Pendapatan di L620/631),
     // BUKAN $grandTotalLabaBersihSebelumPajakAll!
     echo '<td align="right"><b>'.$this->Krs->cur($grandTotalBebanPokokPendapatanAll).'</b></td>';
     ```
  4. **Kolom Hilang & Rumus `%` Keliru:**
     - Pada blok Level 5 `Potongan Pendapatan` (L375-376), lupa mencetak 2 sel `<td>` untuk kolom `TOTAL` dan `%`.
     - Pada kolom `%` di sisi `TOTAL`, kode menjumlahkan persentase antar bulan (`$totalPercentRow += $percen...`), sehingga jika sebuah akun menyumbang 100% selama 6 bulan, kolom `%` TOTAL tampil **`600%`**.
     - Pembagian `$debetCredit / $total...Percent[$monthData] * 100` tanpa guard `!= 0` rawan *division by zero*.

---

## 8. Bedah Jurnal Umum, Buku Besar, Neraca Saldo & Neraca Lajur

### 8.1 Jurnal Umum (`generalJournalReport`)

- **Lokasi:** `ArtamaAccJournalsController.php` L1298-1309 (Triata L1288-1300).
- Menampilkan daftar jurnal beserta baris detail debet/kredit berdasarkan filter tanggal, jenis jurnal, dan status.

### 8.2 Buku Besar (`generalLedgerReport` + `general_ledger_report.php`)

- **Lokasi:** `ArtamaAccJournalsController.php` L679-938, template `general_ledger_report.php` L197-301.
- **Filter:** Level 4 (`parent_id`), multi Level 5 (`IN`), rentang kode COA (`CAST(REPLACE(code, '.', '') AS SIGNED)`), `filterMYDate` (`<= YYYY-MM`) atau rentang tanggal `filterDateFrom..filterDateEnd`, dan `recipient_payer_name LIKE`.
- **Status filter:** **TIDAK memfilter `status = 'posting'`** (L788).
- **Saldo Awal:** dihitung langsung dari kolom COA:
  `($normal_balance == 'D') ? ($bb_debet - $bb_credit) : ($bb_credit - $bb_debet)`.
  **Bug periode:** tidak menambahkan mutasi jurnal yang terjadi **sebelum `filterDateFrom`**! Jika user memfilter `01-03-2026` s/d `31-03-2026`, saldo awal yang tampil tetap saldo awal 1 Januari, bukan saldo penutupan 28 Februari.
- **BUG KRITIS RUNNING BALANCE (`general_ledger_report.php` L238):**
  - Template mengecek `$dataLedger == 'D'` (posisi Debet/Kredit **baris jurnal**), **BUKAN** `$COANormalBalance == 'D'` (saldo normal **akun COA**)!
  - Dampaknya: pada akun bersaldo normal Debet (mis. Kas/Bank), setiap kali muncul transaksi Kredit, rumus running balance terbalik menjadi `(BB - saldoDebit) + saldoCredit` pada baris tersebut sehingga saldo berjalan meloncat salah.

### 8.3 Neraca Saldo (`trialBalanceReport` + `trial_balance_report.php`)

- **Lokasi:** Artama L5859-5913 / Triata L1858-1913, template `trial_balance_report.php` L112-226.
- **Filter:** `date <= $filterDate` dan **`status = 'posting'`**.
- **2 Query terpisah:**
  - `rows`: `journal_type IS NOT 'Adjustment'`
  - `rowsAdjustment`: `journal_type = 'Adjustment'`
- **Rumus per baris COA Level 5 di view:**
  ```text
  coaBeginningSaldo = beginning_balance_debet - beginning_balance_credit

  Jika normal_balance == 'D':
      neracaSaldoDisesuaikanDebet  = (Debet - Credit) + (AdjDebet - AdjCredit)
      neracaSaldoDisesuaikanCredit = 0
  Jika normal_balance == 'C':
      neracaSaldoDisesuaikanDebet  = 0
      neracaSaldoDisesuaikanCredit = (Credit - Debet) + (AdjCredit - AdjDebet)

  Saldo Akhir = (coaBeginningSaldo + neracaSaldoDisesuaikanDebet) - neracaSaldoDisesuaikanCredit
  ```
  *(Catatan: `Saldo Akhir` selalu bertanda `D - C`, sehingga akun bersaldo normal Kredit tampil bernilai negatif.)*

### 8.4 Neraca Lajur (`workSheetBalanceReport` + `work_sheet_balance_report.php`)

- **Lokasi:** Artama L2148-2208 / Triata L2336-2400, template `work_sheet_balance_report.php` L157-425.
- **Filter:** rentang tanggal `filterDateFrom..filterDateEnd` dan **`status = 'posting'`**.
- **PERBEDAAN KRUSIAL ARTAMA VS TRIATA:**
  - **Artama (L2174-2199)** menjalankan **3 query**:
    1. `rowBeginningBalances`: `DATE(date) <= akhir bulan sebelum filterDateFrom`, `status = 'posting'`, `journal_type IS NOT 'Adjustment'`.
    2. `rows`: `DATE(date) BETWEEN filterDateFrom AND filterDateEnd`, `status = 'posting'`, `journal_type IS NOT 'Adjustment'`.
    3. `rowsAdjustment`: `DATE(date) BETWEEN filterDateFrom AND filterDateEnd`, `status = 'posting'`, `journal_type = 'Adjustment'`.
  - **Triata (L2369-2385)** hanya menjalankan **2 query** (`rows` & `rowsAdjustment`) dan **TIDAK meng-query `rowBeginningBalances`**! Akibatnya di Triata, jika user memfilter bulan Maret 2026, mutasi Jan–Feb tidak masuk ke kolom Saldo Awal Neraca Lajur.
- **3 Bug Tambahan di Neraca Lajur:**
  1. Di Artama, `rowBeginningBalances` mengecualikan `Adjustment` periode sebelumnya, dan memotong per akhir bulan sebelumnya (`mktime(0, 0, 0, $fromMonth, 0, $fromYear)`) sehingga jika `filterDateFrom` di tengah bulan (mis. tgl 15), mutasi tanggal 1–14 hilang.
  2. Di `work_sheet_balance_report.php` L267: kondisi `if ($necaraSaldoDisesuaikanDebet > 0 || $necaraSaldoDisesuaikanCredit > 0)` **menyembunyikan baris akun yang bersaldo akhir negatif** (mis. akun kontra atau akun D yang over-credited), padahal angkanya masih berpotensi memengaruhi penjumlahan total!
  3. Pembagian kolom **Laba Rugi** vs **Neraca** mengandalkan `coa.groups` (`'laba-rugi'` vs `'neraca'`). Pada live DB Triata, COA `7.10.1.01.0099 Beban lain-lain` memiliki `journal_type = 'beban_administrasi_umum'` tetapi `groups = 'neraca'`, sehingga keliru masuk ke kolom **Neraca**.

---

## 9. Bedah Auto-Journal (`ArtamaAccJournalAutoController.php`)

Auto-journal berada di `src/Controller/Acc/ArtamaAccJournalAutoController.php` dan memanfaatkan dua tabel konfigurasi: **`coa_mappings`** (`jenis_jurnal`, `jenis_ppn`, `tax`, `pph`, `tipe_mapping`, `debet_coa`, `kredit_coa`, `coa_id`, `keterangan`) dan **`jenis_biaya`** (`debit_coa`, `credit_coa`, `debit_coa_id`, `credit_coa_id`, `debit_desc`, `credit_desc`).

### 9.1 Auto-Journal Invoice Keluar / AR (`jurnalinvoices` & `saveJurnalInvoices`, L225-513)

- **Sumber nominal bruto:** dari `invoice_lines` jika `came_from == 'acc'`, atau dari `manifests` jika `came_from != 'acc'`, ditambah biaya tambahan (`transport + transport2 + biaya_lain + handling * qty`), lalu dikurangi `discount` -> `$afterDisc`.
- **Rumus Pajak PPN 12% PMK 131/2024 (L443-447):**
  ```php
  $dpp        = $afterDisc * 11 / 12;                     // DPP Nilai Lain (11/12)
  $ppn        = ($tax === 'Y') ? ($dpp * 12 / 100) : 0;   // Tarif efektif 11% dari $afterDisc
  $pph        = ($pph === 'Y') ? ($afterDisc * 2 / 100) : 0; // PPh 23 (2%)
  $grandTotal = $afterDisc + $ppn - $pph;
  ```
- **Resolusi COA:**
  - Akun Piutang: dari `customers.coa_id` / `customers.coa_piutang`.
  - Akun Pendapatan, PPN Keluaran, PPh 23, dan Pembalik: dari `coa_mappings` dengan filter `jenis_jurnal = 'Invoice'`, `jenis_ppn`, dan `tax`.
- **Output:** menyimpan jurnal ke `artama_acc_journals` dengan `status = 'draft'`, `journal_type = 'Invoice'`, lalu menandai `invoices.is_jurnal = 'Y'` dan `invoices.id_jurnal = <id>`.

### 9.2 Auto-Journal Invoice Masuk / AP (`jurnalInvoicesMasuk` & `saveJurnalInvoiceMasuk`, L515-765)

- **Rumus PPN Masukan:** `$pajak_dibayar = ($taxing > 0) ? ($dpp * $taxing / 100) : 0`.
- **BUG DOUBLE-SUBTRACT PPh (L620-621):**
  ```php
  $beban        = $dpp - $pph_nominal;
  $hutang_usaha = $beban + $pajak_dibayar - $pph_nominal; // $pph_nominal dikurangkan DUA KALI!
  ```
  Secara akuntansi standar, seharusnya `$beban = $dpp` (bruto sebelum potong PPh) dan `$hutang_usaha = $dpp + $pajak_dibayar - $pph_nominal`, sehingga jurnal seimbang: `Debet (Beban + PPN Masukan) = Kredit (Hutang Usaha + Hutang PPh)`.
- **Resolusi COA:** dari `jenis_biaya` (`debit_coa_id`, `credit_coa_id`) + `coa_mappings` (`jenis_jurnal = 'Invoice Masuk'`).
- **Output:** insert jurnal `status = 'draft'`, `journal_type = 'Invoice Masuk'`.

### 9.3 Auto-Journal Petty Cash (`pettyCash`, `jurnalPettyCash`, `savePettyCash`, L767-984)

- **Status di `acc`: BELUM SELESAI.**
  - `jurnalPettyCash()` masih hasil copy-paste dari `jurnalInvoicesMasuk()` (bahkan masih meng-query `coa_mappings` dengan `jenis_jurnal = 'Invoice Masuk'`).
  - `savePettyCash()` isinya **kosong total (`{}`)**.

---

## 10. Rekapitulasi 15 Bug & Anomali Legacy `acc` (Wajib Konfirmasi Tim Accounting!)

| # | Modul & Lokasi Kode | Perilaku Asli di `acc` | Bukti Dampak di Live DB (`u1257849_triatama`) | Rekomendasi di KITA |
|---:|---|---|---|---|
| 1 | Filter `status = 'posting'` (Artama L788, L4900, L5806, L8841 vs L2176, L5889) | Neraca Saldo & Neraca Lajur filter `status = 'posting'`; Neraca %, L/R, & Buku Besar **tidak** | Triata punya **96 jurnal `draft`** (`Invoice Masuk`) -> laporan antar menu pasti selisih | **Perbaiki:** semua laporan resmi default hanya `posting` (+ `closing`), sediakan toggle opsional "Sertakan Draft" |
| 2 | Status `closing` (seluruh controller) | Enum ada di DB, tapi tidak pernah ditulis/dicek di kode | 0 jurnal berstatus `closing` di Artama & Triata | **Implementasikan:** period lock & closing tahunan resmi di KITA |
| 3 | `dataLabaRugi` mode `'debet'` (Artama L5833, L5842, L5852; Triata L3307, L3313, L3316, L3319, L3326) | Memakai `'debet'` bukan `'debetMinuscredit'` pada 3 bucket beban di Artama & 5 bucket beban di Triata | Kredit beban diabaikan: **Artama Rp 4.737.592,00** (4 baris), **Triata Rp 1.035.678,00** (9 baris) -> L/R & Neraca tidak balance! | **Perbaiki:** gunakan `debetMinuscredit` (`D - C`) untuk semua akun beban & retur |
| 4 | `potongan_pendapatan` (Artama L5836 / Triata L3310) | Dihitung `creditMinusdebet` lalu dikurangkan di `Pendapatan - (Retur + Potongan)` | Jika potongan dicatat di Debet, nilainya negatif sehingga malah **menambah** Pendapatan Bersih | **Perbaiki:** hitung `debetMinuscredit` (`D - C`) lalu kurangkan dari Pendapatan |
| 5 | Typo `journal_type` di `dataBalanceActivaPasiva` (Artama L8684, L8739 / Triata L3461, L3516) | Mengekstrak `InvestasiJangkaPanjang` & `AsetTidakLancar_tidak_lancar` (salah eja/casing) | Berpotensi menghilangkan **4 akun Artama** & **16 akun Triata** (saat ini saldo 0) | **Perbaiki:** samakan dengan snake_case DB (`investasi_jangka_panjang`, `aset_tidak_lancar`) |
| 6 | Cutoff `dataLabaRugiBerjalan` di `dataBalance` (Artama L8628 / Triata L3390) | Selalu memakai akhir bulan (`Y-m-t`), bukan `$filterDate` | Neraca per tanggal tengah bulan (bukan akhir bulan) **pasti tidak balance** | **Perbaiki:** cutoff L/R Berjalan tepat di `<= $filterDate` |
| 7 | `grandTotalLabaRugiDitahan = 0` & tanpa roll-forward (Artama L8641 / Triata L3422) | Di-hardcode `0`, sementara `dataLabaRugiBerjalan` hanya baca `YEAR(date) = $year` | 1 jurnal Artama tgl `2025-02-14` (P&L `-150.000,00`) menimbulkan selisih permanen di Neraca 2026 | **Perbaiki:** konfirmasi jurnal 2025 dengan accounting & implementasikan roll-forward/closing tahunan |
| 8 | Tidak ada validasi server-side balance (`addMany` / `editMany`) | Validasi balance hanya di client JS | **1 jurnal Artama tidak balance** di live DB (`260126-032`, 1 baris, selisih `-500.000,00`) | **Perbaiki:** validasi atomik server-side `SUM(debit) === SUM(credit)` di dalam `DB::transaction()` |
| 9 | `KrsComponent` Beginning Balance sisi kredit (L410, L480, L543, L674, L744) | Jika `beginning_balance_debet > 0` pada akun kredit, menghitung `D - C` bukan `C - D` | 0 akun terpengaruh saat ini (bom waktu jika nanti ada saldo awal debet di Pasiva/Ekuitas) | **Perbaiki:** akun sisi kredit selalu `C - D` |
| 10 | Buku Besar `general_ledger_report.php` L238 & Saldo Awal | Running balance cek `$dataLedger == 'D'` (baris) bukan `$COANormalBalance == 'D'` (COA); saldo awal tidak tambah mutasi sebelum `filterDateFrom` | Running balance salah di setiap baris lawan arah & saldo awal periode tengah tahun keliru | **Perbaiki:** gunakan `normal_balance` COA + akumulasi mutasi `date < filterDateFrom` |
| 11 | Neraca Lajur (`workSheetBalanceReport` & view L267) | Triata tidak query `rowBeginningBalances`; Artama skip `Adjustment` periode lalu; view L267 menyembunyikan akun bersaldo akhir negatif (`> 0`) | Saldo awal Triata hilang untuk filter bulan > Jan; akun kontra/negatif tersembunyi di tabel | **Perbaiki:** hitung `rowBeginningBalances` termasuk `Adjustment` untuk semua `date < filterDateFrom` dan tampilkan semua saldo `!= 0` |
| 12 | L/R Multi (`income_multi_report.php` L375, L620, L889-890, L956 & `dataLabaRugiMulti` L4892) | Copy-paste `$debetCreditPendapatan` di Beban Non Op, `$grandTotalBebanPokokPendapatanAll` di Laba Bersih Total, kolom hilang di Potongan, `%` total menjumlahkan persentase, gagal lintas tahun | Angka kolom TOTAL Laba Bersih & Beban Non Operasional di L/R Multi **salah total** | **Perbaiki total** di engine L/R Multi KITA (dukung lintas tahun & rumus `%` berbasis total) |
| 13 | Auto-Journal AP & Petty Cash (`ArtamaAccJournalAutoController` L620-621, L767-984) | `jurnalInvoicesMasuk` mengurangi `$pph_nominal` dua kali; `savePettyCash()` kosong | Nominal Hutang Usaha & Beban AP tidak balance jika ada PPh; Petty Cash tidak berfungsi | **Perbaiki** rumus AP & bangun Auto-Journal Petty Cash tuntas di KITA |
| 14 | Anomali data master COA live DB | Artama `3.30.1.01.0001` punya `normal_balance = 'D'`; Triata `7.10.1.01.0099` punya `groups = 'neraca'`; 14 akun customer Klinik/Lab punya `journal_type = 'investasi_jangka_panjang'` | Risiko salah kolom di Neraca Saldo/Lajur & salah klasifikasi Neraca | **Data cleansing** sebelum/saat import master COA ke KITA atas persetujuan accounting |
| 15 | Concurrency & ordering (`getMax()` & `GetSchemaCOAShow`) | Penomoran `YYMMDD-NNN` tanpa `lockForUpdate()`; matching Level 4–5 bergantung pada urutan linear `code ASC` | Risiko nomor jurnal duplikat saat transaksi paralel & akun Level 5 hilang bila kode tidak urut | **Perbaiki:** gunakan `lockForUpdate()` & grouping berbasis `parent_id` map |

---

## 11. Daftar Menu `acc` untuk Migrasi 1-per-1 ke KITA

Mengacu pada `acc/templates/element/sidebar.php`, berikut daftar lengkap **16 menu inti Accounting** (berlaku untuk Artama & Triata — di KITA cukup dibangun **1 engine multi-company** berbasis `company_id`), ditambah **3 menu Master** dan **4 menu Purchasing (opsional)**.

### 11.1 16 Menu Inti Accounting (Urutan Prioritas Migrasi Bertahap)

| Urutan | Tahap | Nama Menu di `acc` | Controller / Action Asal (`acc`) | Catatan Migrasi di KITA |
|---:|---|---|---|---|
| 1 | **Tahap 1: Fondasi Master** | Perkiraan (COA) | `*AccChartOfAccounts::index` (+ `add`, `edit`) | Tree 5-level, isolasi `company_id`, validasi `journal_type` & `groups` |
| 2 | Tahap 1 | Saldo Awal | `*AccChartOfAccounts::beginningBalanceExportImport` | Export/Import Excel + validasi wajib `SUM(D) == SUM(C)` |
| 3 | **Tahap 2: Mapping & Auto** | Mapping Akun & Jurnal | `*AccJournalMappings`, `*AccAccountMappings`, `coa_mappings`, `jenis_biaya` | Fondasi aturan jurnal otomatis per perusahaan |
| 4 | Tahap 2 | Jurnal Otomatis — Invoices (AR) | `ArtamaAccJournalAuto::invoices` | Rumus PMK 131/2024 (`11/12 * 12%`) & PPh 23 (`2%`) |
| 5 | Tahap 2 | Jurnal Otomatis — Invoices Masuk (AP) | `ArtamaAccJournalAuto::invoiceMasuk` | Perbaiki bug double-subtract PPh (L620-621) |
| 6 | Tahap 2 | Jurnal Otomatis — Bank / Petty Cash | `ArtamaAccJournals::import` (link sidebar L530) / `ArtamaAccJournalAuto::pettyCash` | Di `acc`, menu Bank diarahkan ke Import Excel; lengkapi Petty Cash |
| 7 | **Tahap 3: Transaksi Jurnal** | Jurnal — Daftar (Ringkas) + Tambah/Edit Banyak | `*AccJournals::indexShort` (+ `addMany`, `editMany`) | Validasi balance atomik server-side + `lockForUpdate()` penomoran |
| 8 | Tahap 3 | Jurnal — Daftar (Detail) | `*AccJournals::index` | Tampilan line-by-line + filter multi-kriteria |
| 9 | Tahap 3 | Jurnal — Import (Melalui Excel) | `*AccJournals::import` (+ `importExampleXls`) | Validasi kode COA & balance per dokumen sebelum commit |
| 10 | Tahap 3 | Posting Jurnal (Batch) & Tutup Buku (`closing`) | `*AccJournals::postingSave` | Batch posting + tambah mekanisme period lock (`closing`) |
| 11 | **Tahap 4: Laporan Inti** | Laporan — Jurnal Umum | `*AccJournals::generalJournalReport` | Filter periode, tipe, status + export Excel/PDF |
| 12 | Tahap 4 | Laporan — Buku Besar | `*AccJournals::generalLedgerReport` | Perbaiki bug running balance (`normal_balance`) & saldo awal berjalan |
| 13 | Tahap 4 | Laporan — Neraca Saldo | `*AccJournals::trialBalanceReport` | Pisah Mutasi vs Penyesuaian (`Adjustment`), export Excel |
| 14 | Tahap 4 | Laporan — Neraca Lajur | `*AccJournals::workSheetBalanceReport` | Samakan query 3 tahap untuk semua PT + tampilkan saldo negatif |
| 15 | Tahap 4 | Laporan — Laba/Rugi Global (`L/R Global`) | `*AccJournals::incomeGlobalReport` | Bulan berjalan vs YTD, perbaiki `debetMinuscredit` & `potongan_pendapatan` |
| 16 | Tahap 4 | Laporan — Laba/Rugi Multi (`L/R Multi`) & Neraca (`Neraca %`) | `*AccJournals::incomeMultiReport` & `balanceSheetPercentReport` | L/R Multi (dukung lintas tahun, perbaiki bug L889/L956) & Neraca % (Detail/Global, perbaiki typo bucket & cutoff) |

*(Catatan: Laporan `Ekuitas` (`ekuitasReport`) berstatus di-comment out di `sidebar.php` L302-304 & L579-581.)*

### 11.2 Menu Pendukung di `acc`

- **3 Menu Master (sidebar L602-627):** Pelanggan (`Master/Customers`), Vendor (`Master/Vendors`), Penanggung Jawab (`Master/RecipientPayers`) — diperlukan untuk referensi Piutang/Hutang & filter Buku Besar.
- **4 Menu Purchasing — Opsional (sidebar L146-175):** Permintaan Barang (`Requestings`), Purchasing (`Purchases`), Terima Barang (`Receives`), Ambil Barang (`Takes`) — bisa dimigrasi di fase terpisah setelah 16 menu inti Accounting selesai.

---

## 12. Protokol Rekonsiliasi & Verifikasi Migrasi (Zero-Error Accounting)

Setiap kali **1 menu laporan** selesai dimigrasi ke KITA, wajib melewati protokol berikut sebelum lanjut ke menu berikutnya:

1. **Automated Reconciliation Test terhadap Data Riil `u1257849_triatama`:**
   - Jalankan pengujian perbandingan angka **KITA vs `acc`** untuk **Artama** (mis. posisi per `2026-03-31` & `2026-04-17`) dan **Triata** (posisi per `2026-03-31` & `2026-04-30`).
   - Target toleransi: **`0,00`**.
2. **Prinsip *Dual-Mode Parity vs Clean Accounting*:**
   - Jika suatu laporan di KITA sengaja memperbaiki bug legacy dari Bagian 10, maka **selisih antara angka KITA dan angka `acc` HARUS 100% terjelaskan secara matematis** oleh daftar 15 bug pada Bagian 10 (contoh: selisih L/R Artama = tepat `Rp 4.737.592,00` dari 4 baris kredit beban; selisih Triata = tepat nilai 96 jurnal `draft` + `Rp 1.035.678,00` kredit beban).
   - **Tidak boleh ada selisih Rp 1 pun yang tidak diketahui sumbernya.**
3. **Standar Implementasi Wajib di KITA:**
   - **Presisi Angka:** gunakan kolom database `DECIMAL(18,2)` dan kalkulasi PHP `bcmath` (atau integer sen), **jangan gunakan float mentah PHP** untuk penjumlahan/pengecekan balance.
   - **Atomisitas & Balance Guard:** setiap penyimpanan jurnal (manual, import Excel, maupun auto-jurnal) wajib berada di dalam `DB::transaction()` dengan validasi server-side `SUM(debit) === SUM(credit)` (selisih `0,00`).
   - **Penomoran Aman Concurrency:** gunakan `SELECT ... FOR UPDATE` (`lockForUpdate()`) per `company_id` + prefix tanggal + tipe jurnal.
   - **Single Multi-Company Engine:** seluruh tabel & service accounting wajib terisolasi oleh `company_id`, sehingga PT Artama, PT Triata, dan seluruh anak perusahaan Triatama Group memakai **1 codebase bersih** tanpa duplikasi controller ribuan baris.
