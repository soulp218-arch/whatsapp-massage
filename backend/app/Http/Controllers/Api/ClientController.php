<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Client::query()
            ->withCount([
                'whatsappLogs as sent_count' => fn ($q) => $q->where('status', 'sent'),
                'whatsappLogs as failed_count' => fn ($q) => $q->where('status', 'failed'),
            ])
            ->latest();

        if (! $user->isSuperAdmin()) {
            $query->where('user_id', $user->id);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            if (in_array($status, ['active', 'inactive'], true)) {
                $query->where('status', $status);
            }
        }

        if ($sendStatus = $request->query('send_status')) {
            if ($sendStatus === 'sent') {
                $query->whereHas('whatsappLogs', fn ($q) => $q->whereIn('status', ['sent', 'simulated']));
            } elseif ($sendStatus === 'not_sent') {
                $query->whereDoesntHave('whatsappLogs', fn ($q) => $q->whereIn('status', ['sent', 'simulated']));
            } elseif ($sendStatus === 'failed') {
                $query->whereHas('whatsappLogs', fn ($q) => $q->where('status', 'failed'));
            }
        }

        if ($request->filled('per_page') && $request->query('per_page') !== 'all') {
            $perPage = min(max($request->integer('per_page', 25), 1), 200);
            $paginator = $query->paginate($perPage);

            return response()->json([
                'data' => $paginator->items(),
                'pagination' => [
                    'current_page' => $paginator->currentPage(),
                    'last_page' => $paginator->lastPage(),
                    'per_page' => $paginator->perPage(),
                    'total' => $paginator->total(),
                    'from' => $paginator->firstItem() ?? 0,
                    'to' => $paginator->lastItem() ?? 0,
                ],
            ]);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => [
                'required',
                'string',
                'max:30',
                Rule::unique('clients', 'phone')->where('user_id', $user->id),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'company' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $client = Client::create([
            ...$validated,
            'user_id' => $user->id,
            'status' => $validated['status'] ?? 'active',
        ]);

        return response()->json([
            'message' => 'Client created successfully',
            'data' => $client,
        ], 201);
    }

    public function update(Request $request, Client $client): JsonResponse
    {
        $user = $request->user();
        if (! $user->isSuperAdmin() && $client->user_id !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => [
                'required',
                'string',
                'max:30',
                Rule::unique('clients', 'phone')->where('user_id', $client->user_id)->ignore($client->id),
            ],
            'email' => ['nullable', 'email', 'max:255'],
            'company' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $client->update($validated);

        return response()->json([
            'message' => 'Client updated successfully',
            'data' => $client,
        ]);
    }

    public function destroy(Request $request, Client $client): JsonResponse
    {
        $user = $request->user();
        if (! $user->isSuperAdmin() && $client->user_id !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $client->delete();

        return response()->json([
            'message' => 'Client deleted successfully',
        ]);
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'all_matching' => ['nullable', 'boolean'],
            'client_ids' => ['required_without:all_matching', 'array'],
            'client_ids.*' => ['integer', 'exists:clients,id'],
            'search' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
            'send_status' => ['nullable', 'string'],
        ]);

        if (! empty($validated['all_matching'])) {
            $query = Client::query();
            if (! $user->isSuperAdmin()) {
                $query->where('user_id', $user->id);
            }
            if ($search = trim((string) ($validated['search'] ?? ''))) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            }
            if (! empty($validated['status']) && in_array($validated['status'], ['active', 'inactive'], true)) {
                $query->where('status', $validated['status']);
            }
            $sendStatus = $validated['send_status'] ?? '';
            if ($sendStatus === 'sent') {
                $query->whereHas('whatsappLogs', fn ($q) => $q->where('status', 'sent'));
            } elseif ($sendStatus === 'not_sent') {
                $query->whereDoesntHave('whatsappLogs', fn ($q) => $q->where('status', 'sent'));
            } elseif ($sendStatus === 'failed') {
                $query->whereHas('whatsappLogs', fn ($q) => $q->where('status', 'failed'));
            }
            $deleted = $query->delete();
        } else {
            $query = Client::whereIn('id', $validated['client_ids'] ?? []);
            if (! $user->isSuperAdmin()) {
                $query->where('user_id', $user->id);
            }
            $deleted = $query->delete();
        }

        return response()->json([
            'message' => "{$deleted} client(s) deleted successfully",
            'deleted' => $deleted,
        ]);
    }

    public function import(Request $request): JsonResponse
    {
        // Support parsed Excel rows sent as JSON { clients: [...] }
        if ($request->has('clients') && is_array($request->input('clients'))) {
            $request->validate([
                'clients' => ['required', 'array', 'min:1'],
            ]);

            return $this->importRows($request->input('clients'), $request->user()->id);
        }

        // Fallback: CSV file upload
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');

        if (! $handle) {
            return response()->json(['message' => 'Unable to read uploaded file'], 422);
        }

        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);
            return response()->json(['message' => 'File is empty'], 422);
        }

        $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $header[0]);
        $columns = array_map(fn ($col) => strtolower(trim((string) $col)), $header);

        $rows = [];
        while (($row = fgetcsv($handle)) !== false) {
            if (count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }
            $assoc = [];
            foreach ($columns as $idx => $col) {
                $assoc[$col] = isset($row[$idx]) ? trim((string) $row[$idx]) : null;
            }
            $rows[] = $assoc;
        }
        fclose($handle);

        return $this->importRows($rows, $request->user()->id);
    }

    private function normalizeImportKey(string $key): string
    {
        $normalized = strtolower(trim($key));
        $normalized = preg_replace('/[*.:_-]+/', ' ', $normalized) ?? $normalized;
        return trim(preg_replace('/\s+/', ' ', $normalized) ?? $normalized);
    }

    private function pickFirstNonEmpty(array $assoc, array $candidates): ?string
    {
        foreach ($candidates as $candidate) {
            if (isset($assoc[$candidate]) && $assoc[$candidate] !== '') {
                return $assoc[$candidate];
            }
        }
        return null;
    }

    private function importRows(array $rows, int $userId): JsonResponse
    {
        $imported = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];
        $clientIds = [];

        foreach ($rows as $index => $rawRow) {
            $rowNumber = $index + 2;
            $assoc = [];
            foreach ($rawRow as $k => $v) {
                $normalizedKey = $this->normalizeImportKey((string) $k);
                $val = is_scalar($v) ? trim((string) $v) : '';
                if ($normalizedKey !== '' && (! isset($assoc[$normalizedKey]) || $assoc[$normalizedKey] === '')) {
                    $assoc[$normalizedKey] = $val;
                }
            }

            $name = $this->pickFirstNonEmpty($assoc, [
                'name',
                'client name',
                'client',
                'full name',
                'customer name',
                'customer',
                'contact name',
                'first name',
                'party name',
                'lead name',
                'person',
                'user name',
                'username',
            ]);

            $phone = $this->pickFirstNonEmpty($assoc, [
                'phone',
                'mobile',
                'mobile number',
                'mobile no',
                'phone number',
                'phone no',
                'whatsapp',
                'whatsapp number',
                'whatsapp no',
                'contact',
                'contact number',
                'contact no',
                'mob',
                'mob no',
                'tel',
                'telephone',
                'number',
                'cell',
                'ph',
                'ph no',
            ]);

            if ($name === null || $phone === null) {
                $skipped++;
                $errors[] = "Row {$rowNumber}: Name and Mobile Number are required.";
                continue;
            }

            $statusVal = strtolower((string) ($assoc['status'] ?? 'active'));
            $status = in_array($statusVal, ['active', 'inactive'], true) ? $statusVal : 'active';

            $email = $this->pickFirstNonEmpty($assoc, [
                'email',
                'e mail',
                'email address',
                'email id',
                'mail',
                'mail id',
            ]);

            $existing = Client::where('user_id', $userId)->where('phone', $phone)->first();
            $payload = [
                'user_id' => $userId,
                'name' => $name,
                'phone' => $phone,
                'email' => ! empty($email) ? $email : null,
                'notes' => ! empty($assoc['notes']) ? $assoc['notes'] : null,
                'status' => $status,
            ];

            if ($existing) {
                $existing->update($payload);
                $clientIds[] = $existing->id;
                $updated++;
            } else {
                $created = Client::create($payload);
                $clientIds[] = $created->id;
                $imported++;
            }
        }

        return response()->json([
            'message' => "Import completed: {$imported} added, {$updated} updated, {$skipped} skipped.",
            'imported' => $imported,
            'updated' => $updated,
            'skipped' => $skipped,
            'client_ids' => array_values(array_unique($clientIds)),
            'errors' => array_slice($errors, 0, 10),
        ]);
    }

    public function resolvePhones(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'phones' => ['required', 'array', 'min:1', 'max:2000'],
            'phones.*' => ['required', 'string', 'max:30'],
        ]);

        $userId = $request->user()->id;
        $clientIds = [];
        $matched = 0;
        $created = 0;

        foreach ($validated['phones'] as $rawPhone) {
            $phone = preg_replace('/[^\d+]/', '', trim($rawPhone)) ?? '';
            $phone = ltrim($phone, '+');
            if (strlen($phone) < 8) {
                continue;
            }

            $client = Client::where('user_id', $userId)
                ->where(function ($q) use ($phone) {
                    $q->where('phone', $phone)
                        ->orWhere('phone', 'like', '%' . substr($phone, -10));
                })
                ->first();

            if ($client) {
                $clientIds[] = $client->id;
                $matched++;
            } else {
                $newClient = Client::create([
                    'user_id' => $userId,
                    'name' => 'Contact ' . substr($phone, -4),
                    'phone' => $phone,
                    'status' => 'active',
                ]);
                $clientIds[] = $newClient->id;
                $created++;
            }
        }

        $clientIds = array_values(array_unique($clientIds));

        return response()->json([
            'message' => count($clientIds) . " recipient(s) selected ({$matched} existing, {$created} new).",
            'client_ids' => $clientIds,
            'matched' => $matched,
            'created' => $created,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $user = $request->user();
        $query = Client::query()->latest();
        if (! $user->isSuperAdmin()) {
            $query->where('user_id', $user->id);
        }
        if ($status = $request->query('status')) {
            if (in_array($status, ['active', 'inactive'], true)) {
                $query->where('status', $status);
            }
        }

        $clients = $query->get();

        return response()->streamDownload(function () use ($clients) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Name', 'Mobile Number']);

            foreach ($clients as $client) {
                fputcsv($out, [
                    $client->name,
                    $client->phone,
                ]);
            }

            fclose($out);
        }, 'clients-' . now()->format('Y-m-d') . '.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function sampleCsv(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Name', 'Mobile Number']);
            fputcsv($out, ['Rahul Sharma', '919876543210']);
            fputcsv($out, ['Priya Verma', '919812345678']);
            fclose($out);
        }, 'clients-sample.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
