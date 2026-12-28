<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\WhatsappMessage;
use App\Models\WhatsappSetting;
use App\Services\QuotaService;
use App\Services\WhatsappService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LiveChatController extends Controller
{
    public function __construct(
        private readonly WhatsappService $whatsapp,
        private readonly QuotaService $quota
    ) {
    }

    public function conversations(Request $request): JsonResponse
    {
        $user = $request->user();

        $baseQuery = WhatsappMessage::where('user_id', $user->id);

        if ($search = trim((string) $request->query('search', ''))) {
            $baseQuery->where(function ($q) use ($search) {
                $q->where('contact_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('body', 'like', "%{$search}%");
            });
        }

        $latestIds = (clone $baseQuery)
            ->select(DB::raw('MAX(id) as max_id'))
            ->groupBy('phone')
            ->pluck('max_id');

        $conversations = WhatsappMessage::whereIn('id', $latestIds)
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        $unreadMap = WhatsappMessage::query()
            ->where('user_id', $user->id)
            ->where('direction', 'inbound')
            ->where('is_read', false)
            ->select('phone', DB::raw('COUNT(*) as unread_count'))
            ->groupBy('phone')
            ->pluck('unread_count', 'phone');

        $items = $conversations->map(fn (WhatsappMessage $msg) => [
            'phone' => $msg->phone,
            'contact_name' => $msg->contact_name ?: $msg->phone,
            'client_id' => $msg->client_id,
            'last_message' => $msg->body,
            'last_direction' => $msg->direction,
            'last_status' => $msg->status,
            'last_at' => $msg->created_at?->toIso8601String(),
            'unread_count' => (int) ($unreadMap[$msg->phone] ?? 0),
        ]);

        $settings = WhatsappSetting::current();

        return response()->json([
            'data' => $items,
            'webhook' => [
                'verify_token' => $settings->webhook_verify_token ?: 'wa_client_verify_2026',
            ],
        ]);
    }

    public function messages(Request $request, string $phone): JsonResponse
    {
        $user = $request->user();
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        $query = WhatsappMessage::where('user_id', $user->id)->where('phone', $digits);

        // Mark inbound messages as read when opened
        (clone $query)
            ->where('direction', 'inbound')
            ->where('is_read', false)
            ->update(['is_read' => true]);

        $messages = $query->orderBy('id')->limit(200)->get();

        return response()->json([
            'data' => $messages,
        ]);
    }

    public function send(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'message' => ['required', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'contact_name' => ['nullable', 'string', 'max:255'],
        ]);

        if ($quotaError = $this->quota->validateSend($user, 1)) {
            return response()->json(['message' => $quotaError], 402);
        }

        $digits = $this->whatsapp->normalizePhone($validated['phone']);
        $client = Client::where('user_id', $user->id)
            ->where(function ($q) use ($digits) {
                $q->where('phone', $digits);
                if (strlen($digits) > 10) {
                    $q->orWhere('phone', substr($digits, -10));
                }
            })
            ->first();

        if (! $client) {
            $client = Client::create([
                'user_id' => $user->id,
                'name' => $validated['contact_name'] ?? $digits,
                'phone' => $digits,
                'status' => 'active',
            ]);
        }

        $log = $this->whatsapp->sendToClient(
            $client->load('user.apiConnection'),
            $validated['message'],
            $validated['media_url'] ?? null
        );

        if ($log->status === 'failed') {
            return response()->json([
                'message' => $log->error_message ?: 'Failed to send reply.',
            ], 422);
        }

        $this->quota->consume($user, 1);

        $latestMessage = WhatsappMessage::where('phone', $log->phone)
            ->where('direction', 'outbound')
            ->latest('id')
            ->first();

        return response()->json([
            'message' => 'Reply sent!',
            'data' => $latestMessage,
            'subscription' => $this->quota->summary($user),
        ]);
    }
}
