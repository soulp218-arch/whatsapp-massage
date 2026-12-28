<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\WhatsappLog;
use Illuminate\Support\Carbon;

class QuotaService
{
    public function assignPlan(User $user, Plan $plan, string $billingCycle = 'monthly'): Subscription
    {
        // Expire previous active subscriptions
        Subscription::where('user_id', $user->id)
            ->where('status', 'active')
            ->update(['status' => 'expired']);

        $isYearly = $billingCycle === 'yearly' && ! $plan->is_trial;
        $credits = $isYearly ? $plan->total_credits * 12 : $plan->total_credits;
        $days = $isYearly ? 365 : $plan->duration_days;

        return Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'total_credits' => $credits,
            'used_credits' => 0,
            'daily_limit' => $plan->daily_limit,
            'starts_at' => now(),
            'expires_at' => now()->addDays($days),
        ]);
    }

    public function assignFreeTrial(User $user): ?Subscription
    {
        $trial = Plan::where('is_trial', true)->where('is_active', true)->first();
        if (! $trial) {
            return null;
        }

        return $this->assignPlan($user, $trial);
    }

    public function getTodaySentCount(User $user): int
    {
        return WhatsappLog::where('user_id', $user->id)
            ->whereDate('created_at', Carbon::today())
            ->where('status', 'sent')
            ->count();
    }

    public function summary(User $user): array
    {
        if ($user->isSuperAdmin()) {
            return [
                'is_unlimited' => true,
                'has_calling' => true,
                'plan_name' => 'Super Admin (Master)',
                'is_trial' => false,
                'status' => 'active',
                'total_credits' => 999999,
                'used_credits' => 0,
                'remaining_credits' => 999999,
                'daily_limit' => 999999,
                'today_sent' => $this->getTodaySentCount($user),
                'days_left' => 999,
                'expires_at' => null,
            ];
        }

        $sub = $user->activeSubscription()->with('plan')->first();
        $hasClaimedTrial = $user->subscriptions()->exists();

        if (! $sub) {
            return [
                'is_unlimited' => false,
                'has_calling' => false,
                'has_claimed_trial' => $hasClaimedTrial,
                'plan_name' => 'No Active Plan',
                'is_trial' => false,
                'status' => 'none',
                'total_credits' => 0,
                'used_credits' => 0,
                'remaining_credits' => 0,
                'daily_limit' => 0,
                'today_sent' => $this->getTodaySentCount($user),
                'days_left' => 0,
                'expires_at' => null,
            ];
        }

        if ($sub->isExpired() && $sub->status === 'active') {
            $sub->update(['status' => 'expired']);
        }

        $daysLeft = $sub->expires_at && $sub->expires_at->isFuture()
            ? (int) ceil(now()->diffInHours($sub->expires_at) / 24)
            : 0;

        return [
            'is_unlimited' => false,
            'has_calling' => (bool) ($sub->plan?->has_calling ?? false),
            'has_claimed_trial' => true,
            'plan_id' => $sub->plan_id,
            'plan_name' => $sub->plan?->name ?? 'Plan',
            'is_trial' => (bool) ($sub->plan?->is_trial ?? false),
            'status' => $sub->status,
            'total_credits' => $sub->total_credits,
            'used_credits' => $sub->used_credits,
            'remaining_credits' => $sub->remainingCredits(),
            'daily_limit' => $sub->daily_limit,
            'today_sent' => $this->getTodaySentCount($user),
            'days_left' => $daysLeft,
            'expires_at' => $sub->expires_at?->toIso8601String(),
        ];
    }

    /**
     * Returns null if allowed, or an error string if blocked by quota/expiry.
     */
    public function validateSend(User $user, int $count = 1): ?string
    {
        if ($user->is_blocked) {
            return 'Your account is suspended. Please contact support.';
        }

        if ($user->isSuperAdmin()) {
            return null;
        }

        $sub = $user->activeSubscription()->first();
        if (! $sub || $sub->status !== 'active') {
            return 'No active plan found. Please upgrade your plan to send messages.';
        }

        if ($sub->isExpired()) {
            $sub->update(['status' => 'expired']);
            return 'Your plan has expired. Please renew or upgrade to continue sending.';
        }

        $remaining = $sub->remainingCredits();
        if ($remaining < $count) {
            return "Insufficient credits ({$remaining} remaining, {$count} required). Please upgrade your plan.";
        }

        $todaySent = $this->getTodaySentCount($user);
        if (($todaySent + $count) > $sub->daily_limit) {
            $dailyLeft = max(0, $sub->daily_limit - $todaySent);
            return "Daily send limit reached ({$dailyLeft} remaining today out of {$sub->daily_limit}).";
        }

        return null;
    }

    public function consume(User $user, int $count = 1): void
    {
        if ($user->isSuperAdmin()) {
            return;
        }

        $sub = $user->activeSubscription()->first();
        if ($sub && $sub->status === 'active') {
            $sub->increment('used_credits', $count);
        }
    }
}
