<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PlanController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Plan::where('is_active', true)->orderBy('sort_order')->get(),
        ]);
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json([
            'data' => Plan::orderBy('sort_order')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'price_inr' => ['required', 'integer', 'min:0'],
            'yearly_price_inr' => ['nullable', 'integer', 'min:0'],
            'duration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'total_credits' => ['required', 'integer', 'min:1'],
            'daily_limit' => ['required', 'integer', 'min:1'],
            'features' => ['nullable', 'array'],
            'is_trial' => ['nullable', 'boolean'],
            'has_calling' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer'],
        ]);

        $plan = Plan::create([
            ...$validated,
            'slug' => Str::slug($validated['name']) . '-' . Str::random(4),
            'is_trial' => (bool) ($validated['is_trial'] ?? false),
            'has_calling' => (bool) ($validated['has_calling'] ?? false),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => $validated['sort_order'] ?? 10,
        ]);

        return response()->json([
            'message' => 'Plan created successfully',
            'data' => $plan,
        ], 201);
    }

    public function update(Request $request, Plan $plan): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'price_inr' => ['required', 'integer', 'min:0'],
            'yearly_price_inr' => ['nullable', 'integer', 'min:0'],
            'duration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'total_credits' => ['required', 'integer', 'min:1'],
            'daily_limit' => ['required', 'integer', 'min:1'],
            'features' => ['nullable', 'array'],
            'is_trial' => ['nullable', 'boolean'],
            'has_calling' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer'],
        ]);

        $plan->update($validated);

        return response()->json([
            'message' => 'Plan updated successfully',
            'data' => $plan,
        ]);
    }

    public function destroy(Plan $plan): JsonResponse
    {
        if ($plan->is_trial) {
            return response()->json([
                'message' => 'The default Free Trial plan cannot be deleted; you can edit its limits instead.',
            ], 422);
        }

        $plan->delete();

        return response()->json([
            'message' => 'Plan deleted successfully',
        ]);
    }
}
