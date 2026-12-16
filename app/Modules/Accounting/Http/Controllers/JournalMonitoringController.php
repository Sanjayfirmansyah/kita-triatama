<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Services\W131JournalClient;
use RuntimeException;
use Throwable;

class JournalMonitoringController extends Controller
{
    public function __invoke(Request $request, W131JournalClient $client): Response
    {
        $query = $request->validate([
            'customer_id' => ['nullable', 'integer', 'min:1'],
            'vendor_id' => ['nullable', 'integer', 'min:1'],
            'branch_id' => ['nullable', 'integer', 'min:1'],
            'invoice_no' => ['nullable', 'string', 'max:100'],
            'journal_type' => ['nullable', 'string', 'max:100'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', ...($request->filled('date_from') ? ['after_or_equal:date_from'] : [])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $page = (int) ($query['page'] ?? 1);
        unset($query['page']);
        $filters = array_filter($query);
        foreach (['customer_id', 'vendor_id', 'branch_id'] as $field) {
            if (isset($filters[$field])) {
                $filters[$field] = (int) $filters[$field];
            }
        }
        $journals = null;
        $journalTypes = [];

        try {
            $payload = $client->journals($filters, $page);
            $journalTypes = $payload['journal_types'] ?? [];
            $actualPage = $payload['page'];
            $journals = [
                'data' => array_map($this->presentJournal(...), $payload['data']),
                'current_page' => $actualPage,
                'last_page' => $payload['last_page'],
                'prev_page_url' => $actualPage > 1 ? route('accounting.monitoring.journals', $filters + ['page' => $actualPage - 1]) : null,
                'next_page_url' => $actualPage < $payload['last_page'] ? route('accounting.monitoring.journals', $filters + ['page' => $actualPage + 1]) : null,
            ];
        } catch (ConnectionException|RequestException|RuntimeException) {
            // The unavailable state is distinct from a successful search with no results.
        }

        return Inertia::render('modules/accounting/monitoring/journals', [
            'journals' => $journals,
            'filters' => $filters,
            'journalTypes' => $journalTypes,
            'canPostJournals' => $this->canWriteJournals($request),
        ]);
    }

    public function parties(Request $request, W131JournalClient $client): JsonResponse
    {
        $query = $request->validate([
            'type' => ['required', 'in:customer,vendor,branch'],
            'q' => ['nullable', 'string', 'max:100'],
            'id' => ['nullable', 'integer', 'min:1'],
        ]);

        try {
            $data = $client->parties($query['type'], $query['q'] ?? '', $query['id'] ?? null);

            return response()->json(['data' => $data])->header('Cache-Control', 'no-store');
        } catch (ConnectionException|RequestException|RuntimeException) {
            return response()->json(['message' => 'Daftar dari W131 belum bisa dimuat.'], 502);
        }
    }

    public function show(Request $request, int $journal, W131JournalClient $client): JsonResponse
    {
        try {
            $detail = $client->detail($journal);
            $detail['editable'] = ($detail['editable'] ?? false)
                && $this->canWriteJournals($request);

            return response()->json(['data' => $detail])->header('Cache-Control', 'no-store');
        } catch (RequestException $exception) {
            return $this->upstreamError($exception);
        } catch (ConnectionException|RuntimeException) {
            return response()->json(['message' => 'Detail jurnal W131 belum bisa dimuat.'], 502);
        }
    }

    public function accounts(Request $request, int $journal, W131JournalClient $client): JsonResponse
    {
        $query = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'id' => ['nullable', 'integer', 'min:1'],
        ]);

        try {
            return response()->json(['data' => $client->accounts($journal, $query['q'] ?? '', $query['id'] ?? null)])
                ->header('Cache-Control', 'no-store');
        } catch (RequestException $exception) {
            return $this->upstreamError($exception);
        } catch (ConnectionException|RuntimeException) {
            return response()->json(['message' => 'Master COA W131 belum bisa dimuat.'], 502);
        }
    }

    public function update(Request $request, int $journal, W131JournalClient $client): JsonResponse
    {
        $amount = ['required', 'string', 'regex:/\A\d{1,46}(?:\.\d{1,4})?\z/'];
        $data = $request->validate([
            'revision' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
            'lines' => ['required', 'array', 'list', 'min:2', 'max:1000'],
            'lines.*' => ['required', 'array:id,coa_id,debit,credit'],
            'lines.*.id' => ['nullable', 'integer', 'min:1', 'distinct'],
            'lines.*.coa_id' => ['required', 'integer', 'min:1'],
            'lines.*.debit' => $amount,
            'lines.*.credit' => $amount,
        ]);

        try {
            $result = $client->update($journal, $data);
        } catch (RequestException $exception) {
            return $this->upstreamError($exception);
        } catch (ConnectionException|RuntimeException) {
            return response()->json(['message' => 'Penyimpanan ke W131 belum dapat dikonfirmasi. Muat ulang detail jurnal.'], 502);
        }

        if ($result['changed_line_ids'] !== []) {
            $this->logJournalAction($request, 'w131_journal_updated', [
                'w131_journal_id' => $journal,
                'w131_line_ids' => $result['changed_line_ids'],
                'w131_added_line_ids' => $result['added_line_ids'] ?? [],
                'w131_removed_line_ids' => $result['removed_line_ids'] ?? [],
            ]);
        }

        return response()->json(['data' => $result['data']])->header('Cache-Control', 'no-store');
    }

    public function postBatch(Request $request, W131JournalClient $client): JsonResponse
    {
        $data = $request->validate([
            'journals' => ['required', 'array', 'list', 'max:100'],
            'journals.*' => ['required', 'array:id,revision'],
            'journals.*.id' => ['required', 'integer', 'min:1', 'distinct'],
            'journals.*.revision' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
        ]);

        try {
            $result = $client->postBatch($data['journals']);
        } catch (RequestException $exception) {
            return $this->upstreamError($exception);
        } catch (ConnectionException|RuntimeException) {
            return response()->json(['message' => 'Posting ke W131 belum dapat dikonfirmasi. Muat ulang daftar jurnal.'], 502);
        }

        if ($result['posted_ids'] !== []) {
            $this->logJournalAction($request, 'w131_journals_posted', [
                'w131_journal_ids' => $result['posted_ids'],
                'date_posting' => $result['posting_date'],
            ]);
        }

        return response()->json(['data' => $result])->header('Cache-Control', 'no-store');
    }

    private function canWriteJournals(Request $request): bool
    {
        return $request->user()->can('accounting.journals.manage')
            && filled(config('services.w131.journals_write_token'));
    }

    private function logJournalAction(Request $request, string $event, array $properties): void
    {
        try {
            activity('accounting')->causedBy($request->user())->withProperties($properties)->log($event);
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    private function upstreamError(RequestException $exception): JsonResponse
    {
        $status = $exception->response->status();
        if (in_array($status, [404, 409, 422], true)) {
            $message = $exception->response->json('message');
            if (is_string($message)) {
                return response()->json(['message' => $message], $status);
            }
        }

        return response()->json(['message' => 'Permintaan ke W131 gagal. Muat ulang data jurnal.'], 502);
    }

    private function presentJournal(array $journal): array
    {
        $debit = '0';
        $credit = '0';
        foreach ($journal['acc_journal_lines'] ?? [] as $line) {
            $debit = bcadd($debit, $line['debet'] ?? '0', 4);
            $credit = bcadd($credit, $line['credit'] ?? '0', 4);
        }

        return [
            'id' => $journal['id'],
            'company' => $journal['company'] ?? null,
            'branch' => $journal['branch'] ?? null,
            'number' => $journal['code'],
            'date' => $journal['date'],
            'name' => $journal['name'] ?? null,
            'status' => $journal['status'],
            'revision' => $journal['revision'] ?? null,
            'debit' => $debit,
            'credit' => $credit,
        ];
    }
}
