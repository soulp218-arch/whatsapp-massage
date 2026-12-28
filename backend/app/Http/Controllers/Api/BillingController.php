<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\UserApiConnection;
use App\Models\WhatsappSetting;
use App\Services\QuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BillingController extends Controller
{
    public function __construct(private readonly QuotaService $quota)
    {
    }

    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'subscription' => $this->quota->summary($user),
            'payments' => Payment::with('plan:id,name')
                ->where('user_id', $user->id)
                ->latest()
                ->limit(25)
                ->get(),
        ]);
    }

    public function claimTrial(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'api_mode' => ['required', Rule::in(['platform', 'custom'])],
        ]);

        if ($user->subscriptions()->exists()) {
            return response()->json([
                'message' => 'Free trial has already been claimed on this account.',
            ], 422);
        }

        UserApiConnection::updateOrCreate(
            ['user_id' => $user->id],
            ['mode' => $validated['api_mode']]
        );

        $sub = $this->quota->assignFreeTrial($user);
        if (! $sub) {
            return response()->json([
                'message' => '7-Day Free Trial plan is currently unavailable.',
            ], 422);
        }

        return response()->json([
            'message' => '7-Day Free Trial activated! You can start sending messages now.',
            'api_mode' => $validated['api_mode'],
            'subscription' => $this->quota->summary($user),
        ]);
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
            'billing_cycle' => ['nullable', 'in:monthly,yearly'],
        ]);

        $plan = Plan::findOrFail($validated['plan_id']);
        $billingCycle = $validated['billing_cycle'] ?? 'monthly';
        $amountInr = $billingCycle === 'yearly'
            ? ($plan->yearly_price_inr ?? (int) round($plan->price_inr * 12 * 0.8))
            : $plan->price_inr;

        if (! $plan->is_active || $amountInr <= 0) {
            return response()->json([
                'message' => 'This plan is not available for purchase.',
            ], 422);
        }

        $user = $request->user();
        $settings = WhatsappSetting::current();
        $hasRazorpay = ! empty($settings->razorpay_key_id) && ! empty($settings->razorpay_key_secret);

        if (! $hasRazorpay) {
            return response()->json([
                'message' => 'Online payment gateway (Razorpay) is not configured yet. Please contact Admin to configure Razorpay keys or activate your plan.',
            ], 422);
        }

        $response = Http::withBasicAuth($settings->razorpay_key_id, $settings->razorpay_key_secret)
            ->acceptJson()
            ->timeout(20)
            ->post('https://api.razorpay.com/v1/orders', [
                'amount' => $amountInr * 100, // paise
                'currency' => 'INR',
                'receipt' => 'rcpt_' . $user->id . '_' . time(),
                'notes' => [
                    'user_id' => (string) $user->id,
                    'plan_id' => (string) $plan->id,
                    'plan_name' => $plan->name,
                    'billing_cycle' => $billingCycle,
                ],
            ]);

        if (! $response->successful()) {
            return response()->json([
                'message' => $response->json('error.description') ?? 'Failed to create Razorpay order.',
            ], 422);
        }

        $orderId = $response->json('id');

        Payment::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'billing_cycle' => $billingCycle,
            'razorpay_order_id' => $orderId,
            'amount_inr' => $amountInr,
            'status' => 'created',
        ]);

        return response()->json([
            'demo_mode' => false,
            'order_id' => $orderId,
            'amount' => $amountInr * 100,
            'amount_inr' => $amountInr,
            'billing_cycle' => $billingCycle,
            'currency' => 'INR',
            'key_id' => $settings->razorpay_key_id,
            'plan' => $plan,
        ]);
    }

    public function verifyRazorpayPayment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        $user = $request->user();
        $payment = Payment::where('razorpay_order_id', $validated['razorpay_order_id'])
            ->where('user_id', $user->id)
            ->firstOrFail();

        if ($payment->status === 'paid') {
            return response()->json([
                'message' => 'Plan is already active!',
                'subscription' => $this->quota->summary($user),
            ]);
        }

        $settings = WhatsappSetting::current();
        if (empty($settings->razorpay_key_secret)) {
            return response()->json(['message' => 'Razorpay secret is not configured.'], 422);
        }

        $expected = hash_hmac(
            'sha256',
            $validated['razorpay_order_id'] . '|' . $validated['razorpay_payment_id'],
            $settings->razorpay_key_secret
        );

        if (! hash_equals($expected, $validated['razorpay_signature'])) {
            $payment->update(['status' => 'failed']);
            return response()->json(['message' => 'Payment signature verification failed.'], 422);
        }

        $payment->update([
            'razorpay_payment_id' => $validated['razorpay_payment_id'],
            'razorpay_signature' => $validated['razorpay_signature'],
            'status' => 'paid',
        ]);

        $plan = Plan::findOrFail($payment->plan_id);
        $this->quota->assignPlan($user, $plan, $payment->billing_cycle ?? 'monthly');

        return response()->json([
            'message' => "{$plan->name} (" . ucfirst($payment->billing_cycle ?? 'monthly') . ") activated! You can now start sending messages.",
            'subscription' => $this->quota->summary($user),
        ]);
    }
}
