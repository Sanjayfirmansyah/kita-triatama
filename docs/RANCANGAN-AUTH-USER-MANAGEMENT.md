# Rancangan Auth, Login & User Management (`w131` / `app` -> `kita`)

Dokumen ini merancang strategi autentikasi, transisi login dari sistem lama (`w131` dan `app`) ke sistem baru (`kita`), serta arsitektur **User Management + RBAC (Spatie Permission) + Scope Multi-PT/Multi-Cabang**.

---

## 1. Kondisi Saat Ini di `w131` dan `app`

Hasil pemeriksaan source code `w131` dan `app`:
- **Database & Auth Identik**: keduanya aplikasi CakePHP 4.2 yang mengarah ke database sama (`u1257849_triatama`), tabel `users`.
- **Kredensial Login Lama** (`Application.php`):
  - Username field: **`code`** (kode user internal, bukan email).
  - Password field: **`password_new`** di-hash dengan CakePHP `DefaultPasswordHasher` (`password_hash(..., PASSWORD_DEFAULT)` -> format `$2y$` bcrypt).
  - **Kabar baik**: hash `$2y$` dari CakePHP **100% kompatibel langsung dengan `Hash::check()` di Laravel 12** — user lama **tidak perlu reset password massal** saat pindah ke `kita`.
- **Kelemahan Hak Akses Lama (`UsersTable.php`)**:
  - Tidak ada tabel role/permission. Akses diatur lewat flag flat di kolom `users`: `rule`, `rules`, `rule_acc`, `jurnal_type_acc`, `approved`, `approved_ceo`, `payment`, `pettycash_full_access`, `hris_approved`, `hris_knowing`, `hris_full_access`, `purchasing_po`, `purchasing_receive`, `is_create`, `is_update`, `is_delete`, `level`, `staff`, `devision`, `branch_id`.
  - Sulit diaudit, rawan kebocoran akses antar-cabang/antar-PT, dan tidak ada 2FA.

---

## 2. Strategi Login & Transisi dari `w131` / `app` ke `kita`

### A. Dual-Identifier Login (`code` ATAU `email`)
Di `kita`, halaman login Fortify menerima input `login` (bisa diisi **kode user lama `code`** seperti di `w131`/`app`, atau **email perusahaan**):
1. Cari user di `triatama_kita.users` berdasarkan `LOWER(code) = ?` atau `LOWER(email) = ?`.
2. Cek `is_active === true` (user nonaktif langsung ditolak dengan pesan jelas).
3. Verifikasi `Hash::check($password, $user->password)` — hash `password_new` hasil migrasi dari `w131`/`app` langsung valid.
4. Catat `last_login_at`, `login_count`, dan log aktivitas login di Spatie Activitylog.

### B. Strategi Co-Existence (Masa Transisi Paralel)
Selama sebagian modul masih dipakai di `w131`/`app` dan modul revamp (mis. Accounting & Auto-Journal) sudah live di `kita`:

| Fase | Sumber User (Master) | Mekanisme Login | Catatan |
|---|---|---|---|
| **Fase 1 — Pilot (Accounting & Core live di `kita`)** | `kita` sync dari `mysql_legacy` via command `legacy:sync-users` (terjadwal / manual) + **Lazy Password Sync** saat login pertama jika hash di legacy lebih baru. | User login di `kita` pakai `code` & password yang sama dengan `w131`/`app`. | `w131`/`app` tetap jalan normal; `kita` hanya **read-only** ke `mysql_legacy`. |
| **Fase 2 — Hybrid Transition** | **`kita` jadi Master User & RBAC**. Penambahan/penonaktifan user dilakukan di `kita`. | Login utama di `kita`. Jika masih butuh buka modul legacy di `w131`, sediakan tautan/SSO token sementara (signed JWT/Sanctum one-time token) atau sesi terpisah sampai modul tersebut dimigrasi. | Menghindari double-input user di dua sistem. |
| **Fase 3 — Cutover Penuh** | 100% di `kita` (`triatama_kita`). | `w131`/`app` dijadikan mode read-only arsip lalu dipensiunkan. | Seluruh modul pakai 1 pintu login + 2FA + RBAC terpusat. |

### C. Lapisan Keamanan Login (`kita`)
- **Laravel Fortify**: registrasi publik **dimatikan** (akun hanya dibuat oleh Admin di User Management), rate limit `5 percobaan / menit` per `login + IP`.
- **2FA (TOTP Authenticator + Recovery Codes)**:
  - Opsional untuk staff umum.
  - **Wajib (enforced via middleware)** untuk role sensitif: `super-admin`, `director`, `acc-manager`, `finance-cashier`.
- **Cloudflare**: `TrustProxies` aktif + opsi **Cloudflare Turnstile** di halaman login saat production.
- **Laravel Sanctum**: disiapkan untuk API (`/api/v1/*`) dan rencana Mobile App (driver/marketing/approval) tanpa mengubah logika autentikasi.

---

## 3. Rancangan Skema Database User Management (`Core`)

### A. Ekstensi Tabel `users` (`triatama_kita`)

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `bigIncrements` | Primary key baru di `kita`. |
| `legacy_id` | `unsignedBigInteger` (nullable, unique) | ID asli dari `u1257849_triatama.users` untuk sinkronisasi & jejak audit. |
| `code` | `string(50)` (unique) | Kode login dari `w131`/`app` (dipakai login utama). |
| `name` | `string(120)` | Nama lengkap. |
| `email` | `string(150)` (nullable, unique) | Email perusahaan (nullable karena sebagian user legacy belum punya email valid). |
| `phone` | `string(30)` (nullable) | Migrasi dari `telp`. |
| `password` | `string(255)` | Diisi langsung dari `password_new` legacy (bcrypt `$2y$`). |
| `default_company_id` | `unsignedBigInteger` (nullable) | PT default saat login (referensi logis ke `master_companies`). |
| `default_branch_id` | `unsignedBigInteger` (nullable) | Cabang default saat login (referensi logis ke `master_branches`). |
| `division` | `string(100)` (nullable) | Migrasi dari `devision`. |
| `position` | `string(100)` (nullable) | Migrasi dari `position`. |
| `hrga_employee_id` | `unsignedBigInteger` (nullable) | Referensi logis ke data karyawan HRGA. |
| `driver_id` | `unsignedBigInteger` (nullable) | Referensi logis ke data driver Transport. |
| `is_active` | `boolean` (default `true`) | Migrasi dari `is_active = 'Y'`. |
| `must_change_password` | `boolean` (default `false`) | Paksa ganti password saat login (untuk user yang di-reset admin atau password legacy terlalu lemah). |
| `last_login_at` | `timestamp` (nullable) | Waktu login terakhir. |
| `login_count` | `unsignedInteger` (default `0`) | Pengganti `visited`. |
| `two_factor_*` | Kolom bawaan Fortify | Secret, recovery codes, `two_factor_confirmed_at`. |

### B. Multi-PT & Multi-Cabang Access Scope (`core_user_scopes`)

Karena `kita` menggunakan konsep **satu pintu Multi-PT**, user tidak cukup hanya punya 1 `branch_id`:
- Tabel `core_user_scopes`: `id`, `user_id`, `company_id`, `branch_id` (nullable = semua cabang di PT tersebut), `is_default` (bool), `timestamps`.
- **Context Switcher di Header**: user yang punya akses > 1 PT/cabang bisa berpindah PT aktif (`ARTAMA` / `TRIATA` / `Konsolidasi` untuk Direksi) tanpa logout; PT aktif disimpan di session & divalidasi oleh middleware `EnsureCompanyScope` pada setiap request.

---

## 4. Desain RBAC (Spatie Permission) & Mapping Flag Lama

### A. Standar Penamaan Permission
Format seragam: `<module>.<resource>.<action>`

| Modul | Contoh Permission |
|---|---|
| `core` | `core.users.view`, `core.users.create`, `core.users.update`, `core.users.deactivate`, `core.users.reset_password`, `core.roles.manage`, `core.audit.view` |
| `master` | `master.companies.manage`, `master.branches.manage`, `master.customers.manage`, `master.vendors.manage` |
| `acc` | `acc.coa.view`, `acc.coa.manage`, `acc.posting_rules.manage`, `acc.journals.view`, `acc.journals.create`, `acc.journals.post`, `acc.journals.reverse`, `acc.periods.close`, `acc.periods.reopen`, `acc.reports.view`, `acc.reports.consolidated` |
| `finance` | `finance.inv_in.create`, `finance.inv_in.approve`, `finance.inv_out.create`, `finance.inv_out.issue`, `finance.bop.create`, `finance.bop.approve`, `finance.bop.disburse`, `finance.bop.settle`, `finance.payment.create`, `finance.payment.approve`, `finance.petty_cash.create`, `finance.petty_cash.approve`, `finance.petty_cash.replenish` |

### B. Role Dasar & Pemisahan Tugas (*Segregation of Duties*)

| Role | Cakupan Utama | Aturan Kontrol |
|---|---|---|
| `super-admin` | Akses penuh sistem, konfigurasi role, backup, audit. | Wajib 2FA. |
| `director` | Approval level atas (`approved_ceo`), laporan konsolidasi semua PT. | Wajib 2FA; read-only untuk input jurnal harian. |
| `acc-manager` | Kelola COA, Posting Rules, post & reverse jurnal, tutup periode buku. | Wajib 2FA; boleh post/reverse jurnal buatan staff. |
| `acc-staff` | Input jurnal manual (draft), verifikasi invoice masuk/keluar, lihat GL. | Tidak boleh `acc.periods.close` dan tidak boleh `reverse` tanpa approval manager. |
| `finance-cashier` | Proses Payment (AR/AP), pencairan BOP, pengelolaan Petty Cash. | Wajib 2FA; pembuat transaksi tidak boleh approve dokumennya sendiri (`maker != approver`). |
| `branch-admin` | Operasional cabang (pengajuan BOP, petty cash, invoice draft). | Terbatas hanya pada PT & cabang di `core_user_scopes`. |
| `staff` | Akses dasar sesuai divisi (`HRGA`, `HSE`, `Transport`, `Warehouse`, `Marketing`, `Production`). | Permission tambahan diberikan lewat role divisi. |

### C. Mapping Otomatis Flag Lama `w131` -> Role & Permission Baru

Command `php artisan legacy:sync-users` memetakan flag lama sebagai **baseline awal** (lalu bisa di-fine-tune oleh Admin di UI):
- `level` / `rule = admin` -> `super-admin` (hanya untuk daftar whitelist IT/Admin).
- `approved_ceo = 'Y'` -> `director`.
- `rule_acc` aktif + `approved = 'Y'` -> `acc-manager`; jika `rule_acc` aktif tanpa approval -> `acc-staff`.
- `payment = 'Y'` atau `pettycash_full_access = 'Y'` -> `finance-cashier`.
- `hris_approved` / `hris_knowing` / `hris_full_access` -> permission `hrga.*` terkait.
- `purchasing_po` / `purchasing_receive` -> permission `purchasing.*` terkait.
- Flag lama **tidak dipakai lagi** di kode bisnis `kita`; seluruh pengecekan akses wajib lewat Spatie (`$user->can(...)`, middleware `permission:...`, Laravel Policy).

---

## 5. Fitur UI User Management (`Core`)

1. **Daftar Pengguna (`/core/users`)**: TanStack Table dengan filter PT, Cabang, Role, Status Aktif/Nonaktif, dan pencarian cepat `code`/`name`/`email`.
2. **Form Tambah / Edit User**:
   - Data profil (`code`, `name`, `email`, `phone`, `division`, `position`).
   - Penugasan **Role** (multi-role Spatie) + override permission khusus jika dibutuhkan.
   - Penugasan **Scope PT & Cabang** (`core_user_scopes`) + set default.
   - Aksi cepat admin: **Nonaktifkan User** (cabut semua session & Sanctum token), **Reset Password** (set `must_change_password = true`), **Reset 2FA** (jika HP user hilang — dicatat wajib di Activitylog).
3. **Manajemen Role & Permission Matrix (`/core/roles`)**: CRUD role + checkbox matrix permission per modul (`Core`, `Master`, `Accounting`, `Finance`, dst.) tanpa sentuh database manual.
4. **Log Aktivitas Keamanan (`/core/audit-logs`)**: menampilkan histori Spatie Activitylog (login berhasil/gagal, perubahan role/permission, reset password/2FA, posting/reversal jurnal).

---

## 6. Urutan Implementasi (Roadmap)

1. **Sprint 1 — Dual Login & Schema User**:
   - Tambah migrasi kolom ekstensi `users` (`legacy_id`, `code`, `default_company_id`, `default_branch_id`, `is_active`, dll.) + tabel `core_user_scopes`.
   - Update `FortifyServiceProvider` + halaman [login.tsx](file:///d:/APPEditing/Project/TRIATAMA%20GROUP/app-triatama/kita/resources/js/pages/auth/login.tsx) agar menerima `code` atau `email`, cek `is_active`, dan update `last_login_at`.
   - Buat command `php artisan legacy:sync-users` (dry-run + execute) dengan mapping awal flag lama -> Spatie Role.
2. **Sprint 2 — UI User Management & RBAC Matrix**:
   - Lengkapi CRUD `/core/users`, `/core/roles`, dan `/core/audit-logs` memakai komponen Nexora + TanStack Table + Zod.
   - Tambah **PT & Branch Switcher** di header layout + middleware `EnsureCompanyScope`.
3. **Sprint 3 — Hardening Security**:
   - Aktifkan middleware wajib 2FA untuk role sensitif (`super-admin`, `director`, `acc-manager`, `finance-cashier`).
   - Tambah feature test lengkap: login via `code` & `email`, kompatibilitas hash CakePHP `$2y$`, blokir user nonaktif, isolasi scope antar-PT, dan `maker != approver`.
