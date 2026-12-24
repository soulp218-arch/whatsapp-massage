<?php

namespace App\Services;

use App\Models\Client;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use Illuminate\Support\Facades\Http;
use Throwable;

class SmsService
{
    private function resolveSettingsForClient(Client $client): WhatsappSetting
    {
        $master = WhatsappSetting::current();
        $conn = $client->user?->apiConnection;
        if (! $conn || $conn->mode !== 'custom' || $conn->sms_provider === 'none' || empty($conn->sms_api_key)) {
            return $master;
        }

        $effective = $master->replicate();
        $effective->sms_provider = $conn->sms_provider;
        $effective->sms_api_key = $conn->sms_api_key;
        $effective->sms_sender_id = $conn->sms_sender_id ?: $master->sms_sender_id;

        return $effective;
    }

    public function sendToClient(Client $client, string $rawMessage): WhatsappLog
    {
        $settings = $this->resolveSettingsForClient($client);
        $digits = preg_replace('/\D+/', '', $client->phone) ?? '';
        if (str_starts_with($digits, '0')) {
            $digits = ltrim($digits, '0');
        }
        $countryCode = preg_replace('/\D+/', '', $settings->default_country_code ?? '91') ?? '91';
        $e164 = (strlen($digits) === 10 && $countryCode !== '') ? "{$countryCode}{$digits}" : $digits;

        $message = str_replace(
            ['{{name}}', '{{company}}', '{{phone}}', '{{email}}'],
            [$client->name, $client->company ?? '', $client->phone, $client->email ?? ''],
            $rawMessage
        );

        $logData = [
            'user_id' => $client->user_id,
            'client_id' => $client->id,
            'client_name' => $client->name,
            'channel' => 'sms',
            'phone' => $e164,
            'message_type' => 'sms',
            'message' => $message,
            'media_url' => null,
            'provider' => $settings->sms_provider ?? 'test',
        ];

        $provider = $settings->sms_provider ?? 'test';

        if ($provider === 'disabled') {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'SMS channel is disabled in API Settings.',
            ]);
        }

        if ($provider === 'test') {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'simulated',
                'response_payload' => json_encode([
                    'simulated' => true,
                    'channel' => 'sms',
                    'to' => $e164,
                    'note' => 'SMS Test Mode active. Configure Fast2SMS, Twilio, or Custom SMS API in Settings for live SMS.',
                ]),
            ]);
        }

        try {
            if ($provider === 'fast2sms') {
                return $this->sendViaFast2Sms($settings, $digits, $message, $logData);
            }

            if ($provider === 'twilio') {
                return $this->sendViaTwilio($settings, $e164, $message, $logData);
            }

            if ($provider === 'msg91') {
                return $this->sendViaMsg91($settings, $e164, $digits, $countryCode, $client->name, $message, $logData);
            }

            if ($provider === 'custom_sms') {
                return $this->sendViaCustomSms($settings, $e164, $message, $logData);
            }

            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => "Unsupported SMS provider: {$provider}",
            ]);
        } catch (Throwable $e) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => $e->getMessage(),
            ]);
        }
    }

    private function sendViaFast2Sms(
        WhatsappSetting $settings,
        string $digits,
        string $message,
        array $logData
    ): WhatsappLog {
        if (empty($settings->sms_api_key)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'Fast2SMS requires an API Key in API Settings.',
            ]);
        }

        // Fast2SMS expects 10-digit Indian mobile number
        $localNumber = strlen($digits) > 10 ? substr($digits, -10) : $digits;

        $response = Http::withHeaders([
            'authorization' => $settings->sms_api_key,
        ])
            ->acceptJson()
            ->timeout(20)
            ->post($settings->sms_api_url ?: 'https://www.fast2sms.com/dev/bulkV2', [
                'route' => 'q',
                'message' => $message,
                'numbers' => $localNumber,
            ]);

        if ($response->successful() && ($response->json('return') !== false)) {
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
            'error_message' => $response->json('message.0') ?? $response->json('message') ?? "HTTP {$response->status()}",
        ]);
    }

    private function sendViaTwilio(
        WhatsappSetting $settings,
        string $e164,
        string $message,
        array $logData
    ): WhatsappLog {
        if (empty($settings->sms_api_url) || empty($settings->sms_api_key) || empty($settings->sms_sender_id)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'Twilio requires API URL, Auth Token (SID:Token), and Sender Phone Number.',
            ]);
        }

        $headers = [];
        if (str_contains($settings->sms_api_key, ':')) {
            $headers['Authorization'] = 'Basic ' . base64_encode($settings->sms_api_key);
        } else {
            $headers['Authorization'] = 'Bearer ' . $settings->sms_api_key;
        }

        $response = Http::withHeaders($headers)
            ->asForm()
            ->timeout(20)
            ->post($settings->sms_api_url, [
                'From' => $settings->sms_sender_id,
                'To' => '+' . ltrim($e164, '+'),
                'Body' => $message,
            ]);

        if ($response->successful()) {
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

    private function sendViaMsg91(
        WhatsappSetting $settings,
        string $e164,
        string $digits,
        string $countryCode,
        string $clientName,
        string $message,
        array $logData
    ): WhatsappLog {
        if (empty($settings->sms_api_key)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'MSG91 requires an Authkey in API Settings.',
            ]);
        }

        $url = trim((string) $settings->sms_api_url) ?: 'https://control.msg91.com/api/v5/flow';
        $localNumber = strlen($digits) > 10 ? substr($digits, -10) : $digits;
        $country = $countryCode !== '' ? $countryCode : '91';

        if (str_contains($url, 'sendhttp.php')) {
            $response = Http::timeout(20)->get($url, [
                'authkey' => $settings->sms_api_key,
                'mobiles' => $e164,
                'message' => $message,
                'sender' => $settings->sms_sender_id ?: 'MSGIND',
                'route' => '4',
                'country' => $country,
            ]);
        } elseif (str_contains($url, 'v2/sendsms')) {
            $response = Http::withHeaders([
                'authkey' => $settings->sms_api_key,
            ])
                ->acceptJson()
                ->timeout(20)
                ->post($url, [
                    'sender' => $settings->sms_sender_id ?: 'MSGIND',
                    'route' => '4',
                    'country' => $country,
                    'sms' => [
                        [
                            'message' => $message,
                            'to' => [$localNumber],
                        ],
                    ],
                ]);
        } else {
            if (empty($settings->sms_sender_id)) {
                return WhatsappLog::create([
                    ...$logData,
                    'status' => 'failed',
                    'error_message' => 'MSG91 Flow API v5 requires your Flow Template ID in the Sender ID / Template ID field.',
                ]);
            }

            $response = Http::withHeaders([
                'authkey' => $settings->sms_api_key,
            ])
                ->acceptJson()
                ->timeout(20)
                ->post($url, [
                    'template_id' => $settings->sms_sender_id,
                    'short_url' => '0',
                    'recipients' => [
                        [
                            'mobiles' => $e164,
                            'message' => $message,
                            'var1' => $message,
                            'name' => $clientName,
                        ],
                    ],
                ]);
        }

        $isMsg91Error = strtolower((string) $response->json('type')) === 'error';

        if ($response->successful() && ! $isMsg91Error) {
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

    private function sendViaCustomSms(
        WhatsappSetting $settings,
        string $e164,
        string $message,
        array $logData
    ): WhatsappLog {
        if (empty($settings->sms_api_url)) {
            return WhatsappLog::create([
                ...$logData,
                'status' => 'failed',
                'error_message' => 'Custom SMS API requires an API URL in API Settings.',
            ]);
        }

        $request = Http::acceptJson()->timeout(20);
        if (! empty($settings->sms_api_key)) {
            $request = $request->withToken($settings->sms_api_key);
        }

        $response = $request->post($settings->sms_api_url, [
            'phone' => $e164,
            'to' => $e164,
            'message' => $message,
            'sender_id' => $settings->sms_sender_id,
        ]);

        if ($response->successful()) {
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
}
