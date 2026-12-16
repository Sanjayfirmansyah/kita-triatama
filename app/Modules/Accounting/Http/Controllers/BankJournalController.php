<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Services\W131JournalClient;
use RuntimeException;
use Throwable;

class BankJournalController extends Controller
{
    private const PARTY = 'regex:/\A(?:vendor|customer|branch):[1-9]\d*\z/';

    public function index(Request $request, W131JournalClient $client): Response
    {
        try {
            $options = $client->bankOptions();
        } catch (ConnectionException|RequestException|RuntimeException) {
            $options = null;
        }

        return Inertia::render('modules/accounting/bank/index', [
            'options' => $options,
            'canCreate' => $request->user()->can('accounting.journals.manage')
                && filled(config('services.w131.journals_write_token')),
            'requestId' => (string) Str::uuid(),
            'today' => now('Asia/Jakarta')->toDateString(),
        ]);
    }

    public function accounts(Request $request, W131JournalClient $client): JsonResponse
    {
        $input = $request->validate([
            'bank_id' => ['required', 'integer', 'min:1'],
            'q' => ['nullable', 'string', 'max:100'],
            'id' => ['nullable', 'integer', 'min:1'],
        ]);

        return $this->respond(fn () => $client->bankAccounts($input['bank_id'], $input['q'] ?? '', $input['id'] ?? null));
    }

    public function destinations(Request $request, W131JournalClient $client): JsonResponse
    {
        $input = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'id' => ['nullable', 'string', self::PARTY],
        ]);

        return $this->respond(fn () => $client->bankDestinations($input['q'] ?? '', $input['id'] ?? null));
    }

    public function store(Request $request, W131JournalClient $client): JsonResponse
    {
        $amount = ['required', 'string', 'regex:/\A\d{1,46}(?:\.\d{1,4})?\z/'];
        $input = $request->validate([
            'request_id' => ['required', 'uuid'],
            'side' => ['required', 'in:D,C'],
            'bank_id' => ['required', 'integer', 'min:1'],
            'bank_coa_id' => ['required', 'integer', 'min:1'],
            'branch_id' => ['required', 'integer', 'min:1'],
            'date' => ['required', 'date_format:Y-m-d'],
            'division' => ['required', 'string', 'max:100'],
            'destination' => ['required', 'string', self::PARTY],
            'description' => ['required', 'string', 'max:2000'],
            'bank_amount' => $amount,
            'lines' => ['required', 'array', 'list', 'max:100'],
            'lines.*' => ['required', 'array:coa_id,side,amount'],
            'lines.*.coa_id' => ['required', 'integer', 'min:1'],
            'lines.*.side' => ['required', 'in:D,C'],
            'lines.*.amount' => $amount,
        ]);

        return $this->respond(function () use ($request, $client, $input) {
            $journal = $client->storeBankJournal($input);
            if ($journal['created']) {
                try {
                    activity('accounting')->causedBy($request->user())->withProperties([
                        'w131_journal_id' => $journal['id'],
                        'w131_bank_id' => $input['bank_id'],
                    ])->log('w131_bank_journal_created');
                } catch (Throwable $error) {
                    report($error);
                }
            }

            return $journal + ['nextRequestId' => (string) Str::uuid()];
        });
    }

    private function respond(callable $action): JsonResponse
    {
        try {
            return response()->json(['data' => $action()])->header('Cache-Control', 'no-store');
        } catch (RequestException $error) {
            $status = $error->response->status();
            $message = $error->response->json('message');
            if (in_array($status, [404, 409, 422], true) && is_string($message)) {
                return response()->json(['message' => $message], $status);
            }
        } catch (ConnectionException|RuntimeException) {
            // A failed connection cannot confirm the outcome of a submitted transaction.
        }

        return response()->json(['message' => 'Permintaan ke W131 belum bisa dikonfirmasi. Coba lagi.'], 502);
    }
}
