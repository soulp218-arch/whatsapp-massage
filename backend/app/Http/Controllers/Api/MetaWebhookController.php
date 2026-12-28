<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\User;
use App\Models\UserApiConnection;
use App\Models\WhatsappMessage;
use App\Models\WhatsappSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class MetaWebhookController extends Controller
{
    /**
     * Meta Webhook Verification (GET /api/webhooks/meta)
     */
    public function verify(Request $request): Response
    {
        $mode = $request->query('hub_mode') ?? $request->query('hub.mode');
        $token = $request->query('hub_verify_token') ?? $request->query('hub.verify_token');
        $challenge = $request->query('hub_challenge') ?? $request->query('hub.challenge');

        $expected = WhatsappSetting::current()->webhook_verify_token ?: 'wa_client_verify_2026';

        if ($mode === 'subscribe' && hash_equals((string) $expected, (string) $token)) {
            return response((string) $challenge, 200)->header('Content-Type', 'text/plain');
        }

        return response('Forbidden', 403);
    }

    /**
     * Meta Webhook Receiver (POST /api/webhooks/meta)
     */
    public function receive(Request $request): JsonResponse
    {
        $payload = $request->all();
        $entries = $payload['entry'] ?? [];

        foreach ($entries as $entry) {
            foreach ($entry['changes'] ?? [] as $change) {
                $value = $change['value'] ?? [];
                $phoneNumberId = $value['metadata']['phone_number_id'] ?? null;
                $ownerUserId = $this->resolveOwnerUserId($phoneNumberId);

                // 1. Handle Incoming Customer Messages
                $contacts = collect($value['contacts'] ?? [])->keyBy('wa_id');
                foreach ($value['messages'] ?? [] as $msg) {
                    $wamid = $msg['id'] ?? null;
                    if ($wamid && WhatsappMessage::where('wamid', $wamid)->exists()) {
                        continue;
                    }

                    $from = preg_replace('/\D+/', '', (string) ($msg['from'] ?? '')) ?? '';
                    if ($from === '') {
                        continue;
                    }

                    $profileName = $contacts->get($from)['profile']['name']
                        ?? $contacts->get($msg['from'] ?? '')['profile']['name']
                        ?? null;

                    [$type, $body] = $this->extractMessageBody($msg);

                    // Match existing client under owner (or fallback to any matching client)
                    $client = Client::where('phone', $from)
                        ->when($ownerUserId, fn ($q) => $q->where('user_id', $ownerUserId))
                        ->first();

                    if (! $client && strlen($from) > 10) {
                        $local10 = substr($from, -10);
                        $client = Client::where('phone', $local10)
                            ->when($ownerUserId, fn ($q) => $q->where('user_id', $ownerUserId))
                            ->first();
                    }

                    $resolvedUserId = $client?->user_id ?? $ownerUserId;

                    WhatsappMessage::create([
                        'user_id' => $resolvedUserId,
                        'client_id' => $client?->id,
                        'phone' => $from,
                        'contact_name' => $client?->name ?? $profileName ?? $from,
                        'direction' => 'inbound',
                        'message_type' => $type,
                        'body' => $body,
                        'wamid' => $wamid,
                        'status' => 'received',
                        'is_read' => false,
                        'raw_payload' => json_encode($msg),
                    ]);
                }

                // 2. Handle Delivery / Read Status Updates
                foreach ($value['statuses'] ?? [] as $st) {
                    $wamid = $st['id'] ?? null;
                    $status = $st['status'] ?? null;
                    if ($wamid && in_array($status, ['sent', 'delivered', 'read', 'failed'], true)) {
                        WhatsappMessage::where('wamid', $wamid)->update(['status' => $status]);
                    }
                }
            }
        }

        return response()->json(['status' => 'ok']);
    }

    private function resolveOwnerUserId(?string $phoneNumberId): ?int
    {
        if ($phoneNumberId) {
            $conn = UserApiConnection::where('meta_phone_number_id', $phoneNumberId)
                ->where('mode', 'custom')
                ->first();
            if ($conn) {
                return $conn->user_id;
            }
        }

        return User::where('role', 'super_admin')->value('id');
    }

    private function extractMessageBody(array $msg): array
    {
        $type = (string) ($msg['type'] ?? 'text');

        return match ($type) {
            'text' => ['text', (string) ($msg['text']['body'] ?? '')],
            'button' => ['text', (string) ($msg['button']['text'] ?? '[Button Reply]')],
            'interactive' => [
                'text',
                (string) (
                    $msg['interactive']['button_reply']['title']
                    ?? $msg['interactive']['list_reply']['title']
                    ?? '[Interactive Reply]'
                ),
            ],
            'image' => ['image', (string) ($msg['image']['caption'] ?? '[Image received]')],
            'video' => ['video', (string) ($msg['video']['caption'] ?? '[Video received]')],
            'document' => ['document', (string) ($msg['document']['filename'] ?? '[Document received]')],
            'audio' => ['audio', '[Voice / Audio message]'],
            default => [$type, "[{$type} message]"],
        };
    }
}
