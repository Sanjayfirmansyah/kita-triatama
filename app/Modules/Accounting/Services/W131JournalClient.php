<?php

namespace Modules\Accounting\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Http\Client\PendingRequest;
use RuntimeException;

class W131JournalClient
{
    public function journals(array $filters, int $page): array
    {
        $payload = $this->get('/api/v1/journals', $filters + [
            'view' => 'monitoring',
            'page' => $page,
            'limit' => 25,
        ]);

        if (! is_int($payload['page'] ?? null) || ! is_int($payload['last_page'] ?? null)) {
            throw new RuntimeException('W131 journal pagination is unavailable.');
        }

        return $payload;
    }

    public function parties(string $type, string $query = '', ?int $id = null): array
    {
        return $this->get('/api/v1/journals/parties', array_filter([
            'type' => $type,
            'q' => $query,
            'id' => $id,
        ]))['data'];
    }

    public function detail(int $id): array
    {
        return $this->get("/api/v1/journals/{$id}", [])['data'];
    }

    public function accounts(int $journal, string $query, ?int $id): array
    {
        return $this->get("/api/v1/journals/{$journal}/accounts", array_filter(['q' => $query, 'id' => $id]))['data'];
    }

    public function update(int $id, array $data): array
    {
        $payload = $this->request(write: true)->patch("/api/v1/journals/{$id}", $data)->throw()->json();
        if (! is_array($payload['data'] ?? null) || ! is_array($payload['changed_line_ids'] ?? null)) {
            throw new RuntimeException('W131 returned an invalid journal update response.');
        }

        return $payload;
    }

    public function postBatch(array $journals): array
    {
        $result = $this->request(write: true)
            ->post('/api/v1/journals/posting', ['journals' => $journals])
            ->throw()->json('data');
        if (! is_array($result['posted_ids'] ?? null) || ! is_array($result['already_posted_ids'] ?? null)) {
            throw new RuntimeException('W131 returned an invalid journal posting response.');
        }

        return $result;
    }

    public function bankOptions(): array
    {
        $options = $this->get('/api/v1/bank-journals/options', [])['data'];
        if (! is_array($options['banks'] ?? null) || ! is_array($options['branches'] ?? null)) {
            throw new RuntimeException('W131 returned invalid bank options.');
        }

        return $options;
    }

    public function bankAccounts(int $bankId, string $term, ?int $id): array
    {
        return $this->get('/api/v1/bank-journals/accounts', array_filter(['bank_id' => $bankId, 'q' => $term, 'id' => $id]))['data'];
    }

    public function bankDestinations(string $term, ?string $id): array
    {
        return $this->get('/api/v1/bank-journals/destinations', array_filter(['q' => $term, 'id' => $id]))['data'];
    }

    public function storeBankJournal(array $data): array
    {
        $result = $this->request(write: true)->post('/api/v1/bank-journals', $data)->throw()->json('data');
        if (! is_int($result['id'] ?? null) || ! is_string($result['code'] ?? null) || ! is_bool($result['created'] ?? null)) {
            throw new RuntimeException('W131 returned an invalid bank journal response.');
        }

        return $result;
    }

    private function get(string $path, array $query): array
    {
        $payload = $this->request()->get($path, $query)->throw()->json();
        if (! is_array($payload['data'] ?? null)) {
            throw new RuntimeException('W131 returned an invalid journal response.');
        }

        return $payload;
    }

    private function request(bool $write = false): PendingRequest
    {
        $baseUrl = rtrim((string) config('services.w131.base_url'), '/');
        $token = (string) config($write ? 'services.w131.journals_write_token' : 'services.w131.journals_token');
        if ($baseUrl === '' || $token === '') {
            throw new RuntimeException('W131 journal connection is not configured.');
        }

        return Http::baseUrl($baseUrl)->acceptJson()
            ->withToken($token)
            ->withoutRedirecting()
            ->connectTimeout(3)
            ->timeout($write ? 20 : 10);
    }
}
