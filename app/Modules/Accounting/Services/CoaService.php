<?php

namespace Modules\Accounting\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Master\Models\Company;

class CoaService
{
    public const SESSION_COMPANY_KEY = 'accounting.active_company_id';

    /**
     * @return array{
     *     companies: list<array{id: int, code: string, name: string, legal_name: string, legacy_prefix: ?string}>,
     *     activeCompany: ?Company,
     *     activeCompanyId: ?int
     * }
     */
    public function resolveActiveCompany(Request $request): array
    {
        $companyModels = Company::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'code', 'name', 'legal_name', 'legacy_prefix']);

        if ($companyModels->isEmpty()) {
            return [
                'companies' => [],
                'activeCompany' => null,
                'activeCompanyId' => null,
            ];
        }

        $requestedId = $request->query('company_id') ?? $request->input('company_id');
        $sessionId = $request->hasSession() ? $request->session()->get(self::SESSION_COMPANY_KEY) : null;
        $userDefaultId = $request->user()?->default_company_id;

        $activeCompany = null;

        foreach ([$requestedId, $sessionId, $userDefaultId] as $candidateId) {
            if ($candidateId !== null && $candidateId !== '') {
                $found = $companyModels->firstWhere('id', (int) $candidateId);
                if ($found) {
                    $activeCompany = $found;
                    break;
                }
            }
        }

        if (! $activeCompany) {
            $activeCompany = $companyModels->firstWhere('code', 'ARTAMA') ?? $companyModels->first();
        }

        if ($activeCompany && $request->hasSession()) {
            $request->session()->put(self::SESSION_COMPANY_KEY, $activeCompany->id);
        }

        $companies = $companyModels
            ->map(fn (Company $c) => [
                'id' => (int) $c->id,
                'code' => $c->code,
                'name' => $c->name,
                'legal_name' => $c->legal_name,
                'legacy_prefix' => $c->legacy_prefix,
            ])
            ->values()
            ->all();

        return [
            'companies' => $companies,
            'activeCompany' => $activeCompany,
            'activeCompanyId' => $activeCompany?->id,
        ];
    }

    public function padLengthForLevel(int $level): int
    {
        return match ($level) {
            2, 4 => 2,
            5 => 4,
            default => 1,
        };
    }

    /**
     * Generate segmen dan kode lengkap berikutnya untuk level target berdasarkan pola legacy acc:
     * L1: X.00.0.00.0000
     * L2: X.XX.0.00.0000
     * L3: X.XX.X.00.0000
     * L4: X.XX.X.XX.0000
     * L5: X.XX.X.XX.XXXX
     *
     * @return array{level: int, pad: int, segment: string, full_code: string}
     */
    public function generateNextCode(int $companyId, ?ChartOfAccount $parent): array
    {
        $level = $parent ? ($parent->level + 1) : 1;

        if ($level < 1 || $level > 5) {
            throw new InvalidArgumentException('Level perkiraan tidak boleh melebihi Level 5.');
        }

        $pad = $this->padLengthForLevel($level);
        $segmentIndex = $level - 1;

        $siblingCodes = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->when(
                $parent,
                fn ($q) => $q->where('parent_id', $parent->id),
                fn ($q) => $q->whereNull('parent_id')->where('level', 1)
            )
            ->pluck('code');

        $maxNumber = 0;

        foreach ($siblingCodes as $code) {
            $parts = explode('.', (string) $code);
            $raw = $parts[$segmentIndex] ?? '';
            if (is_numeric($raw)) {
                $num = (int) $raw;
                if ($num > $maxNumber) {
                    $maxNumber = $num;
                }
            }
        }

        $nextNumber = $maxNumber + 1;
        $segment = str_pad((string) $nextNumber, $pad, '0', STR_PAD_LEFT);
        $fullCode = $this->composeCode($level, $parent, $segment);

        return [
            'level' => $level,
            'pad' => $pad,
            'segment' => $segment,
            'full_code' => $fullCode,
        ];
    }

    /**
     * Menyusun kode penuh dari input segmen atau kode penuh manual.
     */
    public function composeCode(int $level, ?ChartOfAccount $parent, string $input): string
    {
        $trimmed = trim($input);

        // Jika user memasukkan kode lengkap 5 segmen (mis. 1.10.1.01.0009), pakai langsung.
        if (substr_count($trimmed, '.') === 4) {
            return $trimmed;
        }

        $pad = $this->padLengthForLevel($level);
        $cleanSegment = preg_replace('/[^A-Za-z0-9]/', '', $trimmed) ?? '';
        $paddedSegment = str_pad($cleanSegment === '' ? '1' : $cleanSegment, $pad, '0', STR_PAD_LEFT);

        if ($level === 1 || ! $parent) {
            return "{$paddedSegment}.00.0.00.0000";
        }

        $parentParts = array_pad(explode('.', (string) $parent->code), 5, '0');

        return match ($level) {
            2 => "{$parentParts[0]}.{$paddedSegment}.0.00.0000",
            3 => "{$parentParts[0]}.{$parentParts[1]}.{$paddedSegment}.00.0000",
            4 => "{$parentParts[0]}.{$parentParts[1]}.{$parentParts[2]}.{$paddedSegment}.0000",
            5 => "{$parentParts[0]}.{$parentParts[1]}.{$parentParts[2]}.{$parentParts[3]}.{$paddedSegment}",
            default => '0.00.0.00.0000',
        };
    }

    /**
     * Menghitung parent_account, header_account, sub_header_account, dan is_postable.
     *
     * @return array{parent_account: ?string, header_account: string, sub_header_account: string, is_postable: bool}
     */
    public function deriveHierarchyMetadata(?ChartOfAccount $parent, int $level, string $fullCode): array
    {
        $parts = array_pad(explode('.', $fullCode), 5, '0');
        $headerAccount = $parent && $parent->header_account !== null && $parent->header_account !== ''
            ? (string) $parent->header_account
            : (string) $parts[0];

        if ($level === 1) {
            $subHeaderAccount = '';
        } elseif ($level === 2) {
            $subHeaderAccount = '';
        } elseif ($parent && $parent->sub_header_account !== null && $parent->sub_header_account !== '') {
            $subHeaderAccount = (string) $parent->sub_header_account;
        } else {
            $subHeaderAccount = "{$headerAccount}.".ltrim($parts[2], '0');
            if (str_ends_with($subHeaderAccount, '.')) {
                $subHeaderAccount .= '0';
            }
        }

        return [
            'parent_account' => $parent?->code,
            'header_account' => $headerAccount,
            'sub_header_account' => $subHeaderAccount,
            'is_postable' => $level === 5,
        ];
    }

    /**
     * Cek apakah targetParentId merupakan dirinya sendiri atau salah satu turunannya.
     */
    public function isDescendantOrSelf(ChartOfAccount $coa, int $targetParentId): bool
    {
        if ($coa->id === $targetParentId) {
            return true;
        }

        $cursor = ChartOfAccount::query()
            ->where('company_id', $coa->company_id)
            ->find($targetParentId);

        $guard = 0;
        while ($cursor && $guard < 10) {
            if ($cursor->parent_id === $coa->id) {
                return true;
            }
            if (! $cursor->parent_id) {
                break;
            }
            $cursor = ChartOfAccount::query()
                ->where('company_id', $coa->company_id)
                ->find($cursor->parent_id);
            $guard++;
        }

        return false;
    }

    /**
     * Membangun ulang lft dan rght secara deterministik dalam satu transaksi.
     */
    public function rebuildNestedSet(int $companyId): void
    {
        $rows = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->orderBy('sort_order')
            ->orderBy('code')
            ->orderBy('id')
            ->get(['id', 'parent_id', 'lft', 'rght']);

        if ($rows->isEmpty()) {
            return;
        }

        $childrenByParent = [];
        $validIds = [];

        foreach ($rows as $row) {
            $validIds[(int) $row->id] = true;
        }

        foreach ($rows as $row) {
            $parentKey = ($row->parent_id && isset($validIds[(int) $row->parent_id])) ? (int) $row->parent_id : 0;
            $childrenByParent[$parentKey][] = $row;
        }

        $counter = 1;
        $updates = [];

        $walk = function (int $parentKey) use (&$walk, &$counter, &$updates, $childrenByParent): void {
            foreach ($childrenByParent[$parentKey] ?? [] as $node) {
                $lft = $counter++;
                $walk((int) $node->id);
                $rght = $counter++;

                if ((int) $node->lft !== $lft || (int) $node->rght !== $rght) {
                    $updates[(int) $node->id] = ['lft' => $lft, 'rght' => $rght];
                }
            }
        };

        $walk(0);

        if (empty($updates)) {
            return;
        }

        DB::transaction(function () use ($updates): void {
            foreach (array_chunk($updates, 300, true) as $chunk) {
                $ids = array_keys($chunk);
                $lftCases = [];
                $rghtCases = [];
                $bindingsLft = [];
                $bindingsRght = [];

                foreach ($chunk as $id => $pair) {
                    $lftCases[] = 'WHEN ? THEN ?';
                    $bindingsLft[] = $id;
                    $bindingsLft[] = $pair['lft'];

                    $rghtCases[] = 'WHEN ? THEN ?';
                    $bindingsRght[] = $id;
                    $bindingsRght[] = $pair['rght'];
                }

                $idPlaceholders = implode(',', array_fill(0, count($ids), '?'));
                $sql = 'UPDATE acc_chart_of_accounts SET lft = CASE id '
                    .implode(' ', $lftCases)
                    .' END, rght = CASE id '
                    .implode(' ', $rghtCases)
                    ." END WHERE id IN ({$idPlaceholders})";

                DB::update($sql, [...$bindingsLft, ...$bindingsRght, ...$ids]);
            }
        });
    }

    /**
     * Menggeser posisi sibling ke atas (up) atau ke bawah (down) dalam parent yang sama.
     */
    public function moveSibling(ChartOfAccount $coa, string $direction): bool
    {
        $siblings = ChartOfAccount::query()
            ->where('company_id', $coa->company_id)
            ->when(
                $coa->parent_id !== null,
                fn ($q) => $q->where('parent_id', $coa->parent_id),
                fn ($q) => $q->whereNull('parent_id')
            )
            ->orderBy('sort_order')
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get(['id', 'sort_order']);

        $index = $siblings->search(fn (ChartOfAccount $item) => $item->id === $coa->id);
        if ($index === false) {
            return false;
        }

        $targetIndex = $direction === 'up' ? $index - 1 : $index + 1;
        if ($targetIndex < 0 || $targetIndex >= $siblings->count()) {
            return false;
        }

        DB::transaction(function () use ($siblings, $index, $targetIndex): void {
            $ordered = $siblings->values()->all();
            $temp = $ordered[$index];
            $ordered[$index] = $ordered[$targetIndex];
            $ordered[$targetIndex] = $temp;

            foreach ($ordered as $position => $item) {
                $newSort = ($position + 1) * 10;
                if ((int) $item->sort_order !== $newSort) {
                    DB::table('acc_chart_of_accounts')
                        ->where('id', $item->id)
                        ->update(['sort_order' => $newSort]);
                }
            }
        });

        $this->rebuildNestedSet($coa->company_id);

        return true;
    }

    /**
     * Hitung ringkasan Saldo Awal Level 5 secara eksak memakai bcmath (skala 2).
     *
     * @return array{
     *     total_accounts: int,
     *     total_level5: int,
     *     filled_count: int,
     *     total_debit: string,
     *     total_credit: string,
     *     difference: string,
     *     is_balanced: bool,
     *     duplicate_code_count: int
     * }
     */
    public function getBeginningBalanceSummary(int $companyId): array
    {
        $totalAccounts = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->count();

        $level5Rows = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->where('level', 5)
            ->get(['beginning_balance_debit', 'beginning_balance_credit']);

        $totalDebit = '0.00';
        $totalCredit = '0.00';
        $filledCount = 0;

        foreach ($level5Rows as $row) {
            $d = $this->normalizeDecimal($row->beginning_balance_debit);
            $c = $this->normalizeDecimal($row->beginning_balance_credit);

            $totalDebit = bcadd($totalDebit, $d, 2);
            $totalCredit = bcadd($totalCredit, $c, 2);

            if (bccomp($d, '0.00', 2) !== 0 || bccomp($c, '0.00', 2) !== 0) {
                $filledCount++;
            }
        }

        $difference = bcsub($totalDebit, $totalCredit, 2);
        $duplicateCodes = $this->getDuplicateCodes($companyId);

        return [
            'total_accounts' => $totalAccounts,
            'total_level5' => $level5Rows->count(),
            'filled_count' => $filledCount,
            'total_debit' => $totalDebit,
            'total_credit' => $totalCredit,
            'difference' => $difference,
            'is_balanced' => bccomp($totalDebit, $totalCredit, 2) === 0,
            'duplicate_code_count' => count($duplicateCodes),
        ];
    }

    /**
     * @return list<string>
     */
    public function getDuplicateCodes(int $companyId): array
    {
        return ChartOfAccount::query()
            ->select('code')
            ->where('company_id', $companyId)
            ->groupBy('code')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('code')
            ->map(fn ($code) => (string) $code)
            ->values()
            ->all();
    }

    public function normalizeDecimal(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '0.00';
        }

        if (is_int($value) || is_float($value)) {
            return number_format((float) $value, 2, '.', '');
        }

        $raw = trim((string) $value);
        if ($raw === '' || $raw === '-') {
            return '0.00';
        }

        // Hapus spasi dan simbol Rp bila ada.
        $clean = preg_replace('/[^\d.,\-]/', '', $raw) ?? '';
        if ($clean === '' || $clean === '-') {
            return '0.00';
        }

        // Deteksi format Indonesia (1.234.567,89) vs internasional (1,234,567.89 atau 1234567.89).
        $lastComma = strrpos($clean, ',');
        $lastDot = strrpos($clean, '.');

        if ($lastComma !== false && $lastDot !== false) {
            if ($lastComma > $lastDot) {
                // Format Indonesia: titik sebagai ribuan, koma sebagai desimal.
                $clean = str_replace('.', '', $clean);
                $clean = str_replace(',', '.', $clean);
            } else {
                // Format Inggris: koma sebagai ribuan, titik sebagai desimal.
                $clean = str_replace(',', '', $clean);
            }
        } elseif ($lastComma !== false) {
            // Hanya koma: jika 1-2 digit di belakang koma, anggap desimal; selain itu ribuan.
            $decimals = strlen($clean) - $lastComma - 1;
            if ($decimals <= 2) {
                $clean = str_replace(',', '.', $clean);
            } else {
                $clean = str_replace(',', '', $clean);
            }
        } elseif ($lastDot !== false) {
            // Hanya titik: jika lebih dari 1 titik (mis. 1.000.000), semua titik adalah ribuan.
            if (substr_count($clean, '.') > 1) {
                $clean = str_replace('.', '', $clean);
            }
        }

        if (! is_numeric($clean)) {
            return '0.00';
        }

        return bcadd($clean, '0', 2);
    }
}
