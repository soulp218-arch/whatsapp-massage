<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Services\QuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function __construct(private readonly QuotaService $quota)
    {
    }

    public function stats(Request $request): JsonResponse
    {
        $user = $request->user();
        $settings = WhatsappSetting::current();

        $clientQuery = Client::query();
        $logQuery = WhatsappLog::query();

        if (! $user->isSuperAdmin()) {
            $clientQuery->where('user_id', $user->id);
            $logQuery->where('user_id', $user->id);
        }

        $totalClients = (clone $clientQuery)->count();
        $activeClients = (clone $clientQuery)->where('status', 'active')->count();
        $inactiveClients = max(0, $totalClients - $activeClients);

        $sentLive = (clone $logQuery)->where('status', 'sent')->count();
        $simulated = (clone $logQuery)->where('status', 'simulated')->count();
        $failed = (clone $logQuery)->where('status', 'failed')->count();
        $totalMessages = $sentLive + $simulated + $failed;
        $deliveredCount = $sentLive + $simulated;

        $successRate = $totalMessages > 0
            ? (int) round(($deliveredCount / $totalMessages) * 100)
            : 100;

        $dailyTrend = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $daySent = (clone $logQuery)
                ->whereDate('created_at', $date)
                ->whereIn('status', ['sent', 'simulated'])
                ->count();
            $dayFailed = (clone $logQuery)
                ->whereDate('created_at', $date)
                ->where('status', 'failed')
                ->count();

            $dailyTrend[] = [
                'label' => $date->format('D'),
                'date' => $date->toDateString(),
                'sent' => $daySent,
                'failed' => $dayFailed,
            ];
        }

        return response()->json([
            'total_clients' => $totalClients,
            'active_clients' => $activeClients,
            'inactive_clients' => $inactiveClients,
            'total_messages' => $totalMessages,
            'sent_messages' => $deliveredCount,
            'sent_live' => $sentLive,
            'simulated_messages' => $simulated,
            'failed_messages' => $failed,
            'success_rate' => $successRate,
            'provider' => $settings->provider,
            'subscription' => $this->quota->summary($user),
            'daily_trend' => $dailyTrend,
            'recent_logs' => (clone $logQuery)->latest()->limit(6)->get(),
        ]);
    }
}
