<?php

namespace Modules\It\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\It\Models\ClickUpSyncLog;
use Modules\It\Models\ClickUpTask;
use Modules\It\Services\ClickUpSyncService;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ManagementDashboardController extends Controller
{
    public function __construct(private readonly ClickUpSyncService $syncService) {}

    public function index(Request $request): Response
    {
        $this->syncService->ensureSeeded($request->user()?->id);

        $horizon = in_array($request->string('horizon')->toString(), ['week', 'month', 'quarter'], true)
            ? $request->string('horizon')->toString()
            : 'week';

        $pillar = $request->string('pillar')->toString() ?: 'ALL';
        $assignee = $request->string('assignee')->toString() ?: 'ALL';

        $data = $this->syncService->buildDashboardPayload($horizon, $pillar, $assignee);

        return Inertia::render('modules/it/management-dashboard', $data);
    }

    public function tasks(Request $request): Response
    {
        $this->syncService->ensureSeeded($request->user()?->id);

        $horizon = in_array($request->string('horizon')->toString(), ['week', 'month', 'quarter'], true)
            ? $request->string('horizon')->toString()
            : 'week';

        $pillar = $request->string('pillar')->toString() ?: 'ALL';
        $assignee = $request->string('assignee')->toString() ?: 'ALL';
        $listId = $request->string('list_id')->toString() ?: '';
        $priority = $request->string('priority')->toString() ?: '';
        $status = $request->string('status')->toString() ?: '';
        $onlyTarget = $request->boolean('target');
        $customTitle = trim($request->string('title')->toString());

        $payload = $this->syncService->buildDashboardPayload($horizon, 'ALL', 'ALL');

        $filtered = collect($payload['allTasks'])->filter(function (array $t) use ($pillar, $assignee, $listId, $priority, $status, $onlyTarget) {
            if ($pillar !== 'ALL' && $t['pillar'] !== $pillar) {
                return false;
            }
            if ($assignee !== 'ALL' && ! in_array($assignee, $t['assignees'], true)) {
                return false;
            }
            if ($listId !== '' && ($t['listId'] ?? '') !== $listId) {
                return false;
            }
            if ($priority !== '' && $t['priority'] !== $priority) {
                return false;
            }
            if ($onlyTarget && empty($t['isInHorizonTarget'])) {
                return false;
            }
            if ($status === 'complete' && $t['status'] !== 'complete') {
                return false;
            }
            if ($status === 'in progress' && $t['status'] !== 'in progress') {
                return false;
            }
            if ($status === 'to do' && $t['status'] !== 'to do') {
                return false;
            }
            if ($status === 'open' && $t['status'] === 'complete') {
                return false;
            }
            if ($status === 'active_or_done' && $t['status'] === 'to do') {
                return false;
            }
            return true;
        })->values();

        $total = $filtered->count();
        $done = $filtered->where('status', 'complete')->count();
        $wip = $filtered->where('status', 'in progress')->count();
        $todo = $filtered->where('status', 'to do')->count();
        $blocked = $filtered->filter(fn (array $t) => ! empty($t['blockerNote']))->count();

        $pageTitle = $customTitle !== ''
            ? $customTitle
            : ($pillar !== 'ALL' ? "Rincian {$pillar}" : 'Rincian Task');

        return Inertia::render('modules/it/management-tasks', [
            'pageTitle' => $pageTitle,
            'horizon' => $horizon,
            'horizonLabel' => $payload['filters']['horizonLabel'],
            'activeFilters' => [
                'pillar' => $pillar,
                'assignee' => $assignee,
                'listId' => $listId,
                'priority' => $priority,
                'status' => $status,
                'onlyTarget' => $onlyTarget,
            ],
            'counts' => [
                'total' => $total,
                'done' => $done,
                'wip' => $wip,
                'todo' => $todo,
                'pending' => $wip + $todo,
                'blocked' => $blocked,
            ],
            'tasks' => $filtered->all(),
        ]);
    }

    public function sync(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'mode' => ['required', 'in:snapshot,api'],
            'api_token' => ['nullable', 'string', 'max:200'],
            'save_token' => ['nullable', 'boolean'],
        ]);

        try {
            if ($validated['mode'] === 'api') {
                $token = trim((string) ($validated['api_token'] ?? ''));
                $log = $this->syncService->syncFromClickUpApi($token ?: null, $request->user()?->id);

                if ($token !== '' && ! empty($validated['save_token'])) {
                    $this->persistClickUpToken($token);
                }

                return back()->with('success', "Sinkronisasi live ClickUp API berhasil ({$log->total_tasks} task & komentar diperbarui).");
            }

            $log = $this->syncService->importSnapshot($request->user()?->id);
            return back()->with('warning', "Mode Snapshot hanya memuat file lokal ({$log->total_tasks} task). Pilih 'Live ClickUp API' dan masukkan API Token untuk tarik komentar terbaru langsung dari ClickUp.");
        } catch (Throwable $e) {
            ClickUpSyncLog::query()->create([
                'source' => $validated['mode'] === 'api' ? 'clickup_api' : 'mcp_snapshot',
                'status' => 'failed',
                'total_tasks' => 0,
                'error_message' => $e->getMessage(),
                'synced_by' => $request->user()?->id,
                'synced_at' => now(),
            ]);

            return back()->with('error', 'Sinkronisasi ClickUp gagal: ' . $e->getMessage());
        }
    }

    private function persistClickUpToken(string $token): void
    {
        $envPath = base_path('.env');
        if (! is_file($envPath) || ! is_writable($envPath)) {
            return;
        }
        $clean = str_replace(["\r", "\n"], '', $token);
        $content = (string) file_get_contents($envPath);
        if (preg_match('/^CLICKUP_API_TOKEN=.*$/m', $content)) {
            $updated = preg_replace('/^CLICKUP_API_TOKEN=.*$/m', 'CLICKUP_API_TOKEN=' . $clean, $content);
        } else {
            $updated = rtrim($content) . PHP_EOL . 'CLICKUP_API_TOKEN=' . $clean . PHP_EOL;
        }
        if ($updated !== null) {
            file_put_contents($envPath, $updated);
        }
    }

    public function updateTaskNotes(Request $request, string $clickupId): RedirectResponse
    {
        $validated = $request->validate([
            'blocker_note' => ['nullable', 'string', 'max:2000'],
            'solution_note' => ['nullable', 'string', 'max:2000'],
        ]);

        $task = ClickUpTask::query()->where('clickup_id', $clickupId)->firstOrFail();
        $task->update([
            'blocker_note' => trim((string) ($validated['blocker_note'] ?? '')) ?: null,
            'solution_note' => trim((string) ($validated['solution_note'] ?? '')) ?: null,
        ]);

        return back()->with('success', "Catatan kendala & solusi untuk {$task->task_code} berhasil disimpan.");
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $this->syncService->ensureSeeded($request->user()?->id);

        $horizon = in_array($request->string('horizon')->toString(), ['week', 'month', 'quarter'], true)
            ? $request->string('horizon')->toString()
            : 'week';
        $pillar = $request->string('pillar')->toString() ?: 'ALL';
        $assignee = $request->string('assignee')->toString() ?: 'ALL';

        $payload = $this->syncService->buildDashboardPayload($horizon, $pillar, $assignee);
        $filename = 'laporan-mingguan-it-digimar-' . now('Asia/Jakarta')->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($payload) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, ['RINGKASAN TARGET VS REALISASI PER TIM', $payload['filters']['horizonLabel']]);
            fputcsv($out, ['Tim', 'Total Task', 'Target Periode', 'Selesai', 'In Progress', 'To Do', 'Target (%)', 'Realisasi (%)', 'Progres Berbobot (%)']);
            foreach ($payload['pillarComparison'] as $p) {
                fputcsv($out, [
                    $p['pillar'],
                    $p['total'],
                    $p['targetCount'],
                    $p['complete'],
                    $p['inProgress'],
                    $p['toDo'],
                    $p['targetPct'] . '%',
                    $p['realisasiPct'] . '%',
                    $p['weightedPct'] . '%',
                ]);
            }

            fputcsv($out, []);
            fputcsv($out, ['DISTRIBUSI LOAD PEKERJAAN PER ORANG']);
            fputcsv($out, ['Nama', 'Divisi', 'Peran', 'Total Task', 'Load (%)', 'Selesai', 'In Progress', 'To Do', 'Urgent/High Open']);
            foreach ($payload['memberLoads'] as $m) {
                fputcsv($out, [
                    $m['name'],
                    $m['division'],
                    $m['roleLabel'],
                    $m['total'],
                    $m['loadPct'] . '%',
                    $m['complete'],
                    $m['inProgress'],
                    $m['toDo'],
                    $m['urgentHigh'],
                ]);
            }

            fputcsv($out, []);
            fputcsv($out, ['DETAIL TASK CLICKUP']);
            fputcsv($out, ['Kode', 'Tim', 'Modul / List', 'Judul Task', 'PIC / Assignee', 'Status', 'Prioritas', 'Due Date', 'Kendala', 'Solusi / Tindak Lanjut', 'Link ClickUp']);
            foreach ($payload['tasks'] as $t) {
                fputcsv($out, [
                    $t['code'],
                    $t['pillar'],
                    $t['listName'],
                    $t['title'],
                    implode(', ', $t['assignees']),
                    $t['status'],
                    $t['priority'],
                    $t['dueDate'] ?? '-',
                    $t['blockerNote'] ?? '-',
                    $t['solutionNote'] ?? '-',
                    $t['url'] ?? '',
                ]);
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
