<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserApiConnection;
use App\Models\WhatsappSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UserApiConnectionController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $conn = UserApiConnection::firstOrCreate(
            ['user_id' => $user->id],
            ['mode' => 'platform', 'whatsapp_provider' => 'meta_cloud', 'sms_provider' => 'none']
        );
        $master = WhatsappSetting::current();

        return response()->json([
            'data' => $this->formatConnection($conn, $master),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'mode' => ['required', Rule::in(['platform', 'custom'])],
            'whatsapp_provider' => ['nullable', Rule::in(['meta_cloud', 'msg91', 'custom'])],
            'meta_phone_number_id' => ['nullable', 'string', 'max:100'],
            'meta_waba_id' => ['nullable', 'string', 'max:100'],
            'meta_access_token' => ['nullable', 'string', 'max:2000'],
            'meta_business_name' => ['nullable', 'string', 'max:255'],
            'meta_display_phone' => ['nullable', 'string', 'max:40'],
            'custom_api_url' => ['nullable', 'url', 'max:500'],
            'custom_api_token' => ['nullable', 'string', 'max:2000'],
            'sms_provider' => ['nullable', Rule::in(['none', 'fast2sms', 'twilio', 'msg91'])],
            'sms_api_key' => ['nullable', 'string', 'max:2000'],
            'sms_sender_id' => ['nullable', 'string', 'max:30'],
        ]);

        $conn = UserApiConnection::firstOrCreate(['user_id' => $user->id]);
        $data = collect($validated)->except(['meta_access_token', 'custom_api_token', 'sms_api_key'])->toArray();

        if (! empty($validated['meta_access_token'])) {
            $data['meta_access_token'] = $validated['meta_access_token'];
            $data['meta_connected_at'] = now();
        }
        if (! empty($validated['custom_api_token'])) {
            $data['custom_api_token'] = $validated['custom_api_token'];
        }
        if (! empty($validated['sms_api_key'])) {
            $data['sms_api_key'] = $validated['sms_api_key'];
        }

        $conn->update($data);
        $master = WhatsappSetting::current();

        return response()->json([
            'message' => 'API connection settings saved.',
            'data' => $this->formatConnection($conn->fresh(), $master),
        ]);
    }

    /**
     * 1-Click Meta Embedded Signup OAuth code exchange (works for both Customer and Super Admin).
     */
    public function embeddedSignupCallback(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:2000'],
            'phone_number_id' => ['nullable', 'string', 'max:100'],
            'waba_id' => ['nullable', 'string', 'max:100'],
            'scope' => ['nullable', Rule::in(['customer', 'admin'])],
        ]);

        $master = WhatsappSetting::current();
        if (empty($master->meta_app_id) || empty($master->meta_app_secret)) {
            return response()->json([
                'message' => 'Meta App ID & App Secret are not configured in Super Admin Master Settings yet.',
            ], 422);
        }

        // Exchange OAuth code for Business Token via Meta Graph API
        $tokenRes = Http::get('https://graph.facebook.com/v21.0/oauth/access_token', [
            'client_id' => $master->meta_app_id,
            'client_secret' => $master->meta_app_secret,
            'code' => $validated['code'],
        ]);

        if (! $tokenRes->successful() || empty($tokenRes->json('access_token'))) {
            return response()->json([
                'message' => $tokenRes->json('error.message') ?? 'Meta OAuth token exchange failed.',
            ], 422);
        }

        $accessToken = $tokenRes->json('access_token');
        $wabaId = $validated['waba_id'] ?? null;
        $phoneNumberId = $validated['phone_number_id'] ?? null;
        $businessName = 'WhatsApp Business Account';
        $displayPhone = null;

        // Fetch display phone & verified name if phone_number_id was captured
        if ($phoneNumberId) {
            $phoneRes = Http::withToken($accessToken)
                ->get("https://graph.facebook.com/v21.0/{$phoneNumberId}", [
                    'fields' => 'display_phone_number,verified_name',
                ]);
            if ($phoneRes->successful()) {
                $displayPhone = $phoneRes->json('display_phone_number');
                $businessName = $phoneRes->json('verified_name') ?? $businessName;
            }
        }

        // If Super Admin clicked 1-Click Connect on Master Settings
        if (($validated['scope'] ?? 'customer') === 'admin' && $user->isSuperAdmin()) {
            $master->update([
                'provider' => 'meta_cloud',
                'waba_id' => $wabaId ?? $master->waba_id,
                'phone_number_id' => $phoneNumberId ?? $master->phone_number_id,
                'access_token' => $accessToken,
                'business_name' => $businessName,
                'connected_phone' => $displayPhone,
            ]);

            return response()->json([
                'message' => 'Master WhatsApp Business Account connected in 1 click!',
            ]);
        }

        $conn = UserApiConnection::firstOrCreate(['user_id' => $user->id]);
        $conn->update([
            'mode' => 'custom',
            'whatsapp_provider' => 'meta_cloud',
            'meta_waba_id' => $wabaId ?? $conn->meta_waba_id,
            'meta_phone_number_id' => $phoneNumberId ?? $conn->meta_phone_number_id,
            'meta_access_token' => $accessToken,
            'meta_business_name' => $businessName,
            'meta_display_phone' => $displayPhone,
            'meta_connected_at' => now(),
        ]);

        return response()->json([
            'message' => 'Your WhatsApp Business Account is now connected!',
            'data' => $this->formatConnection($conn->fresh(), $master),
        ]);
    }

    public function disconnectMeta(Request $request): JsonResponse
    {
        $conn = UserApiConnection::firstOrCreate(['user_id' => $request->user()->id]);
        $conn->update([
            'mode' => 'platform',
            'meta_phone_number_id' => null,
            'meta_waba_id' => null,
            'meta_access_token' => null,
            'meta_business_name' => null,
            'meta_display_phone' => null,
            'meta_connected_at' => null,
        ]);

        return response()->json([
            'message' => 'Disconnected your WhatsApp API. Switched back to Platform API.',
            'data' => $this->formatConnection($conn->fresh(), WhatsappSetting::current()),
        ]);
    }

    public function generateDeveloperKey(Request $request): JsonResponse
    {
        $conn = UserApiConnection::firstOrCreate(['user_id' => $request->user()->id]);
        $plainKey = 'wa_live_' . Str::random(40);
        $conn->update(['developer_api_key' => $plainKey]);

        return response()->json([
            'message' => 'New Developer API Key generated.',
            'developer_api_key' => $plainKey,
            'data' => $this->formatConnection($conn->fresh(), WhatsappSetting::current()),
        ]);
    }

    private function formatConnection(UserApiConnection $conn, WhatsappSetting $master): array
    {
        $isMetaConnected = $conn->whatsapp_provider === 'meta_cloud'
            && ! empty($conn->meta_phone_number_id)
            && ! empty($conn->meta_access_token);

        return [
            'mode' => $conn->mode ?? 'platform',
            'whatsapp_provider' => $conn->whatsapp_provider ?? 'meta_cloud',
            'meta_phone_number_id' => $conn->meta_phone_number_id ?? '',
            'meta_waba_id' => $conn->meta_waba_id ?? '',
            'meta_business_name' => $conn->meta_business_name ?? '',
            'meta_display_phone' => $conn->meta_display_phone ?? '',
            'has_meta_token' => ! empty($conn->meta_access_token),
            'is_meta_connected' => $isMetaConnected,
            'meta_connected_at' => $conn->meta_connected_at?->toIso8601String(),
            'custom_api_url' => $conn->custom_api_url ?? '',
            'has_custom_token' => ! empty($conn->custom_api_token),
            'sms_provider' => $conn->sms_provider ?? 'none',
            'sms_sender_id' => $conn->sms_sender_id ?? '',
            'has_sms_key' => ! empty($conn->sms_api_key),
            'developer_api_key_preview' => $conn->developer_api_key
                ? substr($conn->developer_api_key, 0, 12) . '••••••••' . substr($conn->developer_api_key, -4)
                : null,
            'has_developer_key' => ! empty($conn->developer_api_key),
            'embedded_signup' => [
                'ready' => ! empty($master->meta_app_id) && ! empty($master->meta_config_id),
                'meta_app_id' => $master->meta_app_id ?? '',
                'meta_config_id' => $master->meta_config_id ?? '',
            ],
        ];
    }
}
