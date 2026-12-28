import { Link } from 'react-router-dom';
import { CreditCard, Lock, Sparkles, Zap } from 'lucide-react';

export function getServiceLockReason(subscription, isSuperAdmin, requiresCalling = false) {
  if (isSuperAdmin || !subscription) return null;

  if (subscription.status === 'none') {
    return {
      title: subscription.has_claimed_trial ? 'No Active Plan' : 'Activate Your Plan to Unlock',
      message: subscription.has_claimed_trial
        ? 'Your account does not have an active plan. Buy or renew a plan to unlock this service.'
        : 'Claim your 7-Day Free Trial (50 credits) or purchase a paid plan to start using this feature.',
      canClaimTrial: !subscription.has_claimed_trial,
    };
  }

  if (subscription.status === 'expired' || (subscription.days_left ?? 0) <= 0) {
    return {
      title: 'Your Plan Has Expired',
      message: 'Your subscription validity has ended. Renew or upgrade your plan to continue.',
      canClaimTrial: false,
    };
  }

  if ((subscription.remaining_credits ?? 0) <= 0) {
    return {
      title: 'Message Credits Exhausted',
      message: `You have used all ${subscription.total_credits ?? 0} credits in your current plan. Renew or upgrade to keep sending.`,
      canClaimTrial: false,
    };
  }

  if ((subscription.daily_limit ?? 0) > 0 && (subscription.today_sent ?? 0) >= subscription.daily_limit) {
    return {
      title: 'Daily Send Limit Reached',
      message: `Today's limit of ${subscription.daily_limit} messages is full. Upgrade your plan for higher daily limits or wait until tomorrow.`,
      canClaimTrial: false,
    };
  }

  if (requiresCalling && !subscription.has_calling) {
    return {
      title: 'Calling CRM Requires Upgrade',
      message: 'Your current plan does not include the Telecalling CRM & Admin Notes module. Upgrade to Calling CRM Pro or Premium Plan.',
      canClaimTrial: false,
    };
  }

  return null;
}

export default function ServiceLockGate({
  subscription,
  isSuperAdmin,
  requiresCalling = false,
  children,
}) {
  const lock = getServiceLockReason(subscription, isSuperAdmin, requiresCalling);

  if (!lock) {
    return children;
  }

  return (
    <div className="relative min-h-[70vh]">
      <div className="pointer-events-none select-none opacity-40 blur-[2px]">{children}</div>

      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px] lg:pl-64">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
            <Lock className="h-7 w-7" />
          </div>

          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700">
            <Sparkles className="h-3 w-3" />
            Service Locked
          </span>

          <h3 className="mt-2 text-xl font-bold text-slate-900">{lock.title}</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{lock.message}</p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {lock.canClaimTrial && (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Zap className="h-4 w-4 text-emerald-400" />
                Claim 7-Day Free Trial
              </Link>
            )}
            <Link
              to="/billing/plans"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <CreditCard className="h-4 w-4" />
              Renew / Upgrade Plan
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
