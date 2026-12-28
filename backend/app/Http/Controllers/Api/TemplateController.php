<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WhatsappSetting;
use App\Models\WhatsappTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;

class TemplateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = WhatsappTemplate::latest();
        if (! $user->isSuperAdmin()) {
            $query->where('user_id', $user->id);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:512',
                'regex:/^[a-z0-9_]+$/',
                Rule::unique('whatsapp_templates', 'name')->where('user_id', $user->id),
            ],
            'category' => ['required', Rule::in(['MARKETING', 'UTILITY', 'AUTHENTICATION'])],
            'language' => ['required', 'string', 'max:20'],
            'variable_type' => ['required', Rule::in(['number', 'name'])],
            'header_type' => ['required', Rule::in(['none', 'text', 'image', 'video', 'document'])],
            'header_text' => ['nullable', 'string', 'max:60'],
            'header_media_url' => ['nullable', 'url', 'max:1000'],
            'is_limited_offer' => ['nullable', 'boolean'],
            'offer_text' => ['nullable', 'string', 'max:60'],
            'body' => ['required', 'string', 'max:1024'],
            'footer' => ['nullable', 'string', 'max:60'],
            'buttons' => ['nullable', 'array', 'max:10'],
            'buttons.*.type' => ['required_with:buttons', Rule::in(['QUICK_REPLY', 'URL', 'PHONE_NUMBER', 'COPY_CODE'])],
            'buttons.*.text' => ['required_with:buttons', 'string', 'max:25'],
            'buttons.*.value' => ['nullable', 'string', 'max:500'],
        ]);

        if (! empty($validated['footer']) && str_contains($validated['footer'], '{{')) {
            return response()->json([
                'message' => 'Variables are not allowed in the footer.',
            ], 422);
        }

        $buttons = $validated['buttons'] ?? [];
        $urlCount = collect($buttons)->where('type', 'URL')->count();
        $phoneCount = collect($buttons)->where('type', 'PHONE_NUMBER')->count();

        if ($urlCount > 2) {
            return response()->json(['message' => 'Only up to 2 URL buttons are allowed.'], 422);
        }
        if ($phoneCount > 1) {
            return response()->json(['message' => 'Only 1 Phone Number button is allowed.'], 422);
        }

        $template = WhatsappTemplate::create([
            ...$validated,
            'user_id' => $user->id,
            'is_limited_offer' => (bool) ($validated['is_limited_offer'] ?? false),
            'buttons' => $buttons,
            'status' => 'draft',
        ]);

        return response()->json([
            'message' => 'WhatsApp template created successfully',
            'data' => $template,
        ], 201);
    }

    public function destroy(Request $request, WhatsappTemplate $template): JsonResponse
    {
        $user = $request->user();
        if (! $user->isSuperAdmin() && $template->user_id !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $template->delete();

        return response()->json([
            'message' => 'Template deleted successfully',
        ]);
    }

    public function submitToMeta(Request $request, WhatsappTemplate $template): JsonResponse
    {
        $user = $request->user();
        if (! $user->isSuperAdmin() && $template->user_id !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        [$wabaId, $accessToken, $baseUrl] = $this->resolveWabaCredentials($user);
        if (empty($wabaId) || empty($accessToken)) {
            return response()->json([
                'message' => 'Meta WABA ID and Access Token are required to submit templates to Meta.',
            ], 422);
        }

        $components = [];

        if ($template->header_type === 'text' && ! empty($template->header_text)) {
            $components[] = [
                'type' => 'HEADER',
                'format' => 'TEXT',
                'text' => $template->header_text,
            ];
        }

        $bodyText = preg_replace('/\{\{name\}\}/i', '{{1}}', $template->body);
        $bodyComponent = [
            'type' => 'BODY',
            'text' => $bodyText,
        ];
        if (preg_match_all('/\{\{(\d+)\}\}/', $bodyText, $matches) && ! empty($matches[1])) {
            $samples = array_map(fn ($idx) => $idx === '1' ? 'Rahul' : "Sample{$idx}", $matches[1]);
            $bodyComponent['example'] = ['body_text' => [$samples]];
        }
        $components[] = $bodyComponent;

        if (! empty($template->footer)) {
            $components[] = [
                'type' => 'FOOTER',
                'text' => $template->footer,
            ];
        }

        if (! empty($template->buttons) && is_array($template->buttons)) {
            $metaButtons = [];
            foreach ($template->buttons as $btn) {
                $type = $btn['type'] ?? 'QUICK_REPLY';
                if ($type === 'URL') {
                    $metaButtons[] = ['type' => 'URL', 'text' => $btn['text'], 'url' => $btn['value'] ?? 'https://example.com'];
                } elseif ($type === 'PHONE_NUMBER') {
                    $metaButtons[] = ['type' => 'PHONE_NUMBER', 'text' => $btn['text'], 'phone_number' => $btn['value'] ?? '+919876543210'];
                } elseif ($type === 'COPY_CODE') {
                    $metaButtons[] = ['type' => 'COPY_CODE', 'example' => $btn['value'] ?? 'SAVE20'];
                } else {
                    $metaButtons[] = ['type' => 'QUICK_REPLY', 'text' => $btn['text']];
                }
            }
            if (! empty($metaButtons)) {
                $components[] = ['type' => 'BUTTONS', 'buttons' => $metaButtons];
            }
        }

        $res = Http::withToken($accessToken)
            ->acceptJson()
            ->timeout(20)
            ->post("{$baseUrl}/{$wabaId}/message_templates", [
                'name' => $template->name,
                'category' => $template->category,
                'language' => $template->language,
                'components' => $components,
            ]);

        if (! $res->successful()) {
            return response()->json([
                'message' => $res->json('error.message') ?? 'Meta template submission failed.',
            ], 422);
        }

        $metaStatus = strtolower((string) ($res->json('status') ?? 'pending'));
        $template->update(['status' => $metaStatus]);

        return response()->json([
            'message' => "Template '{$template->name}' submitted to Meta! Status: " . strtoupper($metaStatus),
            'data' => $template->fresh(),
        ]);
    }

    public function syncFromMeta(Request $request): JsonResponse
    {
        $user = $request->user();
        [$wabaId, $accessToken, $baseUrl] = $this->resolveWabaCredentials($user);

        if (empty($wabaId) || empty($accessToken)) {
            return response()->json([
                'message' => 'Meta WABA ID and Access Token are not configured.',
            ], 422);
        }

        $res = Http::withToken($accessToken)
            ->acceptJson()
            ->timeout(15)
            ->get("{$baseUrl}/{$wabaId}/message_templates", ['limit' => 100]);

        if (! $res->successful()) {
            return response()->json([
                'message' => $res->json('error.message') ?? 'Failed to sync templates from Meta.',
            ], 422);
        }

        $synced = 0;
        foreach ($res->json('data', []) as $tpl) {
            $name = (string) ($tpl['name'] ?? '');
            if ($name === '') {
                continue;
            }
            $components = collect($tpl['components'] ?? []);
            $body = $components->firstWhere('type', 'BODY');
            $footer = $components->firstWhere('type', 'FOOTER');
            $bodyText = (string) ($body['text'] ?? 'Template message');

            WhatsappTemplate::updateOrCreate(
                ['user_id' => $user->id, 'name' => $name],
                [
                    'category' => in_array($tpl['category'] ?? '', ['MARKETING', 'UTILITY', 'AUTHENTICATION'], true)
                        ? $tpl['category']
                        : 'MARKETING',
                    'language' => (string) ($tpl['language'] ?? 'en_US'),
                    'variable_type' => 'number',
                    'header_type' => 'none',
                    'body' => $bodyText,
                    'footer' => $footer['text'] ?? null,
                    'status' => strtolower((string) ($tpl['status'] ?? 'approved')),
                ]
            );
            $synced++;
        }

        return response()->json([
            'message' => "Synced {$synced} template(s) from Meta!",
            'synced' => $synced,
        ]);
    }

    private function resolveWabaCredentials(User $user): array
    {
        $master = WhatsappSetting::current();
        $conn = $user->apiConnection;
        $wabaId = $master->waba_id;
        $accessToken = $master->access_token;
        $baseUrl = rtrim($master->api_url ?: 'https://graph.facebook.com/v21.0', '/');

        if ($conn && $conn->mode === 'custom' && $conn->whatsapp_provider === 'meta_cloud') {
            $wabaId = $conn->meta_waba_id ?: $wabaId;
            $accessToken = $conn->meta_access_token ?: $accessToken;
        }

        return [$wabaId, $accessToken, $baseUrl];
    }
}
