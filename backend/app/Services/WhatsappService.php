<?php

namespace App\Services;

use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappMessage;
use App\Models\WhatsappSetting;
use Illuminate\Support\Facades\Http;
use Throwable;

class WhatsappService
{
    public function __construct(private readonly SmsService $smsService)
    {
    }

    private function resolveSettingsForClient(Client $client): WhatsappSetting
    {
        $master = WhatsappSetting::current();
        $conn = $client->user?->apiConnection;
        if (! $conn || $conn->mode !== 'custom') {
            return $master;
        }

        $effective = $master->replicate();
        if ($conn->whatsapp_provider === 'meta_cloud' && ! empty($conn->meta_phone_number_id) && ! empty($conn->meta_access_token)) {
            $effective->provider = 'meta_cloud';
            $effective->phone_number_id = $conn->meta_phone_number_id;
            $effective->waba_id = $conn->meta_waba_id;
            $effective->access_token = $conn->meta_access_token;
        } elseif ($conn->whatsapp_provider === 'custom' && ! empty($conn->custom_api_url)) {
            $effective->provider = 'custom';
            $effective->api_url = $conn->custom_api_url;
            $effective->access_token = $conn->custom_api_token;
        } elseif ($conn->whatsapp_provider === 'msg91' && ! empty($conn->custom_api_token)) {
            $effective->provider = 'msg91';
            $effective->access_token = $conn->custom_api_token;
        }

        return $effective;
    }

    public function normalizePhone(string $phone, string $defaultCountryCode = '91'): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (str_starts_with($digits, '0')) {
            $digits = ltrim($digits, '0');
        }

        // Prepend default country code for local 10-digit numbers
        if (strlen($digits) === 10 && $defaultCountryCode !== '') {
            $digits = preg_replace('/\D+/', '', $defaultCountryCode) . $digits;
        }

        return $digits;
    }

    public function renderTemplate(string $template, Client $client): string
    {
        return str_replace(
            ['{{name}}', '{{company}}', '{{phone}}', '{{email}}'],
            [$client->name, $client->company ?? '', $client->phone, $client->email ?? ''],
            $template
        );
    }

    public function sendToClient(
        Client $client,
        string $rawMessage,
        ?string $mediaUrl = null,
        ?string $templateName = null,
        ?string $templateLang = null,
        bool $sendBodyParam = true
    ): WhatsappLog {
        $settings = $this->resolveSettingsForClient($client);
        $phone = $this->normalizePhone($client->phone, $settings->default_country_code ?? '91');
        $message = $this->renderTemplate($rawMessage, $client);
        $mediaUrl = $mediaUrl ? trim($mediaUrl) : null;
        $templateName = $templateName ? trim($templateName) : null;
        $templateLang = $templateLang ? trim($templateLang) : ($settings->default_template_lang ?: 'en_US');

        $type = $templateName ? 'template' : ($mediaUrl ? 'image' : 'text');

        $logData = [
            'user_id' => $client->user_id,
            'client_id' => $client->id,
            'client_name' => $client->name,
            'channel' => 'whatsapp',
            'phone' => $phone,
            'message_type' => $type,
            'message' => $templateName ? "[Template: {$templateName}] {$message}" : $message,
            'media_url' => $mediaUrl,
            'provider' => $settings->provider,
        ];

        if ($settings->provider === 'test' || empty($settings->provider)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'WhatsApp API is not configured. Connect Meta Cloud API, MSG91, or Custom API in Master API Settings.',
            ]);
        }

        try {
            $log = null;
            if ($settings->provider === 'meta_cloud') {
                $log = $this->sendViaMetaCloud(
                    $settings,
                    $client,
                    $phone,
                    $message,
                    $mediaUrl,
                    $type,
                    $templateName,
                    $templateLang,
                    $logData,
                    $sendBodyParam
                );
            } elseif ($settings->provider === 'msg91') {
                $log = $this->sendViaMsg91WhatsApp(
                    $settings,
                    $client,
                    $phone,
                    $message,
                    $mediaUrl,
                    $type,
                    $templateName,
                    $templateLang,
                    $logData,
                    $sendBodyParam
                );
            } elseif ($settings->provider === 'custom') {
                $log = $this->sendViaCustomApi($settings, $phone, $message, $mediaUrl, $type, $logData);
            } else {
                $log = WhatsappLog::create([
                    ...$logData,
                    'status' => 'failed',
                    'error_message' => "Unsupported provider: {$settings->provider}",
                ]);
            }
        } catch (Throwable $e) {
            $log = WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => $e->getMessage(),
            ]);
        }

        // Auto-fallback to Normal SMS if WhatsApp failed and fallback is enabled
        if ($log->status === 'failed' && $settings->sms_auto_fallback && $settings->sms_provider !== 'disabled') {
            $this->smsService->sendToClient($client, $rawMessage);
        }

        return $log;
    }

    private function sendViaMetaCloud(
        WhatsappSetting $settings,
        Client $client,
        string $phone,
        string $message,
        ?string $mediaUrl,
        string $type,
        ?string $templateName,
        string $templateLang,
        array $logData,
        bool $sendBodyParam = true
    ): WhatsappLog {
        if (empty($settings->phone_number_id) || empty($settings->access_token)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'Meta Cloud API requires Phone Number ID and Access Token in WhatsApp Settings.',
            ]);
        }

        $baseUrl = rtrim($settings->api_url ?: 'https://graph.facebook.com/v21.0', '/');
        $endpoint = "{$baseUrl}/{$settings->phone_number_id}/messages";

        $payload = [
            'messaging_product' => 'whatsapp',
            'recipient_type' => 'individual',
            'to' => $phone,
            'type' => $type,
        ];

        $imagePayload = null;
        if ($mediaUrl) {
            $localPath = $this->resolveLocalMediaPath($mediaUrl);
            if ($localPath !== null) {
                [$mediaId, $uploadError] = $this->uploadMediaToMeta($baseUrl, $settings->phone_number_id, $settings->access_token, $localPath);
                if (! $mediaId) {
                    return WhatsappLog::create([
                        ...$logData,
                        'status' => 'failed',
                        'error_message' => $uploadError ?: 'Failed to upload local image to Meta Cloud API.',
                    ]);
                }
                $imagePayload = ['id' => $mediaId];
            } else {
                $imagePayload = ['link' => $mediaUrl];
            }
        }

        if ($type === 'template' && $templateName) {
            $components = [];
            if ($imagePayload) {
                $components[] = [
                    'type' => 'header',
                    'parameters' => [
                        ['type' => 'image', 'image' => $imagePayload],
                    ],
                ];
            }
            // Pass client name as {{1}} body parameter when template expects a body variable
            if ($sendBodyParam && $message !== '' && $templateName !== 'hello_world') {
                $components[] = [
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => $client->name],
                    ],
                ];
            }

            $payload['template'] = [
                'name' => $templateName,
                'language' => ['code' => $templateLang],
                ...($components ? ['components' => $components] : []),
            ];
        } elseif ($type === 'image' && $imagePayload) {
            $payload['image'] = [
                ...$imagePayload,
                'caption' => $message,
            ];
        } else {
            $payload['text'] = [
                'preview_url' => true,
                'body' => $message,
            ];
        }

        $response = Http::withToken($settings->access_token)
            ->acceptJson()
            ->timeout(20)
            ->post($endpoint, $payload);

        if ($response->successful()) {
            $wamid = $response->json('messages.0.id');
            WhatsappMessage::create([
                'user_id' => $client->user_id,
                'client_id' => $client->id,
                'phone' => $phone,
                'contact_name' => $client->name,
                'direction' => 'outbound',
                'message_type' => $type,
                'body' => $logData['message'],
                'media_url' => $mediaUrl,
                'wamid' => $wamid,
                'status' => 'sent',
                'is_read' => true,
            ]);

            return WhatsappLog::create([
                ...$logData,
                'status' => 'sent',
                'response_payload' => $response->body(),
            ]);
        }

        return WhatsappLog::create([
            ...$logData,
            'status' => 'failed',
            'response_payload' => $response->body(),
            'error_message' => $response->json('error.message') ?? "HTTP {$response->status()}",
        ]);
    }

    private function resolveLocalMediaPath(string $mediaUrl): ?string
    {
        $path = parse_url($mediaUrl, PHP_URL_PATH);
        if (! is_string($path) || ! preg_match('#/(?:storage|api)/media/([A-Za-z0-9._-]+)$#', $path, $matches)) {
            return null;
        }

        $fullPath = storage_path('app/public/media/' . $matches[1]);
        return is_file($fullPath) ? $fullPath : null;
    }

    /**
     * @return array{0: ?string, 1: ?string} [mediaId, errorMessage]
     */
    private function uploadMediaToMeta(string $baseUrl, string $phoneNumberId, string $accessToken, string $filePath): array
    {
        $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
        $mimeMap = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'gif' => 'image/gif',
            'mp4' => 'video/mp4',
            'pdf' => 'application/pdf',
        ];
        $mime = $mimeMap[$ext] ?? 'application/octet-stream';

        $contents = @file_get_contents($filePath);
        if ($contents === false) {
            return [null, 'Could not read local media file from disk.'];
        }

        $res = Http::withToken($accessToken)
            ->timeout(60)
            ->attach('file', $contents, basename($filePath), ['Content-Type' => $mime])
            ->post("{$baseUrl}/{$phoneNumberId}/media", [
                'messaging_product' => 'whatsapp',
                'type' => $mime,
            ]);

        if ($res->successful() && $res->json('id')) {
            return [(string) $res->json('id'), null];
        }

        $err = $res->json('error.message') ?? "Meta media upload failed (HTTP {$res->status()})";
        return [null, $err];
    }

    private function sendViaCustomApi(
        WhatsappSetting $settings,
        string $phone,
        string $message,
        ?string $mediaUrl,
        string $type,
        array $logData
    ): WhatsappLog {
        if (empty($settings->api_url)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'Custom Client API requires an API URL in WhatsApp Settings.',
            ]);
        }

        $request = Http::acceptJson()->timeout(20);
        if (! empty($settings->access_token)) {
            $request = $request->withToken($settings->access_token);
        }

        $response = $request->post($settings->api_url, [
            'phone' => $phone,
            'to' => $phone,
            'type' => $type,
            'message' => $message,
            'media_url' => $mediaUrl,
        ]);

        if ($response->successful()) {
            $wamid = $response->json('messages.0.id');
            WhatsappMessage::create([
                'user_id' => $client->user_id,
                'client_id' => $client->id,
                'phone' => $phone,
                'contact_name' => $client->name,
                'direction' => 'outbound',
                'message_type' => $type,
                'body' => $logData['message'],
                'media_url' => $mediaUrl,
                'wamid' => $wamid,
                'status' => 'sent',
                'is_read' => true,
            ]);

            return WhatsappLog::create([
                ...$logData,
                'status' => 'sent',
                'response_payload' => $response->body(),
            ]);
        }

        return WhatsappLog::create([
            ...$logData,
            'status' => 'failed',
            'response_payload' => $response->body(),
            'error_message' => $response->json('message') ?? "HTTP {$response->status()}",
        ]);
    }

    private function sendViaMsg91WhatsApp(
        WhatsappSetting $settings,
        Client $client,
        string $phone,
        string $message,
        ?string $mediaUrl,
        string $type,
        ?string $templateName,
        string $templateLang,
        array $logData,
        bool $sendBodyParam = true
    ): WhatsappLog {
        if (empty($settings->phone_number_id) || empty($settings->access_token)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'MSG91 WhatsApp requires Integrated Number and Authkey in API Settings.',
            ]);
        }

        $endpoint = trim((string) $settings->api_url)
            ?: 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/';

        if ($type === 'template' && $templateName) {
            $components = [];
            if ($mediaUrl) {
                $components['header_1'] = [
                    'type' => 'image',
                    'value' => $mediaUrl,
                ];
            }
            if ($message !== '' && $templateName !== 'hello_world') {
                $components['body_1'] = [
                    'type' => 'text',
                    'value' => $client->name,
                ];
            }

            $payload = [
                'integrated_number' => $settings->phone_number_id,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $templateName,
                        'language' => [
                            'code' => $templateLang,
                            'policy' => 'deterministic',
                        ],
                        'to_and_components' => [
                            [
                                'to' => [$phone],
                                'components' => $components,
                            ],
                        ],
                    ],
                ],
            ];
        } elseif ($type === 'image' && $mediaUrl) {
            $payload = [
                'integrated_number' => $settings->phone_number_id,
                'recipient_number' => $phone,
                'to' => $phone,
                'content_type' => 'image',
                'attachment_url' => $mediaUrl,
                'caption' => $message,
            ];
        } else {
            $payload = [
                'integrated_number' => $settings->phone_number_id,
                'recipient_number' => $phone,
                'to' => $phone,
                'content_type' => 'text',
                'text' => $message,
            ];
        }

        $response = Http::withHeaders([
            'authkey' => $settings->access_token,
        ])
            ->acceptJson()
            ->timeout(20)
            ->post($endpoint, $payload);

        $isMsg91Error = strtolower((string) $response->json('status')) === 'fail'
            || strtolower((string) $response->json('type')) === 'error';

        if ($response->successful() && ! $isMsg91Error) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'sent',
                'response_payload' => $response->body(),
            ]);
        }

        $errorsField = $response->json('errors');
        $errorMessage = is_string($errorsField)
            ? $errorsField
            : ($response->json('errors.0.message')
                ?? $response->json('message')
                ?? "HTTP {$response->status()}");

        return WhatsappLog::create([
            ...$logData,
            'status' => 'failed',
            'response_payload' => $response->body(),
            'error_message' => $errorMessage,
        ]);
    }
}
