<?php

namespace Modules\It\Services;

use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Modules\It\Models\ClickUpMember;
use Modules\It\Models\ClickUpSyncLog;
use Modules\It\Models\ClickUpTask;
use RuntimeException;

class ClickUpSyncService
{
    public const SPACE_ID = '1100330000177666';

    public const PILLARS = [
        'IT SOFTWARE' => '1100330000225104',
        'IT HARDWARE' => '1100330000225109',
        'DIGITAL MARKETING' => '1100330000225110',
    ];

    public const EXPECTED_LISTS = [
        ['pillar' => 'IT SOFTWARE', 'list_id' => '1100330000234763', 'list_name' => 'Modul Accounting'],
        ['pillar' => 'IT SOFTWARE', 'list_id' => '1100330000234793', 'list_name' => 'Modul Ops HRGA'],
        ['pillar' => 'IT SOFTWARE', 'list_id' => '1100330000234802', 'list_name' => 'Infra & Server'],
        ['pillar' => 'IT SOFTWARE', 'list_id' => '1100330000238930', 'list_name' => 'Support Operasional'],
        ['pillar' => 'IT HARDWARE', 'list_id' => '1100330000234818', 'list_name' => 'IT HARDWARE Program Kerja Q1'],
        ['pillar' => 'IT HARDWARE', 'list_id' => '1100330000234843', 'list_name' => 'IT HARDWARE Tiket Perbaikan'],
        ['pillar' => 'DIGITAL MARKETING', 'list_id' => '1100330000234851', 'list_name' => 'Triatama Group'],
        ['pillar' => 'DIGITAL MARKETING', 'list_id' => '1100330000234857', 'list_name' => 'Mozaik'],
    ];

    public const DEFAULT_MEMBERS = [
        ['clickup_user_id' => '37555159', 'name' => 'Akhmad Sanjay Firmansyah', 'email' => 'sanjayfirmanzyah@gmail.com', 'division' => 'IT SOFTWARE', 'role_label' => 'Lead Developer / Infra'],
        ['clickup_user_id' => '119461687', 'name' => 'eva nurafny', 'email' => 'evanurafny@gmail.com', 'division' => 'IT SOFTWARE', 'role_label' => 'Software Developer'],
        ['clickup_user_id' => '119461689', 'name' => 'Mirza Marwa Rosyidah', 'email' => 'mirzamarwa76@gmail.com', 'division' => 'IT SOFTWARE', 'role_label' => 'Software Developer'],
        ['clickup_user_id' => '119461690', 'name' => 'Ahid Ilmi', 'email' => 'ahid.ilmi284@gmail.com', 'division' => 'IT HARDWARE', 'role_label' => 'IT Hardware & Support'],
        ['clickup_user_id' => '119461688', 'name' => 'Qwaysh Bintang', 'email' => 'qwayshb@gmail.com', 'division' => 'DIGITAL MARKETING', 'role_label' => 'Digital Marketing'],
    ];

    public function ensureSeeded(?int $userId = null): void
    {
        if (ClickUpMember::query()->count() === 0) {
            foreach (self::DEFAULT_MEMBERS as $m) {
                ClickUpMember::query()->updateOrCreate(
                    ['clickup_user_id' => $m['clickup_user_id']],
                    array_merge($m, ['is_active' => true])
                );
            }
        }

        if (ClickUpTask::query()->count() > 0) {
            return;
        }

        if (trim((string) (config('services.clickup.token') ?: env('CLICKUP_API_TOKEN', ''))) !== '') {
            try {
                $this->syncFromClickUpApi(null, $userId);
                return;
            } catch (\Throwable) {
                // Fall through to local snapshot if available
            }
        }

        if (is_file(storage_path('app/clickup/latest_snapshot.json'))) {
            $this->importSnapshot($userId);
        }
    }

    public function importSnapshot(?int $userId = null): ClickUpSyncLog
    {
        $path = storage_path('app/clickup/latest_snapshot.json');
        if (! is_file($path)) {
            throw new RuntimeException('File snapshot ClickUp tidak ditemukan di storage/app/clickup/latest_snapshot.json.');
        }

        $payload = json_decode((string) file_get_contents($path), true);
        if (! is_array($payload) || empty($payload['tasks'])) {
            throw new RuntimeException('Format snapshot ClickUp tidak valid.');
        }

        $syncedAt = isset($payload['synced_at'])
            ? Carbon::parse($payload['synced_at'])
            : now();

        DB::transaction(function () use ($payload, $syncedAt) {
            foreach ($payload['members'] ?? [] as $m) {
                ClickUpMember::query()->updateOrCreate(
                    ['clickup_user_id' => (string) $m['clickup_user_id']],
                    [
                        'name' => $m['name'],
                        'email' => $m['email'] ?? null,
                        'division' => $m['division'],
                        'role_label' => $m['role_label'] ?? null,
                        'is_active' => true,
                    ]
                );
            }

            $existingById = ClickUpTask::query()->get()->keyBy('clickup_id');
            $ids = [];
            foreach ($payload['tasks'] as $t) {
                $ids[] = $t['clickup_id'];
                $prev = $existingById->get($t['clickup_id']);
                $fromComment = ($t['notes_source'] ?? null) === 'clickup_comment';
                $blockerNote = $fromComment && filled($t['blocker_note'] ?? null)
                    ? $t['blocker_note']
                    : (($prev && filled($prev->blocker_note)) ? $prev->blocker_note : ($t['blocker_note'] ?? null));
                $solutionNote = $fromComment && filled($t['solution_note'] ?? null)
                    ? $t['solution_note']
                    : (($prev && filled($prev->solution_note)) ? $prev->solution_note : ($t['solution_note'] ?? null));

                ClickUpTask::query()->updateOrCreate(
                    ['clickup_id' => $t['clickup_id']],
                    [
                        'task_code' => $t['task_code'] ?? null,
                        'title' => $t['title'],
                        'description' => $t['description'] ?? ($prev?->description),
                        'pillar' => $t['pillar'],
                        'folder_id' => $t['folder_id'] ?? null,
                        'list_id' => $t['list_id'] ?? null,
                        'list_name' => $t['list_name'],
                        'is_subtask' => (bool) ($t['is_subtask'] ?? false),
                        'status' => $this->normalizeStatus((string) ($t['status'] ?? 'to do')),
                        'priority' => strtolower((string) ($t['priority'] ?? 'normal')),
                        'assignees_json' => $t['assignees'] ?? [],
                        'primary_assignee' => $t['primary_assignee'] ?? null,
                        'assignee_source' => $t['assignee_source'] ?? 'pic_mapping',
                        'start_date' => $t['start_date'] ?: null,
                        'due_date' => $t['due_date'] ?: null,
                        'date_updated_ms' => $t['date_updated_ms'] ?? null,
                        'tags_json' => $t['tags'] ?? [],
                        'clickup_url' => $t['clickup_url'] ?? null,
                        'blocker_note' => $blockerNote,
                        'solution_note' => $solutionNote,
                        'synced_at' => $syncedAt,
                    ]
                );
            }

            if (! empty($ids)) {
                ClickUpTask::query()->whereNotIn('clickup_id', $ids)->delete();
            }
        });

        return ClickUpSyncLog::query()->create([
            'source' => 'mcp_snapshot',
            'status' => 'success',
            'total_tasks' => count($payload['tasks']),
            'summary_json' => [
                'space' => $payload['space_name'] ?? 'Space Triatama Group',
                'members' => count($payload['members'] ?? []),
            ],
            'synced_by' => $userId,
            'synced_at' => $syncedAt,
        ]);
    }

    public function syncFromClickUpApi(?string $apiToken = null, ?int $userId = null): ClickUpSyncLog
    {
        $token = trim((string) ($apiToken ?: config('services.clickup.token') ?: env('CLICKUP_API_TOKEN', '')));
        if ($token === '') {
            throw new RuntimeException('CLICKUP_API_TOKEN belum diisi di .env atau form sync.');
        }

        $existingById = ClickUpTask::query()->get()->keyBy('clickup_id');
        $fetched = [];

        // Discover all folders dynamically from Space Triatama Group (falls back to known PILLARS if needed)
        $folderEntries = [];
        $foldersResp = Http::withHeaders(['Authorization' => $token])
            ->timeout(20)
            ->get('https://api.clickup.com/api/v2/space/' . self::SPACE_ID . '/folder', [
                'archived' => 'false',
            ]);

        if ($foldersResp->successful() && ! empty($foldersResp->json('folders', []))) {
            foreach ($foldersResp->json('folders', []) as $folder) {
                $fid = (string) ($folder['id'] ?? '');
                $fname = trim((string) ($folder['name'] ?? ''));
                if ($fid === '') {
                    continue;
                }
                $folderEntries[] = [
                    'folder_id' => $fid,
                    'folder_name' => $fname,
                    'pillar' => $this->resolvePillarFromFolder($fid, $fname),
                ];
            }
        } else {
            foreach (self::PILLARS as $pillarName => $fid) {
                $folderEntries[] = [
                    'folder_id' => $fid,
                    'folder_name' => $pillarName,
                    'pillar' => $pillarName,
                ];
            }
        }

        foreach ($folderEntries as $entry) {
            $pillar = $entry['pillar'];
            $folderId = $entry['folder_id'];
            $listsResp = Http::withHeaders(['Authorization' => $token])
                ->timeout(20)
                ->get("https://api.clickup.com/api/v2/folder/{$folderId}/list");

            if (! $listsResp->successful()) {
                throw new RuntimeException("Gagal baca folder {$entry['folder_name']} dari ClickUp API (HTTP {$listsResp->status()}).");
            }

            foreach ($listsResp->json('lists', []) as $list) {
                $listId = (string) $list['id'];
                $listName = (string) $list['name'];
                $page = 0;

                do {
                    $tasksResp = Http::withHeaders(['Authorization' => $token])
                        ->timeout(25)
                        ->get("https://api.clickup.com/api/v2/list/{$listId}/task", [
                            'include_closed' => 'true',
                            'subtasks' => 'true',
                            'page' => $page,
                        ]);

                    if (! $tasksResp->successful()) {
                        throw new RuntimeException("Gagal tarik task list {$listName} (HTTP {$tasksResp->status()}).");
                    }

                    $batch = $tasksResp->json('tasks', []);
                    foreach ($batch as $raw) {
                        $cid = (string) $raw['id'];
                        $prev = $existingById->get($cid);
                        $name = (string) ($raw['name'] ?? '');
                        preg_match('/^\[([^\]]+)\]/', $name, $m);
                        $code = $m[1] ?? ($prev?->task_code);

                        $cuAssignees = collect($raw['assignees'] ?? [])
                            ->map(fn ($a) => $this->normalizeAssigneeName((string) ($a['username'] ?? $a['email'] ?? '')))
                            ->filter()
                            ->unique()
                            ->values()
                            ->all();

                        if (! empty($cuAssignees)) {
                            $assignees = $cuAssignees;
                            $source = 'clickup';
                        } elseif ($prev && ! empty($prev->assignees_json)) {
                            $assignees = $prev->assignees_json;
                            $source = $prev->assignee_source ?: 'pic_mapping';
                        } else {
                            $assignees = $this->fallbackAssignee($pillar, (string) ($raw['description'] ?? ''));
                            $source = 'pic_mapping';
                        }

                        $startDate = ! empty($raw['start_date'])
                            ? Carbon::createFromTimestampMs((int) $raw['start_date'], 'Asia/Jakarta')->toDateString()
                            : ($prev?->start_date?->toDateString());
                        $dueDate = ! empty($raw['due_date'])
                            ? Carbon::createFromTimestampMs((int) $raw['due_date'], 'Asia/Jakarta')->toDateString()
                            : ($prev?->due_date?->toDateString());

                        [$cuBlocker, $cuSolution] = $this->extractNotesFromClickUpTask($raw);

                        // Fetch ClickUp task comments when updated since last sync or task is active/completed
                        $updatedMs = ! empty($raw['date_updated']) ? (int) $raw['date_updated'] : null;
                        $wasUpdated = $updatedMs && (! $prev || $prev->date_updated_ms !== $updatedMs);
                        $normalizedStatus = $this->normalizeStatus((string) ($raw['status']['status'] ?? 'to do'));
                        if ($wasUpdated || $normalizedStatus !== 'to do') {
                            [$cmtBlocker, $cmtSolution] = $this->fetchNotesFromClickUpComments($token, $cid);
                            if ($cmtBlocker) {
                                $cuBlocker = $cmtBlocker;
                            }
                            if ($cmtSolution) {
                                $cuSolution = $cmtSolution;
                            }
                        }

                        $fetched[] = [
                            'clickup_id' => $cid,
                            'task_code' => $code,
                            'title' => $name,
                            'description' => ($raw['description'] ?? null) ?: ($prev?->description),
                            'pillar' => $pillar,
                            'folder_id' => $folderId,
                            'list_id' => $listId,
                            'list_name' => $listName,
                            'is_subtask' => ! empty($raw['parent']) || str_contains((string) $code, '.'),
                            'status' => $this->normalizeStatus((string) ($raw['status']['status'] ?? 'to do')),
                            'priority' => strtolower((string) ($raw['priority']['priority'] ?? 'normal')),
                            'assignees_json' => $assignees,
                            'primary_assignee' => $assignees[0] ?? null,
                            'assignee_source' => $source,
                            'start_date' => $startDate,
                            'due_date' => $dueDate,
                            'date_updated_ms' => ! empty($raw['date_updated']) ? (int) $raw['date_updated'] : null,
                            'tags_json' => collect($raw['tags'] ?? [])->pluck('name')->values()->all(),
                            'clickup_url' => $raw['url'] ?? null,
                            'blocker_note' => $cuBlocker ?: ($prev?->blocker_note),
                            'solution_note' => $cuSolution ?: ($prev?->solution_note),
                        ];
                    }

                    $page++;
                } while (count($batch) >= 100);
            }
        }

        $now = now();
        DB::transaction(function () use ($fetched, $now) {
            $ids = [];
            foreach ($fetched as $row) {
                $ids[] = $row['clickup_id'];
                ClickUpTask::query()->updateOrCreate(
                    ['clickup_id' => $row['clickup_id']],
                    array_merge($row, ['synced_at' => $now])
                );
            }
            if (! empty($ids)) {
                ClickUpTask::query()->whereNotIn('clickup_id', $ids)->delete();
            }
        });

        return ClickUpSyncLog::query()->create([
            'source' => 'clickup_api',
            'status' => 'success',
            'total_tasks' => count($fetched),
            'summary_json' => [
                'pillars' => collect($fetched)->countBy('pillar')->all(),
            ],
            'synced_by' => $userId,
            'synced_at' => $now,
        ]);
    }

    private function normalizeAssigneeName(string $raw): string
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return '';
        }
        $lower = strtolower($trimmed);
        if (str_contains($lower, 'sanjay')) {
            return 'Akhmad Sanjay Firmansyah';
        }
        if (str_contains($lower, 'eva')) {
            return 'eva nurafny';
        }
        if (str_contains($lower, 'mirza')) {
            return 'Mirza Marwa Rosyidah';
        }
        if (str_contains($lower, 'ahid')) {
            return 'Ahid Ilmi';
        }
        if (str_contains($lower, 'qwaysh')) {
            return 'Qwaysh Bintang';
        }

        return $trimmed;
    }

    private function resolvePillarFromFolder(string $folderId, string $folderName): string
    {
        foreach (self::PILLARS as $pillar => $knownId) {
            if ($folderId === $knownId) {
                return $pillar;
            }
        }

        $upper = strtoupper($folderName);
        if (str_contains($upper, 'SOFTWARE') || str_contains($upper, 'SUPPORT') || str_contains($upper, 'DEV')) {
            return 'IT SOFTWARE';
        }
        if (str_contains($upper, 'HARDWARE') || str_contains($upper, 'INFRA') || str_contains($upper, 'NETWORK')) {
            return 'IT HARDWARE';
        }
        if (str_contains($upper, 'MARKETING') || str_contains($upper, 'DIGIMAR') || str_contains($upper, 'MOZAIK')) {
            return 'DIGITAL MARKETING';
        }

        return $upper !== '' ? $upper : 'IT SOFTWARE';
    }

    private function normalizeStatus(string $raw): string
    {
        $s = strtolower(trim($raw));
        if (in_array($s, ['complete', 'completed', 'closed', 'done', 'selesai', 'published'], true)) {
            return 'complete';
        }
        if (in_array($s, ['in progress', 'in review', 'review', 'on going', 'ongoing'], true)) {
            return 'in progress';
        }

        return 'to do';
    }

    /**
     * Reads ClickUp task comments sorted newest-first and takes the latest "Kendala:" and "Solusi:" values.
     *
     * @return array{0: ?string, 1: ?string}
     */
    private function fetchNotesFromClickUpComments(string $token, string $taskId): array
    {
        $resp = Http::withHeaders(['Authorization' => $token])
            ->timeout(15)
            ->get("https://api.clickup.com/api/v2/task/{$taskId}/comment");

        if (! $resp->successful()) {
            return [null, null];
        }

        $comments = $resp->json('comments', []);
        usort($comments, fn (array $a, array $b) => ((int) ($b['date'] ?? 0)) <=> ((int) ($a['date'] ?? 0)));

        $blocker = null;
        $solution = null;

        foreach ($comments as $comment) {
            $text = trim((string) ($comment['comment_text'] ?? ''));
            if ($text === '') {
                continue;
            }
            if (! $blocker && preg_match_all('/(?:^|\||\R)\s*(?:Kendala|Keluhan|Hambatan)\s*:\s*([^|\r\n]+)/i', $text, $m)) {
                $vals = array_values(array_filter(array_map('trim', $m[1])));
                if (! empty($vals)) {
                    $blocker = end($vals);
                }
            }
            if (! $solution && preg_match_all('/(?:^|\||\R)\s*(?:Solusi|Rekomendasi|Tindak Lanjut)\s*:\s*([^|\r\n]+)/i', $text, $m)) {
                $vals = array_values(array_filter(array_map('trim', $m[1])));
                if (! empty($vals)) {
                    $solution = end($vals);
                }
            }
            if ($blocker && $solution) {
                break;
            }
        }

        return [$blocker, $solution];
    }

    /**
     * Reads Kendala & Solusi from ClickUp Custom Fields (if created) or structured Description lines.
     *
     * @return array{0: ?string, 1: ?string}
     */
    private function extractNotesFromClickUpTask(array $raw): array
    {
        $blocker = null;
        $solution = null;

        foreach ($raw['custom_fields'] ?? [] as $cf) {
            $name = strtolower(trim((string) ($cf['name'] ?? '')));
            $val = is_string($cf['value'] ?? null) ? trim($cf['value']) : null;
            if (! $val) {
                continue;
            }
            if (in_array($name, ['kendala', 'hambatan', 'blocker', 'keluhan'], true)) {
                $blocker = $val;
            } elseif (in_array($name, ['solusi', 'tindak lanjut', 'solution', 'rekomendasi'], true)) {
                $solution = $val;
            }
        }

        $desc = (string) ($raw['description'] ?? '');
        if (! $blocker && preg_match('/(?:^|\||\R)\s*(?:Kendala|Keluhan|Hambatan)\s*:\s*([^|\r\n]+)/i', $desc, $m)) {
            $blocker = trim($m[1]) ?: null;
        }
        if (! $solution && preg_match('/(?:^|\||\R)\s*(?:Solusi|Rekomendasi|Tindak Lanjut)\s*:\s*([^|\r\n]+)/i', $desc, $m)) {
            $solution = trim($m[1]) ?: null;
        }

        return [$blocker, $solution];
    }

    private function fallbackAssignee(string $pillar, string $desc): array
    {
        if ($pillar === 'IT HARDWARE') {
            return ['Ahid Ilmi'];
        }
        if ($pillar === 'DIGITAL MARKETING') {
            return ['Qwaysh Bintang'];
        }
        $dl = strtolower($desc);
        $res = [];
        if (str_contains($dl, 'sanjay') || str_contains($dl, 'dev 1')) {
            $res[] = 'Akhmad Sanjay Firmansyah';
        }
        if (str_contains($dl, 'eva') || str_contains($dl, 'dev 2')) {
            $res[] = 'eva nurafny';
        }
        if (str_contains($dl, 'mirza')) {
            $res[] = 'Mirza Marwa Rosyidah';
        }

        return $res ?: ['Akhmad Sanjay Firmansyah'];
    }

    public function buildDashboardPayload(string $horizon = 'week', ?string $pillarFilter = null, ?string $assigneeFilter = null): array
    {
        $today = Carbon::now('Asia/Jakarta')->startOfDay();
        $weekStart = $today->copy()->startOfWeek(Carbon::MONDAY);
        $weekEnd = $today->copy()->endOfWeek(Carbon::SUNDAY);
        $monthEnd = $today->copy()->endOfMonth();

        $cutoff = match ($horizon) {
            'month' => $monthEnd,
            'quarter' => Carbon::create(2027, 3, 31, 23, 59, 59, 'Asia/Jakarta'),
            default => $weekEnd,
        };

        $horizonLabel = match ($horizon) {
            'month' => 'Bulan Ini (' . $today->translatedFormat('M Y') . ')',
            'quarter' => 'Target Penuh Q1 2027 (s/d Mar 2027)',
            default => 'Minggu Ini (' . $weekStart->format('d M') . ' - ' . $weekEnd->format('d M Y') . ')',
        };

        $allTasks = ClickUpTask::query()->orderBy('pillar')->orderBy('list_name')->orderBy('task_code')->get();
        $members = ClickUpMember::query()->where('is_active', true)->orderBy('division')->orderBy('name')->get();
        $latestLog = ClickUpSyncLog::query()->latest('synced_at')->first();

        $filteredTasks = $allTasks->filter(function (ClickUpTask $t) use ($pillarFilter, $assigneeFilter) {
            if ($pillarFilter && $pillarFilter !== 'ALL' && $t->pillar !== $pillarFilter) {
                return false;
            }
            if ($assigneeFilter && $assigneeFilter !== 'ALL') {
                $asg = $t->assignees_json ?? [];
                if (! in_array($assigneeFilter, $asg, true)) {
                    return false;
                }
            }
            return true;
        })->values();

        $metrics = $this->computeAttainment($filteredTasks, $cutoff, $today, $horizon);

        $pillarComparison = collect(array_keys(self::PILLARS))->map(function (string $pillar) use ($allTasks, $cutoff, $today, $horizon) {
            $subset = $allTasks->where('pillar', $pillar)->values();
            $m = $this->computeAttainment($subset, $cutoff, $today, $horizon);
            $short = match ($pillar) {
                'IT SOFTWARE' => 'IT Software',
                'IT HARDWARE' => 'IT Hardware',
                'DIGITAL MARKETING' => 'Digital Mkt',
                default => $pillar,
            };

            return array_merge([
                'pillar' => $pillar,
                'shortLabel' => $short,
            ], $m);
        })->values()->all();

        // Combine known baseline lists with any newly created ClickUp lists dynamically from DB
        $knownListMap = collect(self::EXPECTED_LISTS)->keyBy('list_id');
        $dynamicLists = $allTasks
            ->filter(fn (ClickUpTask $t) => filled($t->list_id))
            ->unique('list_id')
            ->map(fn (ClickUpTask $t) => [
                'pillar' => $t->pillar,
                'list_id' => (string) $t->list_id,
                'list_name' => $t->list_name,
            ]);

        $mergedLists = $knownListMap->values();
        foreach ($dynamicLists as $dl) {
            if (! $knownListMap->has($dl['list_id'])) {
                $mergedLists->push($dl);
            }
        }

        $listProgress = $mergedLists->map(function (array $meta) use ($filteredTasks, $pillarFilter, $cutoff, $today, $horizon) {
            if ($pillarFilter && $pillarFilter !== 'ALL' && $meta['pillar'] !== $pillarFilter) {
                return null;
            }
            $subset = $filteredTasks->where('list_id', $meta['list_id'])->values();
            $m = $this->computeAttainment($subset, $cutoff, $today, $horizon);

            return array_merge($meta, $m);
        })->filter()->values()->all();

        // Workload per person across ALL 5 real members (counts shared tasks honestly)
        $scopedForWorkload = $pillarFilter && $pillarFilter !== 'ALL'
            ? $allTasks->where('pillar', $pillarFilter)->values()
            : $allTasks;

        $totalAssignments = 0;
        foreach ($scopedForWorkload as $t) {
            $totalAssignments += max(1, count($t->assignees_json ?? []));
        }

        $memberLoads = $members->map(function (ClickUpMember $m) use ($scopedForWorkload, $totalAssignments, $today) {
            $assigned = $scopedForWorkload->filter(
                fn (ClickUpTask $t) => in_array($m->name, $t->assignees_json ?? [], true)
            )->values();

            $total = $assigned->count();
            $complete = $assigned->where('status', 'complete')->count();
            $inProgress = $assigned->where('status', 'in progress')->count();
            $toDo = $assigned->where('status', 'to do')->count();
            $urgentHigh = $assigned->whereIn('priority', ['urgent', 'high'])->where('status', '!=', 'complete')->count();
            $overdue = $assigned->filter(
                fn (ClickUpTask $t) => $t->status !== 'complete' && $t->due_date && $t->due_date->lt($today)
            )->count();

            $loadPct = $totalAssignments > 0 ? round(($total / $totalAssignments) * 100, 1) : 0.0;
            $realizationPct = $total > 0 ? round((($complete + $inProgress * 0.5) / $total) * 100, 1) : 0.0;
            $donePct = $total > 0 ? round(($complete / $total) * 100, 1) : 0.0;
            $clickupDirect = $assigned->where('assignee_source', 'clickup')->count();

            $parts = explode(' ', trim($m->name));
            $shortName = count($parts) >= 2 ? $parts[0] . ' ' . $parts[1] : $m->name;
            if (strtolower($m->name) === 'akhmad sanjay firmansyah') {
                $shortName = 'Sanjay';
            } elseif (strtolower($m->name) === 'eva nurafny') {
                $shortName = 'Eva';
            } elseif (strtolower($m->name) === 'mirza marwa rosyidah') {
                $shortName = 'Mirza';
            } elseif (strtolower($m->name) === 'ahid ilmi') {
                $shortName = 'Ahid';
            } elseif (strtolower($m->name) === 'qwaysh bintang') {
                $shortName = 'Qwaysh';
            }

            return [
                'name' => $m->name,
                'shortName' => $shortName,
                'division' => $m->division,
                'roleLabel' => $m->role_label,
                'total' => $total,
                'complete' => $complete,
                'inProgress' => $inProgress,
                'toDo' => $toDo,
                'urgentHigh' => $urgentHigh,
                'overdue' => $overdue,
                'loadPct' => $loadPct,
                'donePct' => $donePct,
                'weightedPct' => $realizationPct,
                'clickupDirect' => $clickupDirect,
            ];
        })->sortByDesc('total')->values()->all();

        // Priority x Status breakdown
        $priorityOrder = ['urgent' => 'Urgent', 'high' => 'High', 'normal' => 'Normal', 'low' => 'Low'];
        $priorityMatrix = [];
        foreach ($priorityOrder as $key => $label) {
            $sub = $filteredTasks->where('priority', $key);
            $priorityMatrix[] = [
                'priority' => $key,
                'label' => $label,
                'total' => $sub->count(),
                'complete' => $sub->where('status', 'complete')->count(),
                'inProgress' => $sub->where('status', 'in progress')->count(),
                'toDo' => $sub->where('status', 'to do')->count(),
            ];
        }

        // Weekly S-Curve (Cumulative Target vs Actual Completed from real due_dates)
        $timelineCurve = $this->buildWeeklyCurve($filteredTasks, $today);

        $mapTaskRow = fn (ClickUpTask $t) => [
            'id' => $t->clickup_id,
            'code' => $t->task_code ?? '-',
            'title' => $t->title,
            'description' => $t->description,
            'pillar' => $t->pillar,
            'listId' => $t->list_id,
            'listName' => $t->list_name,
            'isSubtask' => $t->is_subtask,
            'status' => $t->status,
            'priority' => $t->priority,
            'assignees' => $t->assignees_json ?? [],
            'primaryAssignee' => $t->primary_assignee ?? 'Unassigned',
            'assigneeSource' => $t->assignee_source,
            'startDate' => $t->start_date?->toDateString(),
            'dueDate' => $t->due_date?->toDateString(),
            'isOverdue' => $t->status !== 'complete' && $t->due_date && $t->due_date->lt($today),
            'isDueThisWeek' => $t->due_date && $t->due_date->between($weekStart, $weekEnd),
            'isInHorizonTarget' => $this->isTaskInHorizonTarget($t, $cutoff, $horizon),
            'blockerNote' => $t->blocker_note,
            'solutionNote' => $t->solution_note,
            'url' => $t->clickup_url,
        ];

        $taskRows = $filteredTasks->map($mapTaskRow)->values()->all();
        $allTaskRows = $allTasks->map($mapTaskRow)->values()->all();

        // Data hygiene audit highlights (honest, real)
        $clickupAssignedCount = $allTasks->where('assignee_source', 'clickup')->count();
        $unscheduledCount = $allTasks->whereNull('due_date')->count();

        return [
            'filters' => [
                'horizon' => $horizon,
                'horizonLabel' => $horizonLabel,
                'pillar' => $pillarFilter ?: 'ALL',
                'assignee' => $assigneeFilter ?: 'ALL',
                'reportDate' => $today->format('d M Y'),
                'weekRange' => $weekStart->format('d M') . ' - ' . $weekEnd->format('d M Y'),
            ],
            'summary' => $metrics,
            'pillarComparison' => $pillarComparison,
            'listProgress' => $listProgress,
            'memberLoads' => $memberLoads,
            'priorityMatrix' => $priorityMatrix,
            'timelineCurve' => $timelineCurve,
            'tasks' => $taskRows,
            'allTasks' => $allTaskRows,
            'syncMeta' => [
                'lastSyncedAt' => $latestLog?->synced_at?->timezone('Asia/Jakarta')->format('d M Y H:i') . ' WIB',
                'source' => $latestLog?->source ?? 'mcp_snapshot',
                'totalTasks' => $allTasks->count(),
                'hasApiToken' => trim((string) env('CLICKUP_API_TOKEN', '')) !== '',
                'clickupAssignedCount' => $clickupAssignedCount,
                'mappedFallbackCount' => $allTasks->count() - $clickupAssignedCount,
                'unscheduledCount' => $unscheduledCount,
            ],
        ];
    }

    private function isTaskInHorizonTarget(ClickUpTask $t, Carbon $cutoff, string $horizon): bool
    {
        if ($horizon === 'quarter') {
            return true;
        }
        if ($t->due_date && $t->due_date->lte($cutoff)) {
            return true;
        }
        if ($t->start_date && $t->start_date->lte($cutoff) && $t->status !== 'to do') {
            return true;
        }
        if ($t->due_date === null && $t->status !== 'to do') {
            return true;
        }

        return false;
    }

    private function computeAttainment(Collection $tasks, Carbon $cutoff, Carbon $today, string $horizon): array
    {
        $total = $tasks->count();
        $complete = $tasks->where('status', 'complete')->count();
        $inProgress = $tasks->where('status', 'in progress')->count();
        $toDo = $tasks->where('status', 'to do')->count();
        $urgentOpen = $tasks->where('priority', 'urgent')->where('status', '!=', 'complete')->count();
        $highOpen = $tasks->where('priority', 'high')->where('status', '!=', 'complete')->count();
        $overdue = $tasks->filter(
            fn (ClickUpTask $t) => $t->status !== 'complete' && $t->due_date && $t->due_date->lt($today)
        )->count();

        $targetCount = $tasks->filter(fn (ClickUpTask $t) => $this->isTaskInHorizonTarget($t, $cutoff, $horizon))->count();

        $targetPct = $total > 0 ? round(($targetCount / $total) * 100, 1) : 0.0;
        $realisasiPct = $total > 0 ? round(($complete / $total) * 100, 1) : 0.0;
        $inProgressPct = $total > 0 ? round(($inProgress / $total) * 100, 1) : 0.0;
        $weightedPct = $total > 0 ? round((($complete + $inProgress * 0.5) / $total) * 100, 1) : 0.0;

        // Attainment ratio against the selected horizon's target count (0-100+%)
        $attainmentVsTargetPct = $targetCount > 0
            ? round(($complete / $targetCount) * 100, 1)
            : ($complete > 0 ? 100.0 : 0.0);

        $weightedVsTargetPct = $targetCount > 0
            ? round((($complete + $inProgress * 0.5) / $targetCount) * 100, 1)
            : ($complete > 0 ? 100.0 : 0.0);

        return [
            'total' => $total,
            'targetCount' => $targetCount,
            'complete' => $complete,
            'inProgress' => $inProgress,
            'toDo' => $toDo,
            'urgentOpen' => $urgentOpen,
            'highOpen' => $highOpen,
            'overdue' => $overdue,
            'targetPct' => $targetPct,
            'realisasiPct' => $realisasiPct,
            'inProgressPct' => $inProgressPct,
            'weightedPct' => $weightedPct,
            'attainmentVsTargetPct' => $attainmentVsTargetPct,
            'weightedVsTargetPct' => $weightedVsTargetPct,
            'gapCount' => max(0, $targetCount - $complete),
        ];
    }

    private function buildWeeklyCurve(Collection $tasks, Carbon $today): array
    {
        $dated = $tasks->filter(fn (ClickUpTask $t) => $t->due_date !== null)->values();
        if ($dated->isEmpty()) {
            return [];
        }

        $start = Carbon::create(2026, 12, 7, 0, 0, 0, 'Asia/Jakarta')->startOfWeek(Carbon::MONDAY);
        $end = Carbon::create(2027, 3, 29, 0, 0, 0, 'Asia/Jakarta')->endOfWeek(Carbon::SUNDAY);

        $totalDated = $dated->count();
        $points = [];
        $cursor = $start->copy();
        $weekIdx = 1;

        while ($cursor->lte($end)) {
            $wEnd = $cursor->copy()->endOfWeek(Carbon::SUNDAY);
            $cumTarget = $dated->filter(fn (ClickUpTask $t) => $t->due_date->lte($wEnd))->count();
            $isPastOrCurrent = $cursor->lte($today);
            $cumActual = $isPastOrCurrent
                ? $dated->filter(fn (ClickUpTask $t) => $t->status === 'complete' && $t->due_date->lte($wEnd))->count()
                : null;
            $cumWeighted = $isPastOrCurrent
                ? $dated->filter(fn (ClickUpTask $t) => $t->status === 'complete')->count()
                    + ($dated->filter(fn (ClickUpTask $t) => $t->status === 'in progress')->count() * 0.5)
                : null;

            $points[] = [
                'week' => $cursor->format('d M'),
                'weekCode' => 'W' . $weekIdx,
                'targetCum' => $cumTarget,
                'targetPct' => round(($cumTarget / $totalDated) * 100, 1),
                'realisasiCum' => $cumActual,
                'realisasiPct' => $cumActual !== null ? round(($cumActual / $totalDated) * 100, 1) : null,
                'progresPct' => $cumWeighted !== null ? round(($cumWeighted / $totalDated) * 100, 1) : null,
                'isCurrentWeek' => $today->between($cursor, $wEnd),
            ];

            $cursor->addWeek();
            $weekIdx++;
        }

        return $points;
    }
}
