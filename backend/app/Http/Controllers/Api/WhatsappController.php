<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendWhatsappMessageJob;
use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Services\WhatsappService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class WhatsappController extends Controller
{
    public function __construct(private readonly WhatsappService $whatsapp)
    {
    }

    public function sendToClient(Request $request, Client $client): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'template_name' => ['nullable', 'string', 'max:255'],
            'template_lang' => ['nullable', 'string', 'max:20'],
        ]);

        $settings = WhatsappSetting::current();
        $message = trim((string) ($validated['message'] ?? ''));
        if ($message === '') {
            $message = $settings->quick_message ?: 'Hello {{name}}, thanks for connecting with us!';
        }

        $mediaUrl = $validated['media_url'] ?? $settings->quick_media_url;
        $templateName = $validated['template_name'] ?? $settings->default_template_name;
        $templateLang = $validated['template_lang'] ?? $settings->default_template_lang;

        $log = $this->whatsapp->sendToClient(
            $client,
            $message,
            $mediaUrl,
            $templateName,
            $templateLang
        );

        $statusCode = $log->status === 'failed' ? 422 : 200;

        return response()->json([
            'message' => $log->status === 'failed'
                ? ($log->error_message ?: 'Failed to send WhatsApp message')
                : ($log->status === 'simulated' ? 'Test message simulated & logged' : 'WhatsApp message sent!'),
            'data' => $log,
        ], $statusCode);
    }

    public function sendBulk(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_ids' => ['required', 'array', 'min:1'],
            'client_ids.*' => ['integer', 'exists:clients,id'],
            'message' => ['nullable', 'string', 'max:4096'],
            'media_url' => ['nullable', 'url', 'max:1000'],
            'template_name' => ['nullable', 'string', 'max:255'],
            'template_lang' => ['nullable', 'string', 'max:20'],
        ]);

        $settings = WhatsappSetting::current();
        $message = trim((string) ($validated['message'] ?? ''));
        $templateName = isset($validated['template_name']) ? trim((string) $validated['template_name']) : null;
        $templateLang = $validated['template_lang'] ?? ($settings->default_template_lang ?: 'en_US');
        $mediaUrl = $validated['media_url'] ?? null;

        if ($message === '' && empty($templateName)) {
            return response()->json([
                'message' => 'Either message text or a Meta template name is required.',
            ], 422);
        }

        $clients = Client::whereIn('id', $validated['client_ids'])->get();

        // Queue larger batches (>10) so 300+ clients never hit HTTP timeout
        if ($clients->count() > 10) {
            foreach ($clients as $client) {
                SendWhatsappMessageJob::dispatch(
                    $client->id,
                    $message,
                    $mediaUrl,
                    $templateName,
                    $templateLang
                );
            }

            return response()->json([
                'queued' => true,
                'total' => $clients->count(),
                'message' => "Queued {$clients->count()} clients for background delivery. Check Message Logs for live progress.",
            ], 202);
        }

        $sent = 0;
        $failed = 0;
        $logs = [];

        foreach ($clients as $client) {
            $log = $this->whatsapp->sendToClient(
                $client,
                $message,
                $mediaUrl,
                $templateName,
                $templateLang
            );
            $logs[] = $log;
            if ($log->status === 'failed') {
                $failed++;
            } else {
                $sent++;
            }
        }

        return response()->json([
            'queued' => false,
            'message' => "Processed {$clients->count()} clients: {$sent} sent, {$failed} failed.",
            'sent' => $sent,
            'failed' => $failed,
            'logs' => $logs,
        ]);
    }

    public function logs(Request $request): JsonResponse
    {
        $query = WhatsappLog::query()->latest();

        if ($status = $request->query('status')) {
            if (in_array($status, ['sent', 'simulated', 'failed'], true)) {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'data' => $query->limit(100)->get(),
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
            'provider' => ['required', Rule::in(['test', 'meta_cloud', 'custom'])],
            'api_url' => ['nullable', 'url', 'max:500'],
            'phone_number_id' => ['nullable', 'string', 'max:100'],
            'access_token' => ['nullable', 'string', 'max:2000'],
            'default_country_code' => ['required', 'string', 'max:10'],
            'quick_message' => ['required', 'string', 'max:4096'],
            'quick_media_url' => ['nullable', 'url', 'max:1000'],
            'default_template_name' => ['nullable', 'string', 'max:255'],
            'default_template_lang' => ['nullable', 'string', 'max:20'],
        ]);

        $settings = WhatsappSetting::current();
        $data = collect($validated)->except('access_token')->toArray();

        if (! empty($validated['access_token'])) {
            $data['access_token'] = $validated['access_token'];
        }

        $settings->update($data);

        return response()->json([
            'message' => 'WhatsApp settings saved successfully',
            'data' => $this->formatSettings($settings),
        ]);
    }

    private function formatSettings(WhatsappSetting $settings): array
    {
        return [
            'provider' => $settings->provider,
            'api_url' => $settings->api_url ?? '',
            'phone_number_id' => $settings->phone_number_id ?? '',
            'has_token' => ! empty($settings->access_token),
            'default_country_code' => $settings->default_country_code ?? '91',
            'quick_message' => $settings->quick_message ?? '',
            'quick_media_url' => $settings->quick_media_url ?? '',
            'default_template_name' => $settings->default_template_name ?? '',
            'default_template_lang' => $settings->default_template_lang ?? 'en_US',
        ];
    }
}
