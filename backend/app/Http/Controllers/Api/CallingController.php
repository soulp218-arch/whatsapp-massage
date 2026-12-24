<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CallingLead;
use App\Models\CallingLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CallingController extends Controller
{
    public const STATUSES = [
        'pending',
        'connected',
        'not_answered',
        'busy',
        'callback',
        'interested',
        'not_interested',
    ];

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $isSuperAdmin = $user->role === 'super_admin';

        $baseQuery = CallingLead::query();
        if (! $isSuperAdmin) {
            $baseQuery->where('user_id', $user->id);
        } elseif ($request->filled('user_id')) {
            $baseQuery->where('user_id', $request->integer('user_id'));
        }

        $statusCounts = (clone $baseQuery)
            ->select('call_status', DB::raw('COUNT(*) as total'))
            ->groupBy('call_status')
            ->pluck('total', 'call_status')
            ->toArray();

        $stats = ['all' => array_sum($statusCounts)];
        foreach (self::STATUSES as $status) {
            $stats[$status] = (int) ($statusCounts[$status] ?? 0);
        }

        $query = (clone $baseQuery)->with(['user:id,name,email']);

        if ($request->filled('call_status') && $request->string('call_status')->toString() !== 'all') {
            $query->where('call_status', $request->string('call_status')->toString());
        }

        if ($request->filled('search')) {
            $search = '%' . $request->string('search')->toString() . '%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
                    ->orWhere('phone', 'like', $search)
                    ->orWhere('email', 'like', $search)
                    ->orWhere('admin_note', 'like', $search);
            });
        }

        $perPage = min(max($request->integer('per_page', 25), 1), 200);
        $leads = $query->orderByDesc('updated_at')->orderByDesc('id')->paginate($perPage);

        $selectedCustomer = null;
        if ($isSuperAdmin && $request->filled('user_id')) {
            $selectedCustomer = User::select('id', 'name', 'email', 'phone')
                ->find($request->integer('user_id'));
        }

        return response()->json([
            'data' => $leads,
            'stats' => $stats,
            'selected_customer' => $selectedCustomer,
        ]);
    }

    public function accounts(Request $request): JsonResponse
    {
        $query = User::where('role', 'customer')
            ->withCount([
                'callingLeads as total_leads',
                'callingLeads as pending_leads' => fn ($q) => $q->where('call_status', 'pending'),
                'callingLeads as connected_leads' => fn ($q) => $q->where('call_status', 'connected'),
                'callingLeads as not_answered_leads' => fn ($q) => $q->where('call_status', 'not_answered'),
                'callingLeads as callback_leads' => fn ($q) => $q->where('call_status', 'callback'),
                'callingLeads as interested_leads' => fn ($q) => $q->where('call_status', 'interested'),
            ])
            ->withMax('callingLeads as last_called_at', 'last_called_at')
            ->orderByDesc('total_leads')
            ->orderBy('name');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $perPage = min(max($request->integer('per_page', 25), 1), 100);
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

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'call_status' => ['nullable', Rule::in(self::STATUSES)],
            'admin_note' => ['nullable', 'string', 'max:2000'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $targetUserId = ($user->role === 'super_admin' && ! empty($validated['user_id']))
            ? (int) $validated['user_id']
            : $user->id;

        $phone = $this->normalizePhone($validated['phone']);
        if ($phone === '') {
            return response()->json(['message' => 'Valid phone number is required.'], 422);
        }

        $lead = CallingLead::updateOrCreate(
            ['user_id' => $targetUserId, 'phone' => $phone],
            [
                'name' => trim($validated['name']),
                'email' => ! empty($validated['email']) ? trim($validated['email']) : null,
                'call_status' => $validated['call_status'] ?? 'pending',
                'admin_note' => $validated['admin_note'] ?? null,
            ]
        );

        return response()->json([
            'message' => 'Calling lead saved successfully.',
            'data' => $lead->load('user:id,name,email'),
        ], 201);
    }

    public function import(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'leads' => ['required', 'array', 'min:1', 'max:5000'],
            'leads.*.name' => ['required', 'string', 'max:255'],
            'leads.*.phone' => ['required', 'string', 'max:30'],
            'leads.*.email' => ['nullable', 'string', 'max:255'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $targetUserId = ($user->role === 'super_admin' && ! empty($validated['user_id']))
            ? (int) $validated['user_id']
            : $user->id;

        $imported = 0;
        $skipped = 0;

        foreach ($validated['leads'] as $row) {
            $phone = $this->normalizePhone((string) $row['phone']);
            $name = trim((string) $row['name']);

            if ($phone === '' || $name === '') {
                $skipped++;
                continue;
            }

            $email = ! empty($row['email']) && filter_var(trim((string) $row['email']), FILTER_VALIDATE_EMAIL)
                ? trim((string) $row['email'])
                : null;

            $existing = CallingLead::where('user_id', $targetUserId)
                ->where('phone', $phone)
                ->first();

            if ($existing) {
                $existing->update([
                    'name' => $name,
                    'email' => $email ?? $existing->email,
                ]);
            } else {
                CallingLead::create([
                    'user_id' => $targetUserId,
                    'name' => $name,
                    'phone' => $phone,
                    'email' => $email,
                    'call_status' => 'pending',
                ]);
            }

            $imported++;
        }

        return response()->json([
            'message' => "Imported {$imported} calling leads" . ($skipped > 0 ? " ({$skipped} skipped)" : '') . '.',
            'imported' => $imported,
            'skipped' => $skipped,
        ]);
    }

    public function update(Request $request, CallingLead $lead): JsonResponse
    {
        $user = $request->user();
        $this->authorizeLead($user, $lead);

        $validated = $request->validate([
            'call_status' => ['required', Rule::in(self::STATUSES)],
            'admin_note' => ['nullable', 'string', 'max:2000'],
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $payload = [
            'call_status' => $validated['call_status'],
            'admin_note' => $validated['admin_note'] ?? null,
            'called_by' => $user->name,
            'last_called_at' => now(),
        ];

        if (isset($validated['name'])) {
            $payload['name'] = trim($validated['name']);
        }
        if (isset($validated['phone'])) {
            $normalized = $this->normalizePhone($validated['phone']);
            if ($normalized !== '') {
                $payload['phone'] = $normalized;
            }
        }
        if (array_key_exists('email', $validated)) {
            $payload['email'] = $validated['email'] ? trim($validated['email']) : null;
        }

        $lead->update($payload);

        CallingLog::create([
            'calling_lead_id' => $lead->id,
            'user_id' => $user->id,
            'updated_by_name' => $user->name,
            'status' => $lead->call_status,
            'note' => $lead->admin_note,
        ]);

        return response()->json([
            'message' => 'Call status & note updated.',
            'data' => $lead->fresh('user:id,name,email'),
        ]);
    }

    public function history(Request $request, CallingLead $lead): JsonResponse
    {
        $this->authorizeLead($request->user(), $lead);

        return response()->json([
            'data' => $lead->logs()->latest()->get(),
        ]);
    }

    public function destroy(Request $request, CallingLead $lead): JsonResponse
    {
        $this->authorizeLead($request->user(), $lead);
        $lead->delete();

        return response()->json(['message' => 'Calling lead deleted.']);
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $query = CallingLead::whereIn('id', $validated['ids']);
        if ($user->role !== 'super_admin') {
            $query->where('user_id', $user->id);
        }

        $deleted = $query->delete();

        return response()->json([
            'message' => "Deleted {$deleted} calling lead(s).",
            'deleted' => $deleted,
        ]);
    }

    private function authorizeLead(User $user, CallingLead $lead): void
    {
        if ($user->role !== 'super_admin' && $lead->user_id !== $user->id) {
            abort(403, 'Unauthorized access to this calling lead.');
        }
    }

    private function normalizePhone(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        if (strlen($digits) === 10) {
            return '91' . $digits;
        }
        return $digits;
    }
}
