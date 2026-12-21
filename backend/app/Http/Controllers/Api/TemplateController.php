<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WhatsappTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
}
