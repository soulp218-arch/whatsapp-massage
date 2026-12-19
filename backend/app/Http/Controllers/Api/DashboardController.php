<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function stats(): JsonResponse
    {
        $settings = WhatsappSetting::current();

        $totalClients = Client::count();
        $activeClients = Client::where('status', 'active')->count();
        $inactiveClients = max(0, $totalClients - $activeClients);

        $sentLive = WhatsappLog::where('status', 'sent')->count();
        $simulated = WhatsappLog::where('status', 'simulated')->count();
        $failed = WhatsappLog::where('status', 'failed')->count();
        $totalMessages = $sentLive + $simulated + $failed;
        $deliveredCount = $sentLive + $simulated;

        $successRate = $totalMessages > 0
            ? (int) round(($deliveredCount / $totalMessages) * 100)
            : 100;

        // Last 7 days trend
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
            'daily_trend' => $dailyTrend,
            'recent_logs' => WhatsappLog::latest()->limit(6)->get(),
        ]);
    }
}
