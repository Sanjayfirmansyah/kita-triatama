<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Master\Models\Branch;
use Modules\Master\Models\Company;
use Modules\Master\Models\Department;

class MasterSeeder extends Seeder
{
    public function run(): void
    {
        $companiesData = [
            [
                'code' => 'ARTAMA',
                'name' => 'Artama Sentosa',
                'legal_name' => 'PT. Artama Sentosa Indonesia',
                'npwp' => '66.463.494.6-611.000',
                'legacy_prefix' => 'artama',
                'is_active' => true,
            ],
            [
                'code' => 'TRIATA',
                'name' => 'Triata Mulia',
                'legal_name' => 'PT. Triata Mulia Indonesia',
                'npwp' => '03.008.997.3-617.000',
                'legacy_prefix' => 'triata',
                'is_active' => true,
            ],
            [
                'code' => 'ANORAGA',
                'name' => 'Mitra Anugrah Anoraga',
                'legal_name' => 'PT. Mitra Anugrah Anoraga',
                'npwp' => null,
                'legacy_prefix' => null,
                'is_active' => true,
            ],
            [
                'code' => 'GUSSUPA',
                'name' => 'Gussupa Nusantara Jatim',
                'legal_name' => 'PT. Gussupa Nusantara Jatim',
                'npwp' => '73.382.300.9-618.000',
                'legacy_prefix' => null,
                'is_active' => true,
            ],
        ];

        $companies = [];
        foreach ($companiesData as $data) {
            $company = Company::query()->updateOrCreate(
                ['code' => $data['code']],
                $data
            );
            $companies[$data['code']] = $company;
        }

        $branchesData = [
            ['company' => 'ARTAMA', 'legacy_id' => 2, 'code' => 'ARSBY', 'name' => 'Artama - Surabaya', 'tax_mode' => 'tax'],
            ['company' => 'ARTAMA', 'legacy_id' => 6, 'code' => 'ARBGR', 'name' => 'Artama - Bogor', 'tax_mode' => 'tax'],
            ['company' => 'ARTAMA', 'legacy_id' => 7, 'code' => 'ARKALSEL', 'name' => 'Artama - Kalsel', 'tax_mode' => 'tax'],
            ['company' => 'ARTAMA', 'legacy_id' => 17, 'code' => 'ARMTR', 'name' => 'Artama - Mataram', 'tax_mode' => 'tax'],
            ['company' => 'ARTAMA', 'legacy_id' => 21, 'code' => 'ARKALTIM', 'name' => 'Artama - Kaltim', 'tax_mode' => 'tax'],
            ['company' => 'ARTAMA', 'legacy_id' => 18, 'code' => 'ARBKL', 'name' => 'Artama - Bengkulu', 'tax_mode' => 'tax'],
            ['company' => 'TRIATA', 'legacy_id' => 1, 'code' => 'TRSBY', 'name' => 'Triata - Surabaya', 'tax_mode' => 'tax'],
            ['company' => 'TRIATA', 'legacy_id' => 4, 'code' => 'TRBL', 'name' => 'Triata - Bali', 'tax_mode' => 'tax'],
            ['company' => 'TRIATA', 'legacy_id' => 5, 'code' => 'TRBGR', 'name' => 'Triata - Bogor', 'tax_mode' => 'tax'],
            ['company' => 'ANORAGA', 'legacy_id' => 3, 'code' => 'AN', 'name' => 'Anoraga', 'tax_mode' => 'tax'],
            ['company' => 'GUSSUPA', 'legacy_id' => 19, 'code' => 'GPSBY', 'name' => 'Gussupa - Surabaya', 'tax_mode' => 'tax'],
        ];

        foreach ($branchesData as $branch) {
            Branch::query()->updateOrCreate(
                ['code' => $branch['code']],
                [
                    'company_id' => $companies[$branch['company']]->id,
                    'legacy_id' => $branch['legacy_id'],
                    'name' => $branch['name'],
                    'tax_mode' => $branch['tax_mode'],
                    'is_active' => true,
                ]
            );
        }

        $departmentsData = [
            ['code' => 'ACC', 'name' => 'Accounting & Tax', 'description' => 'Pembukuan, jurnal, rekonsiliasi, dan perpajakan'],
            ['code' => 'FIN', 'name' => 'Finance & Treasury', 'description' => 'Pembayaran, kas bank, BOP, dan petty cash'],
            ['code' => 'HRGA', 'name' => 'HRGA & Umum', 'description' => 'SDM, absensi, perizinan umum, dan aset kantor'],
            ['code' => 'HSE', 'name' => 'Health Safety Environment', 'description' => 'K3, inspeksi armada, dan kepatuhan lingkungan'],
            ['code' => 'TRS', 'name' => 'Transport & Operasional', 'description' => 'Penjadwalan armada, operasional truk, dan perawatan'],
            ['code' => 'WHS', 'name' => 'Warehouse & Logistik', 'description' => 'Gudang, manifest, timbangan, dan limbah masuk'],
            ['code' => 'MKT', 'name' => 'Marketing & Sales', 'description' => 'Penawaran, order pelanggan, dan pipeline penjualan'],
            ['code' => 'PRD', 'name' => 'Produksi & Pengolahan', 'description' => 'Label, manifest produksi, dan operasional pengolahan'],
            ['code' => 'IT', 'name' => 'IT & Sistem', 'description' => 'Infrastruktur, ERP KITA, integrasi, dan helpdesk'],
        ];

        foreach ($departmentsData as $dept) {
            Department::query()->updateOrCreate(
                ['code' => $dept['code']],
                [
                    'company_id' => null,
                    'name' => $dept['name'],
                    'description' => $dept['description'],
                    'is_active' => true,
                ]
            );
        }
    }
}
