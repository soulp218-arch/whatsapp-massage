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
        $query = Client::query()->latest();

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('company', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            if (in_array($status, ['active', 'inactive'], true)) {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30', 'unique:clients,phone'],
            'email' => ['nullable', 'email', 'max:255'],
            'company' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $client = Client::create([
            ...$validated,
            'status' => $validated['status'] ?? 'active',
        ]);

        return response()->json([
            'message' => 'Client created successfully',
            'data' => $client,
        ], 201);
    }

    public function update(Request $request, Client $client): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30', Rule::unique('clients', 'phone')->ignore($client->id)],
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

    public function destroy(Client $client): JsonResponse
    {
        $client->delete();

        return response()->json([
            'message' => 'Client deleted successfully',
        ]);
    }

    public function import(Request $request): JsonResponse
    {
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
            return response()->json(['message' => 'CSV file is empty'], 422);
        }

        // Strip UTF-8 BOM from first header cell if present
        $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $header[0]);
        $columns = array_map(fn ($col) => strtolower(trim((string) $col)), $header);

        $imported = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];
        $rowNumber = 1;

        while (($row = fgetcsv($handle)) !== false) {
            $rowNumber++;
            if (count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }

            $assoc = [];
            foreach ($columns as $idx => $col) {
                $assoc[$col] = isset($row[$idx]) ? trim((string) $row[$idx]) : null;
            }

            $name = $assoc['name'] ?? null;
            $phone = $assoc['phone'] ?? ($assoc['whatsapp'] ?? ($assoc['mobile'] ?? null));

            if (empty($name) || empty($phone)) {
                $skipped++;
                $errors[] = "Row {$rowNumber}: name and phone are required.";
                continue;
            }

            $status = in_array(strtolower((string) ($assoc['status'] ?? 'active')), ['active', 'inactive'], true)
                ? strtolower((string) ($assoc['status'] ?? 'active'))
                : 'active';

            $existing = Client::where('phone', $phone)->first();
            $payload = [
                'name' => $name,
                'phone' => $phone,
                'email' => $assoc['email'] ?: null,
                'company' => $assoc['company'] ?: null,
                'notes' => $assoc['notes'] ?: null,
                'status' => $status,
            ];

            if ($existing) {
                $existing->update($payload);
                $updated++;
            } else {
                Client::create($payload);
                $imported++;
            }
        }

        fclose($handle);

        return response()->json([
            'message' => "Import completed: {$imported} added, {$updated} updated, {$skipped} skipped.",
            'imported' => $imported,
            'updated' => $updated,
            'skipped' => $skipped,
            'errors' => array_slice($errors, 0, 10),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = Client::query()->latest();
        if ($status = $request->query('status')) {
            if (in_array($status, ['active', 'inactive'], true)) {
                $query->where('status', $status);
            }
        }

        $clients = $query->get();

        return response()->streamDownload(function () use ($clients) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM for Excel compatibility
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['id', 'name', 'phone', 'email', 'company', 'status', 'notes', 'created_at']);

            foreach ($clients as $client) {
                fputcsv($out, [
                    $client->id,
                    $client->name,
                    $client->phone,
                    $client->email,
                    $client->company,
                    $client->status,
                    $client->notes,
                    $client->created_at?->toDateTimeString(),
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
            fputcsv($out, ['name', 'phone', 'email', 'company', 'status', 'notes']);
            fputcsv($out, ['Rahul Sharma', '919876543210', 'rahul@example.com', 'Sharma Traders', 'active', 'VIP Client']);
            fputcsv($out, ['Priya Verma', '919812345678', 'priya@example.com', 'Verma Studio', 'active', 'Interested in monthly plan']);
            fclose($out);
        }, 'clients-sample.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
