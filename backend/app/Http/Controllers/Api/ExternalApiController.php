<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\UserApiConnection;
use App\Services\QuotaService;
use App\Services\SmsService;
use App\Services\WhatsappService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ExternalApiController extends Controller
{
    public function __construct(
        private readonly WhatsappService $whatsapp,
        private readonly SmsService $sms,
        private readonly QuotaService $quota
    ) {
    }

    /**
     * Public Developer API endpoint: POST /api/v1/send
     * Auth via Header: X-API-Key: wa_live_... OR Authorization: Bearer wa_live_...
     */
    public function send(Request $request): JsonResponse
    {
        $apiKey = $request->header('X-API-Key') ?: $request->bearerToken();
        if (! $apiKey) {
            return response()->json(['message' => 'Missing API key.'], 401);
        }

        $conn = UserApiConnection::where('developer_api_key', $apiKey)->with('user')->first();
        if (! $conn || ! $conn->user) {
            return response()->json(['message' => 'Invalid API key.'], 401);
        }

        $user = $conn->user;
        if ($error = $this->quota->validateSend($user, 1)) {
            return response()->json(['message' => $error], 422);
        }

        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'name' => ['nullable', 'string', 'max:255'],
            'message' => ['required', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'channel' => ['nullable', Rule::in(['whatsapp', 'sms'])],
        ]);

        $phone = $this->whatsapp->normalizePhone($validated['phone']);
        if ($phone === '') {
            return response()->json(['message' => 'Invalid phone number.'], 422);
        }

        $client = Client::firstOrCreate(
            ['user_id' => $user->id, 'phone' => $phone],
            ['name' => $validated['name'] ?? $phone, 'status' => 'active']
        );

        $channel = $validated['channel'] ?? 'whatsapp';
        $log = $channel === 'sms'
            ? $this->sms->sendToClient($client, $validated['message'])
            : $this->whatsapp->sendToClient($client, $validated['message'], $validated['media_url'] ?? null);

        if (in_array($log->status, ['sent', 'simulated'], true)) {
            $this->quota->consume($user, 1);
        }

        return response()->json([
            'status' => $log->status,
            'channel' => $log->channel,
            'phone' => $log->phone,
            'log_id' => $log->id,
            'error' => $log->error_message,
        ], $log->status === 'failed' ? 422 : 200);
    }
}
