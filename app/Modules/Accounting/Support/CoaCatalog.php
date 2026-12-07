<?php

namespace Modules\Accounting\Support;

final class CoaCatalog
{
    /**
     * 42 tipe jurnal COA identik dengan KrsHelper::selectCOAType() di aplikasi legacy acc.
     *
     * @var list<array{
     *     value: string,
     *     label: string,
     *     category: string,
     *     default_normal_balance: string,
     *     default_group: string
     * }>
     */
    public const JOURNAL_TYPES = [
        // Aset Lancar (14)
        ['value' => 'aset', 'label' => 'Aset', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'aset_lancar', 'label' => 'Aset Lancar', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'kas_setara_kas', 'label' => 'Kas dan Setara Kas', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'investasi', 'label' => 'Investasi', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang', 'label' => 'Piutang', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang_pemegang_saham', 'label' => 'Piutang Pemegang Saham', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang_afiliasi', 'label' => 'Piutang Afiliasi', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang_karyawan', 'label' => 'Piutang Karyawan', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang_lain_lain', 'label' => 'Piutang Lain-Lain', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'piutang_pajak', 'label' => 'Piutang Pajak', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'persediaan_barang', 'label' => 'Persediaan Barang', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'uang_muka_pembelian', 'label' => 'Uang Muka Pembelian', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'pajak_dibayar_dimuka', 'label' => 'Pajak Dibayar Dimuka', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'beban_dibayar_dimuka', 'label' => 'Beban Dibayar Dimuka', 'category' => 'Aset Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],

        // Aset Tidak Lancar (5)
        ['value' => 'aset_tidak_lancar', 'label' => 'Aset Tidak Lancar', 'category' => 'Aset Tidak Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'investasi_jangka_panjang', 'label' => 'Investasi Jangka Panjang', 'category' => 'Aset Tidak Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'aset_tetap', 'label' => 'Aset Tetap', 'category' => 'Aset Tidak Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],
        ['value' => 'akumulasi_depresiasi', 'label' => 'Akumulasi Depresiasi', 'category' => 'Aset Tidak Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'aset_lain_lain', 'label' => 'Aset Lain-Lain', 'category' => 'Aset Tidak Lancar', 'default_normal_balance' => 'D', 'default_group' => 'neraca'],

        // Kewajiban Lancar (12)
        ['value' => 'kewajiban', 'label' => 'Kewajiban', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'kewajiban_lancar', 'label' => 'Kewajiban Lancar', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_usaha', 'label' => 'Hutang Usaha', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_afiliasi', 'label' => 'Hutang Afiliasi', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'pendapatan_diterima_dimuka', 'label' => 'Pendapatan Diterima Dimuka', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'biaya_yang_masih_harus_dibayar', 'label' => 'Biaya yang Masih Harus Dibayar', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_pajak', 'label' => 'Hutang Pajak', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_bank', 'label' => 'Hutang Bank', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_leasing', 'label' => 'Hutang Leasing', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_pemegang_saham', 'label' => 'Hutang Pemegang Saham', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_karyawan', 'label' => 'Hutang Karyawan', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'hutang_lain_lain', 'label' => 'Hutang Lain-Lain', 'category' => 'Kewajiban Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],

        // Kewajiban Tidak Lancar (2)
        ['value' => 'kewajiban_tidak_lancar', 'label' => 'Kewajiban Tidak Lancar', 'category' => 'Kewajiban Tidak Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],
        ['value' => 'kewajiban_pajak_tangguhan', 'label' => 'Kewajiban Pajak Tangguhan', 'category' => 'Kewajiban Tidak Lancar', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],

        // Ekuitas (1)
        ['value' => 'ekuitas', 'label' => 'Ekuitas', 'category' => 'Ekuitas', 'default_normal_balance' => 'C', 'default_group' => 'neraca'],

        // Laba / Rugi (8)
        ['value' => 'pendapatan', 'label' => 'Pendapatan', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'C', 'default_group' => 'laba-rugi'],
        ['value' => 'retur_pendapatan', 'label' => 'Retur Pendapatan', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
        ['value' => 'potongan_pendapatan', 'label' => 'Potongan Pendapatan', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
        ['value' => 'beban_pokok_pendapatan', 'label' => 'Beban Pokok Pendapatan', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
        ['value' => 'beban_pendapatan', 'label' => 'Beban Pendapatan', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
        ['value' => 'beban_administrasi_umum', 'label' => 'Beban Administrasi & Umum', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
        ['value' => 'pendapatan_non_operasional', 'label' => 'Pendapatan Non Operasional', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'C', 'default_group' => 'laba-rugi'],
        ['value' => 'beban_non_operasional', 'label' => 'Beban Non Operasional', 'category' => 'Laba / Rugi', 'default_normal_balance' => 'D', 'default_group' => 'laba-rugi'],
    ];

    public const CURRENT_ASSET_TYPES = [
        'aset',
        'aset_lancar',
        'kas_setara_kas',
        'investasi',
        'piutang',
        'piutang_pemegang_saham',
        'piutang_afiliasi',
        'piutang_karyawan',
        'piutang_lain_lain',
        'piutang_pajak',
        'persediaan_barang',
        'uang_muka_pembelian',
        'pajak_dibayar_dimuka',
        'beban_dibayar_dimuka',
    ];

    public const NON_CURRENT_ASSET_TYPES = [
        'aset_tidak_lancar',
        'investasi_jangka_panjang',
        'aset_tetap',
        'akumulasi_depresiasi',
        'aset_lain_lain',
    ];

    public const CURRENT_LIABILITY_TYPES = [
        'kewajiban',
        'kewajiban_lancar',
        'hutang_usaha',
        'hutang_afiliasi',
        'pendapatan_diterima_dimuka',
        'biaya_yang_masih_harus_dibayar',
        'hutang_pajak',
        'hutang_bank',
        'hutang_leasing',
        'hutang_pemegang_saham',
        'hutang_karyawan',
        'hutang_lain_lain',
    ];

    public const NON_CURRENT_LIABILITY_TYPES = [
        'kewajiban_tidak_lancar',
        'kewajiban_pajak_tangguhan',
    ];

    public const EQUITY_TYPES = [
        'ekuitas',
    ];

    public const INCOME_STATEMENT_TYPES = [
        'pendapatan',
        'retur_pendapatan',
        'potongan_pendapatan',
        'beban_pokok_pendapatan',
        'beban_pendapatan',
        'beban_administrasi_umum',
        'pendapatan_non_operasional',
        'beban_non_operasional',
    ];

    public const ASSET_TYPES = [
        'aset',
        'aset_lancar',
        'kas_setara_kas',
        'investasi',
        'investasi_jangka_panjang',
        'piutang',
        'piutang_pemegang_saham',
        'piutang_afiliasi',
        'piutang_karyawan',
        'piutang_lain_lain',
        'piutang_pajak',
        'persediaan_barang',
        'uang_muka_pembelian',
        'pajak_dibayar_dimuka',
        'beban_dibayar_dimuka',
        'aset_tidak_lancar',
        'aset_tetap',
        'akumulasi_depresiasi',
        'aset_lain_lain',
    ];

    public const LIABILITY_EQUITY_TYPES = [
        'kewajiban',
        'kewajiban_lancar',
        'hutang_usaha',
        'hutang_afiliasi',
        'pendapatan_diterima_dimuka',
        'biaya_yang_masih_harus_dibayar',
        'hutang_pajak',
        'hutang_bank',
        'hutang_leasing',
        'hutang_pemegang_saham',
        'hutang_karyawan',
        'hutang_lain_lain',
        'kewajiban_tidak_lancar',
        'kewajiban_pajak_tangguhan',
        'ekuitas',
    ];

    public const NORMAL_BALANCES = [
        'D' => 'Debit',
        'C' => 'Kredit',
    ];

    public const POST_GROUPS = [
        'neraca' => 'Neraca',
        'laba-rugi' => 'Laba/Rugi',
    ];

    public const LEVEL_LABELS = [
        1 => 'Header Utama',
        2 => 'Sub Header',
        3 => 'Kategori',
        4 => 'Kelompok',
        5 => 'Akun Transaksi',
    ];

    /**
     * @return list<array{value: string, label: string, category: string, default_normal_balance: string, default_group: string}>
     */
    public static function allJournalTypes(): array
    {
        return self::JOURNAL_TYPES;
    }

    /**
     * @return list<string>
     */
    public static function journalTypeValues(): array
    {
        return array_column(self::JOURNAL_TYPES, 'value');
    }

    public static function journalTypeLabel(?string $type): string
    {
        if (! $type) {
            return '-';
        }

        foreach (self::JOURNAL_TYPES as $item) {
            if ($item['value'] === $type) {
                return $item['label'];
            }
        }

        return $type;
    }

    public static function isAssetType(string $type): bool
    {
        return in_array($type, self::ASSET_TYPES, true);
    }

    public static function isLiabilityOrEquityType(string $type): bool
    {
        return in_array($type, self::LIABILITY_EQUITY_TYPES, true);
    }

    public static function isIncomeStatementType(string $type): bool
    {
        return in_array($type, self::INCOME_STATEMENT_TYPES, true);
    }

    public static function balanceSheetSection(string $type): ?string
    {
        if (in_array($type, self::CURRENT_ASSET_TYPES, true)) {
            return 'aset_lancar';
        }
        if (in_array($type, self::NON_CURRENT_ASSET_TYPES, true)) {
            return 'aset_tidak_lancar';
        }
        if (in_array($type, self::CURRENT_LIABILITY_TYPES, true)) {
            return 'kewajiban_lancar';
        }
        if (in_array($type, self::NON_CURRENT_LIABILITY_TYPES, true)) {
            return 'kewajiban_tidak_lancar';
        }
        if (in_array($type, self::EQUITY_TYPES, true)) {
            return 'ekuitas';
        }

        return null;
    }

    public static function detectContraAccount(string $journalType, string $normalBalance): bool
    {
        $nb = strtoupper(trim($normalBalance));

        if (self::isAssetType($journalType) && $nb === 'C') {
            return true;
        }

        if (self::isLiabilityOrEquityType($journalType) && $nb === 'D') {
            return true;
        }

        if (in_array($journalType, ['retur_pendapatan', 'potongan_pendapatan'], true)) {
            return true;
        }

        if (in_array($journalType, ['pendapatan', 'pendapatan_non_operasional'], true) && $nb === 'D') {
            return true;
        }

        return false;
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function normalBalanceOptions(): array
    {
        return [
            ['value' => 'D', 'label' => 'Debit'],
            ['value' => 'C', 'label' => 'Kredit'],
        ];
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function postGroupOptions(): array
    {
        return [
            ['value' => 'neraca', 'label' => 'Neraca'],
            ['value' => 'laba-rugi', 'label' => 'Laba/Rugi'],
        ];
    }

    public static function levelLabel(int $level): string
    {
        return self::LEVEL_LABELS[$level] ?? "Level {$level}";
    }
}
