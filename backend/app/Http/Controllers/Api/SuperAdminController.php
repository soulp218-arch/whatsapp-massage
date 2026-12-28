<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Models\WhatsappTemplate;
use App\Services\QuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class SuperAdminController extends Controller
{
    public function __construct(private readonly QuotaService $quota)
    {
    }

    public function overview(): JsonResponse
    {
        $settings = WhatsappSetting::current();
        $totalCustomers = User::where('role', 'customer')->count();
        $blockedCustomers = User::where('role', 'customer')->where('is_blocked', true)->count();

        $activeSubs = Subscription::where('status', 'active')
            ->whereHas('user', fn ($q) => $q->where('role', 'customer'))
            ->with('plan:id,is_trial')
            ->get();

        $activeTrials = $activeSubs->filter(fn ($s) => $s->plan?->is_trial)->count();
        $paidSubs = $activeSubs->filter(fn ($s) => ! $s->plan?->is_trial)->count();
        $totalRevenue = Payment::where('status', 'paid')->sum('amount_inr');

        $todayMessages = WhatsappLog::whereDate('created_at', Carbon::today())
            ->whereIn('status', ['sent', 'simulated'])
            ->count();
        $sentLive = WhatsappLog::where('status', 'sent')->count();
        $simulated = WhatsappLog::where('status', 'simulated')->count();
        $failed = WhatsappLog::where('status', 'failed')->count();
        $totalMessages = $sentLive + $simulated + $failed;
        $whatsappCount = WhatsappLog::where('channel', 'whatsapp')->count();
        $smsCount = WhatsappLog::where('channel', 'sms')->count();

        $dailyTrend = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $daySent = WhatsappLog::whereDate('created_at', $date)
                ->whereIn('status', ['sent', 'simulated'])
                ->count();
            $dayFailed = WhatsappLog::whereDate('created_at', $date)
                ->where('status', 'failed')
                ->count();

            $dailyTrend[] = [
                'label' => $date->format('D'),
                'date' => $date->toDateString(),
                'sent' => $daySent,
                'failed' => $dayFailed,
            ];
        }

        $topCustomers = User::where('role', 'customer')
            ->withCount(['clients', 'whatsappLogs'])
            ->orderByDesc('whatsapp_logs_count')
            ->limit(5)
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'clients_count' => $u->clients_count,
                'logs_count' => $u->whatsapp_logs_count,
                'subscription' => $this->quota->summary($u),
            ]);

        return response()->json([
            'total_customers' => $totalCustomers,
            'blocked_customers' => $blockedCustomers,
            'active_trials' => $activeTrials,
            'paid_subscriptions' => $paidSubs,
            'total_revenue_inr' => (int) $totalRevenue,
            'today_messages' => $todayMessages,
            'total_messages' => $totalMessages,
            'total_clients' => Client::count(),
            'total_templates' => WhatsappTemplate::count(),
            'message_breakdown' => [
                'sent_live' => $sentLive,
                'simulated' => $simulated,
                'failed' => $failed,
                'whatsapp' => $whatsappCount,
                'sms' => $smsCount,
            ],
            'api_status' => [
                'whatsapp_provider' => $settings->provider,
                'is_meta_connected' => $settings->provider === 'meta_cloud'
                    && ! empty($settings->phone_number_id)
                    && ! empty($settings->access_token),
                'sms_provider' => $settings->sms_provider ?? 'test',
                'razorpay_configured' => ! empty($settings->razorpay_key_id)
                    && ! empty($settings->razorpay_key_secret),
            ],
            'daily_trend' => $dailyTrend,
            'top_customers' => $topCustomers,
            'recent_logs' => WhatsappLog::with('user:id,name')->latest()->limit(6)->get(),
            'recent_payments' => Payment::with(['user:id,name,email', 'plan:id,name'])
                ->latest()
                ->limit(6)
                ->get(),
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::where('role', 'customer')
            ->withCount(['clients', 'whatsappLogs'])
            ->latest();

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $perPage = min(max($request->integer('per_page', 25), 1), 100);
        $paginator = $query->paginate($perPage);

        $users = collect($paginator->items())->map(function (User $u) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'is_blocked' => (bool) $u->is_blocked,
                'clients_count' => $u->clients_count,
                'logs_count' => $u->whatsapp_logs_count,
                'created_at' => $u->created_at?->toIso8601String(),
                'subscription' => $this->quota->summary($u),
            ];
        });

        return response()->json([
            'data' => $users,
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

    public function toggleBlock(User $user): JsonResponse
    {
        if ($user->isSuperAdmin()) {
            return response()->json(['message' => 'Cannot block a Super Admin.'], 422);
        }

        $user->update(['is_blocked' => ! $user->is_blocked]);

        return response()->json([
            'message' => $user->is_blocked ? "{$user->name} has been blocked." : "{$user->name} has been unblocked.",
            'is_blocked' => (bool) $user->is_blocked,
        ]);
    }

    public function assignPlan(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'plan_id' => ['nullable', 'integer', 'exists:plans,id'],
            'bonus_credits' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);

        if (! empty($validated['plan_id'])) {
            $plan = Plan::findOrFail($validated['plan_id']);
            $this->quota->assignPlan($user, $plan);

            return response()->json([
                'message' => "Assigned {$plan->name} to {$user->name}.",
                'subscription' => $this->quota->summary($user),
            ]);
        }

        if (! empty($validated['bonus_credits'])) {
            $sub = $user->activeSubscription()->first();
            if (! $sub) {
                return response()->json(['message' => 'User has no active subscription. Assign a plan first.'], 422);
            }
            $sub->increment('total_credits', $validated['bonus_credits']);

            return response()->json([
                'message' => "Added {$validated['bonus_credits']} bonus credits to {$user->name}.",
                'subscription' => $this->quota->summary($user),
            ]);
        }

        return response()->json(['message' => 'Provide plan_id or bonus_credits.'], 422);
    }

    public function logs(Request $request): JsonResponse
    {
        $query = WhatsappLog::with('user:id,name,email')->latest();

        if ($userId = $request->query('user_id')) {
            $query->where('user_id', $userId);
        }
        if ($status = $request->query('status')) {
            if (in_array($status, ['sent', 'simulated', 'failed'], true)) {
                $query->where('status', $status);
            }
        }
        if ($channel = $request->query('channel')) {
            if (in_array($channel, ['whatsapp', 'sms'], true)) {
                $query->where('channel', $channel);
            }
        }

        if ($dateRange = $request->query('date_range')) {
            if ($dateRange === 'today') {
                $query->whereDate('created_at', now()->toDateString());
            } elseif ($dateRange === '7days') {
                $query->where('created_at', '>=', now()->subDays(7));
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('client_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%");
            });
        }

        $summary = [
            'total' => (clone $query)->count(),
            'sent' => (clone $query)->where('status', 'sent')->count(),
            'failed' => (clone $query)->where('status', 'failed')->count(),
            'whatsapp' => (clone $query)->where('channel', 'whatsapp')->count(),
            'sms' => (clone $query)->where('channel', 'sms')->count(),
        ];

        $perPage = min(max($request->integer('per_page', 25), 1), 200);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => $paginator->items(),
            'summary' => $summary,
            'customers' => User::where('role', 'customer')->orderBy('name')->get(['id', 'name', 'email']),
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
}
