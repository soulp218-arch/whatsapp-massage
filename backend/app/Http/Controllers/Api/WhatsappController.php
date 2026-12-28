<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendWhatsappMessageJob;
use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Services\QuotaService;
use App\Services\SmsService;
use App\Services\WhatsappService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;

class WhatsappController extends Controller
{
    public function __construct(
        private readonly WhatsappService $whatsapp,
        private readonly SmsService $sms,
        private readonly QuotaService $quota,
    ) {
    }

    public function sendToClient(Request $request, Client $client): JsonResponse
    {
        $user = $request->user();
        if (! $user->isSuperAdmin() && $client->user_id !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        if ($quotaError = $this->quota->validateSend($user, 1)) {
            return response()->json(['message' => $quotaError], 402);
        }
        $validated = $request->validate([
            'channel' => ['nullable', Rule::in(['whatsapp', 'sms'])],
            'message' => ['nullable', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'template_name' => ['nullable', 'string', 'max:255'],
            'template_lang' => ['nullable', 'string', 'max:20'],
            'template_has_var' => ['nullable', 'boolean'],
        ]);

        $settings = WhatsappSetting::current();
        $channel = $validated['channel'] ?? 'whatsapp';
        $message = trim((string) ($validated['message'] ?? ''));
        if ($message === '') {
            $message = $settings->quick_message ?: 'Hello {{name}}, thanks for connecting with us!';
        }

        if ($channel === 'sms') {
            $log = $this->sms->sendToClient($client, $message);
            if ($log->status !== 'failed') {
                $this->quota->consume($user, 1);
            }
            $statusCode = $log->status === 'failed' ? 422 : 200;

            return response()->json([
                'message' => $log->status === 'failed'
                    ? ($log->error_message ?: 'Failed to send SMS')
                    : ($log->status === 'simulated' ? 'Test SMS simulated & logged' : 'Normal SMS sent!'),
                'data' => $log,
                'subscription' => $this->quota->summary($user),
            ], $statusCode);
        }

        $mediaUrl = $validated['media_url'] ?? $settings->quick_media_url;
        $templateName = array_key_exists('template_name', $validated)
            ? $validated['template_name']
            : $settings->default_template_name;
        $templateLang = $validated['template_lang'] ?? $settings->default_template_lang;

        $log = $this->whatsapp->sendToClient(
            $client,
            $message,
            $mediaUrl,
            $templateName,
            $templateLang,
            $validated['template_has_var'] ?? true
        );

        if ($log->status !== 'failed') {
            $this->quota->consume($user, 1);
        }

        $statusCode = $log->status === 'failed' ? 422 : 200;

        return response()->json([
            'message' => $log->status === 'failed'
                ? ($log->error_message ?: 'Failed to send WhatsApp message')
                : 'WhatsApp message sent!',
            'data' => $log,
            'subscription' => $this->quota->summary($user),
        ], $statusCode);
    }

    public function sendBulk(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel' => ['nullable', Rule::in(['whatsapp', 'sms'])],
            'client_ids' => ['required', 'array', 'min:1'],
            'client_ids.*' => ['integer', 'exists:clients,id'],
            'message' => ['nullable', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'template_name' => ['nullable', 'string', 'max:255'],
            'template_lang' => ['nullable', 'string', 'max:20'],
            'template_has_var' => ['nullable', 'boolean'],
        ]);

        $settings = WhatsappSetting::current();
        $channel = $validated['channel'] ?? 'whatsapp';
        $message = trim((string) ($validated['message'] ?? ''));
        $templateName = isset($validated['template_name']) ? trim((string) $validated['template_name']) : null;
        $templateLang = $validated['template_lang'] ?? ($settings->default_template_lang ?: 'en_US');
        $mediaUrl = $validated['media_url'] ?? null;

        if ($channel === 'sms' && $message === '') {
            return response()->json([
                'message' => 'Message text is required for SMS.',
            ], 422);
        }

        if ($channel === 'whatsapp' && $message === '' && empty($templateName)) {
            return response()->json([
                'message' => 'Either message text or a Meta template name is required.',
            ], 422);
        }

        $user = $request->user();
        $clientQuery = Client::with('user.apiConnection')->whereIn('id', $validated['client_ids']);
        if (! $user->isSuperAdmin()) {
            $clientQuery->where('user_id', $user->id);
        }
        $clients = $clientQuery->get();

        if ($clients->isEmpty()) {
            return response()->json(['message' => 'No valid clients selected.'], 422);
        }

        if ($quotaError = $this->quota->validateSend($user, $clients->count())) {
            return response()->json(['message' => $quotaError], 402);
        }

        // Queue only very large batches (>100) so 100-client campaigns execute immediately with live error reporting
        if ($clients->count() > 100) {
            $this->quota->consume($user, $clients->count());
            foreach ($clients as $client) {
                SendWhatsappMessageJob::dispatch(
                    $client->id,
                    $message,
                    $mediaUrl,
                    $templateName,
                    $templateLang,
                    $channel,
                    $validated['template_has_var'] ?? true
                );
            }

            return response()->json([
                'queued' => true,
                'total' => $clients->count(),
                'message' => "Queued {$clients->count()} clients for background {$channel} delivery. Check Message Logs for live progress.",
                'subscription' => $this->quota->summary($user),
            ], 202);
        }

        @set_time_limit(300);
        $sent = 0;
        $failed = 0;
        $firstError = null;
        $logs = [];

        $clientsList = $clients->values();
        foreach ($clientsList as $index => $client) {
            if ($index > 0 && ! app()->runningUnitTests()) {
                // Pace sequential requests (0.45s gap) so Meta does not burst-throttle bulk sends
                usleep(450000);
            }

            $log = $channel === 'sms'
                ? $this->sms->sendToClient($client, $message)
                : $this->whatsapp->sendToClient(
                    $client,
                    $message,
                    $mediaUrl,
                    $templateName,
                    $templateLang,
                    $validated['template_has_var'] ?? true
                );

            $logs[] = $log;
            if ($log->status === 'failed') {
                $failed++;
                if ($firstError === null && ! empty($log->error_message)) {
                    $firstError = $log->error_message;
                }
            } else {
                $sent++;
            }
        }

        if ($sent > 0) {
            $this->quota->consume($user, $sent);
        }

        if ($sent === 0 && $failed > 0) {
            return response()->json([
                'queued' => false,
                'message' => "Delivery failed for {$failed} client(s): " . ($firstError ?: 'Unknown API error'),
                'sent' => 0,
                'failed' => $failed,
                'first_error' => $firstError,
                'logs' => $logs,
                'subscription' => $this->quota->summary($user),
            ], 422);
        }

        $summaryMsg = $failed > 0
            ? "Processed {$clients->count()} clients: {$sent} sent, {$failed} failed (" . ($firstError ?: 'see Message Logs') . ').'
            : "Successfully sent to {$sent} client(s)!";

        return response()->json([
            'queued' => false,
            'message' => $summaryMsg,
            'sent' => $sent,
            'failed' => $failed,
            'first_error' => $firstError,
            'logs' => $logs,
            'subscription' => $this->quota->summary($user),
        ]);
    }

    public function logs(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = WhatsappLog::where('user_id', $user->id)->latest();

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

    public function getSettings(): JsonResponse
    {
        $settings = WhatsappSetting::current();

        return response()->json([
            'data' => $this->formatSettings($settings),
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'provider' => ['required', Rule::in(['meta_cloud', 'msg91', 'custom'])],
            'api_url' => ['nullable', 'url', 'max:500'],
            'phone_number_id' => ['nullable', 'string', 'max:100'],
            'meta_app_id' => ['nullable', 'string', 'max:100'],
            'meta_app_secret' => ['nullable', 'string', 'max:500'],
            'meta_config_id' => ['nullable', 'string', 'max:100'],
            'webhook_verify_token' => ['nullable', 'string', 'max:100'],
            'access_token' => ['nullable', 'string', 'max:2000'],
            'default_country_code' => ['required', 'string', 'max:10'],
            'quick_message' => ['required', 'string', 'max:4096'],
            'quick_media_url' => ['nullable', 'url', 'max:1000'],
            'default_template_name' => ['nullable', 'string', 'max:255'],
            'default_template_lang' => ['nullable', 'string', 'max:20'],
            'sms_provider' => ['nullable', Rule::in(['disabled', 'fast2sms', 'twilio', 'msg91', 'custom_sms'])],
            'sms_api_url' => ['nullable', 'url', 'max:500'],
            'sms_api_key' => ['nullable', 'string', 'max:2000'],
            'sms_sender_id' => ['nullable', 'string', 'max:50'],
            'sms_auto_fallback' => ['nullable', 'boolean'],
            'razorpay_key_id' => ['nullable', 'string', 'max:150'],
            'razorpay_key_secret' => ['nullable', 'string', 'max:500'],
        ]);

        $settings = WhatsappSetting::current();
        $data = collect($validated)->except(['access_token', 'meta_app_secret', 'sms_api_key', 'razorpay_key_secret'])->toArray();

        if (! empty($validated['access_token'])) {
            $data['access_token'] = $validated['access_token'];
        }

        if (! empty($validated['meta_app_secret'])) {
            $data['meta_app_secret'] = $validated['meta_app_secret'];
        }

        if (! empty($validated['sms_api_key'])) {
            $data['sms_api_key'] = $validated['sms_api_key'];
        }

        if (! empty($validated['razorpay_key_secret'])) {
            $data['razorpay_key_secret'] = $validated['razorpay_key_secret'];
        }

        $settings->update($data);

        return response()->json([
            'message' => 'API settings saved successfully',
            'data' => $this->formatSettings($settings),
        ]);
    }

    public function metaConnect(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'meta_app_id' => ['nullable', 'string', 'max:100'],
            'meta_config_id' => ['nullable', 'string', 'max:100'],
            'waba_id' => ['required', 'string', 'max:100'],
            'phone_number_id' => ['required', 'string', 'max:100'],
            'access_token' => ['required', 'string', 'max:2000'],
            'business_name' => ['nullable', 'string', 'max:255'],
            'connected_phone' => ['nullable', 'string', 'max:40'],
        ]);

        $settings = WhatsappSetting::current();
        $settings->update([
            'provider' => 'meta_cloud',
            'meta_app_id' => $validated['meta_app_id'] ?? $settings->meta_app_id,
            'meta_config_id' => $validated['meta_config_id'] ?? $settings->meta_config_id,
            'waba_id' => $validated['waba_id'],
            'phone_number_id' => $validated['phone_number_id'],
            'access_token' => $validated['access_token'],
            'business_name' => $validated['business_name'] ?? 'WhatsApp Business Account',
            'connected_phone' => $validated['connected_phone'] ?? null,
        ]);

        return response()->json([
            'message' => 'WhatsApp Business Account connected successfully!',
            'data' => $this->formatSettings($settings),
        ]);
    }

    public function metaDisconnect(): JsonResponse
    {
        $settings = WhatsappSetting::current();
        $settings->update([
            'provider' => 'test',
            'waba_id' => null,
            'phone_number_id' => null,
            'access_token' => null,
            'business_name' => null,
            'connected_phone' => null,
        ]);

        return response()->json([
            'message' => 'WhatsApp Business Account disconnected.',
            'data' => $this->formatSettings($settings),
        ]);
    }

    public function metaTemplates(Request $request): JsonResponse
    {
        $user = $request->user();
        $master = WhatsappSetting::current();
        $conn = $user->apiConnection;

        $wabaId = $master->waba_id;
        $accessToken = $master->access_token;
        $baseUrl = rtrim($master->api_url ?: 'https://graph.facebook.com/v21.0', '/');

        if ($conn && $conn->mode === 'custom' && $conn->whatsapp_provider === 'meta_cloud') {
            $wabaId = $conn->meta_waba_id ?: $wabaId;
            $accessToken = $conn->meta_access_token ?: $accessToken;
        }

        if (empty($wabaId) || empty($accessToken)) {
            return response()->json([
                'data' => [],
                'message' => 'Meta WABA ID or Access Token is not configured.',
            ]);
        }

        $res = Http::withToken($accessToken)
            ->acceptJson()
            ->timeout(15)
            ->get("{$baseUrl}/{$wabaId}/message_templates", [
                'limit' => 100,
            ]);

        if (! $res->successful()) {
            return response()->json([
                'data' => [],
                'message' => $res->json('error.message') ?: 'Failed to fetch Meta templates.',
            ], 422);
        }

        $templates = collect($res->json('data', []))->map(function ($tpl) {
            $components = collect($tpl['components'] ?? []);
            $body = $components->firstWhere('type', 'BODY');
            $header = $components->firstWhere('type', 'HEADER');
            $bodyText = (string) ($body['text'] ?? '');

            return [
                'name' => $tpl['name'] ?? '',
                'language' => $tpl['language'] ?? 'en_US',
                'status' => $tpl['status'] ?? '',
                'category' => $tpl['category'] ?? '',
                'body_text' => $bodyText,
                'has_body_var' => str_contains($bodyText, '{{1}}'),
                'has_header_image' => strtoupper((string) ($header['format'] ?? '')) === 'IMAGE',
            ];
        })->values();

        return response()->json([
            'data' => $templates,
        ]);
    }

    private function formatSettings(WhatsappSetting $settings): array
    {
        return [
            'provider' => $settings->provider,
            'api_url' => $settings->api_url ?? '',
            'phone_number_id' => $settings->phone_number_id ?? '',
            'meta_app_id' => $settings->meta_app_id ?? '',
            'has_meta_app_secret' => ! empty($settings->meta_app_secret),
            'meta_config_id' => $settings->meta_config_id ?? '',
            'webhook_verify_token' => $settings->webhook_verify_token ?? 'wa_client_verify_2026',
            'waba_id' => $settings->waba_id ?? '',
            'business_name' => $settings->business_name ?? '',
            'connected_phone' => $settings->connected_phone ?? '',
            'is_meta_connected' => $settings->provider === 'meta_cloud'
                && ! empty($settings->phone_number_id)
                && ! empty($settings->access_token),
            'has_token' => ! empty($settings->access_token),
            'default_country_code' => $settings->default_country_code ?? '91',
            'quick_message' => $settings->quick_message ?? '',
            'quick_media_url' => $settings->quick_media_url ?? '',
            'default_template_name' => $settings->default_template_name ?? '',
            'default_template_lang' => $settings->default_template_lang ?? 'en_US',
            'sms_provider' => $settings->sms_provider ?? 'test',
            'sms_api_url' => $settings->sms_api_url ?? '',
            'has_sms_key' => ! empty($settings->sms_api_key),
            'sms_sender_id' => $settings->sms_sender_id ?? '',
            'sms_auto_fallback' => (bool) $settings->sms_auto_fallback,
            'razorpay_key_id' => $settings->razorpay_key_id ?? '',
            'has_razorpay_secret' => ! empty($settings->razorpay_key_secret),
        ];
    }
}
