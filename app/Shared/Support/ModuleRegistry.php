<?php

namespace Shared\Support;

class ModuleRegistry
{
    /**
     * @return list<array{key: string, name: string, prefix: string, status: string, description: string}>
     */
    public static function all(): array
    {
        return [
            ['key' => 'core', 'name' => 'Core & Keamanan', 'prefix' => '/core', 'status' => 'active', 'description' => 'Pengguna, Role & Permission, Menu Dinamis, Keamanan 2FA, Audit Log'],
            ['key' => 'master', 'name' => 'Master Data', 'prefix' => '/master', 'status' => 'active', 'description' => 'Perusahaan (PT), Cabang, Divisi/Departemen, Rekening Bank & Kas'],
            ['key' => 'accounting', 'name' => 'Accounting', 'prefix' => '/accounting', 'status' => 'planned', 'description' => 'Invoices, Purchasing, Journals, Petty Cash, Assets'],
            ['key' => 'hrga', 'name' => 'HRGA & KPI', 'prefix' => '/hrga', 'status' => 'planned', 'description' => 'Employees, Attendance, Leaves, Overtimes, KPI & OKR'],
            ['key' => 'hse', 'name' => 'HSE', 'prefix' => '/hse', 'status' => 'planned', 'description' => 'COR, COT, Licensing, Incidents, Vehicle Inspections'],
            ['key' => 'transport', 'name' => 'Transport', 'prefix' => '/transport', 'status' => 'planned', 'description' => 'Truck Schedules, Operationals, Service Histories'],
            ['key' => 'warehouse', 'name' => 'Warehouse', 'prefix' => '/warehouse', 'status' => 'planned', 'description' => 'Manifests, Scales, Logbook Report, Limbah Masuk'],
            ['key' => 'marketing', 'name' => 'Marketing', 'prefix' => '/marketing', 'status' => 'planned', 'description' => 'Orders, Offers, Visits, Fee Customer, Sales Pipeline'],
            ['key' => 'production', 'name' => 'Production', 'prefix' => '/production', 'status' => 'planned', 'description' => 'Pro Labels, Pro Manifests, Pro Operationals'],
            ['key' => 'it', 'name' => 'IT & Integrasi', 'prefix' => '/it', 'status' => 'planned', 'description' => 'IT Helpdesk, Request Software, Telegram Integration'],
        ];
    }
}
