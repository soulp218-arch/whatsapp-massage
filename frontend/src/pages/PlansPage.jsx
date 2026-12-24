import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Zap,
  Clock,
  ShieldCheck,
  Loader2,
  X,
  Sparkles,
} from 'lucide-react';
import api from '../api/axios';

export default function PlansPage({ user, notify, onSubscriptionUpdated }) {
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [payments, setPayments] = useState([]);
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'
  const [loading, setLoading] = useState(true);
  const [buyingPlanId, setBuyingPlanId] = useState(null);
  const [demoOrder, setDemoOrder] = useState(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([api.get('/plans'), api.get('/billing/overview')])
      .then(([plansRes, billingRes]) => {
        setPlans(plansRes.data.data || []);
        setSubscription(billingRes.data.subscription);
        setPayments(billingRes.data.payments || []);
        if (billingRes.data.subscription) {
          onSubscriptionUpdated?.(billingRes.data.subscription);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleBuyPlan = async (plan) => {
    setBuyingPlanId(plan.id);
    try {
      const orderRes = await api.post('/billing/razorpay/order', {
        plan_id: plan.id,
        billing_cycle: billingCycle,
      });
      const data = orderRes.data;

      if (data.demo_mode) {
        setDemoOrder(data);
        setBuyingPlanId(null);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        notify('error', 'Failed to load Razorpay Checkout SDK.');
        setBuyingPlanId(null);
        return;
      }

      const options = {
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        name: 'WA Client SaaS',
        description: `${plan.name} (${billingCycle === 'yearly' ? 'Yearly' : 'Monthly'})`,
        order_id: data.order_id,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: { color: '#059669' },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/billing/razorpay/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            notify('success', verifyRes.data.message);
            loadData();
          } catch (err) {
            notify('error', err.response?.data?.message || 'Payment verification failed');
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Unable to initiate payment');
    } finally {
      setBuyingPlanId(null);
    }
  };

  const handleConfirmDemoPayment = async () => {
    if (!demoOrder) return;
    setBuyingPlanId(demoOrder.plan.id);
    try {
      const verifyRes = await api.post('/billing/razorpay/verify', {
        razorpay_order_id: demoOrder.order_id,
        demo_mode: true,
      });
      setDemoOrder(null);
      notify('success', verifyRes.data.message);
      loadData();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Payment failed');
    } finally {
      setBuyingPlanId(null);
    }
  };

  if (loading) {
    return <div className="py-10 text-center text-sm text-slate-400">Loading plans...</div>;
  }

  const paidPlans = plans.filter((p) => !p.is_trial);
  const isYearly = billingCycle === 'yearly';

  return (
    <div className="space-y-6">
      {/* Current Plan Summary */}
      {subscription && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Zap className="w-3 h-3" />
                Current: {subscription.plan_name}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                {subscription.days_left} days left
              </span>
            </div>
            <p className="text-sm text-slate-700">
              Remaining Credits: <strong>{subscription.remaining_credits}</strong> /{' '}
              {subscription.total_credits} · Daily Limit: <strong>{subscription.today_sent}</strong>{' '}
              / {subscription.daily_limit} today
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Secured by Razorpay</span>
          </div>
        </div>
      )}

      {/* Animated Monthly / Yearly Billing Toggle */}
      <div className="flex flex-col items-center justify-center gap-3 py-2">
        <div className="relative inline-flex items-center bg-white border border-slate-200/90 rounded-2xl p-1.5 shadow-xs">
          {/* Sliding Pill */}
          <div
            className={`absolute top-1.5 bottom-1.5 w-[132px] rounded-xl bg-emerald-600 shadow-sm transition-transform duration-300 ease-out ${
              isYearly ? 'translate-x-[132px]' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`relative z-10 w-[132px] py-2 text-xs font-semibold rounded-xl transition-colors duration-200 cursor-pointer ${
              !isYearly ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`relative z-10 w-[132px] py-2 text-xs font-semibold rounded-xl transition-colors duration-200 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              isYearly ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Yearly
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                isYearly
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              -20%
            </span>
          </button>
        </div>
        <p className="text-xs text-slate-500">
          {isYearly ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Yearly billing active — save 20% + get 12 months of credits upfront!
            </span>
          ) : (
            'Switch to Yearly billing to save 20% on every plan.'
          )}
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {paidPlans.map((plan, idx) => {
          const isPopular = idx === 1;
          const isCurrent = subscription?.plan_id === plan.id && subscription?.status === 'active';
          const yearlyTotal = plan.yearly_price_inr ?? Math.round(plan.price_inr * 12 * 0.8);
          const displayPrice = isYearly ? yearlyTotal : plan.price_inr;
          const regularAnnual = plan.price_inr * 12;
          const yearlySavings = Math.max(0, regularAnnual - yearlyTotal);
          const displayCredits = isYearly ? plan.total_credits * 12 : plan.total_credits;
          const displayDays = isYearly ? 365 : plan.duration_days;

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-2xl p-6 flex flex-col justify-between border transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                isPopular
                  ? 'border-emerald-500 ring-2 ring-emerald-500/15 shadow-sm'
                  : 'border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                  <div className="flex items-center gap-1.5">
                    {plan.has_calling && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700">
                        Calling CRM
                      </span>
                    )}
                    {isPopular && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                        Most Popular
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-500">{plan.description}</p>

                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-slate-900 transition-all duration-300">
                      ₹{displayPrice.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {isYearly ? 'year' : `${displayDays} days`}
                    </span>
                  </div>
                  {isYearly && yearlySavings > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="line-through text-slate-400">
                        ₹{regularAnnual.toLocaleString()}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                        Save ₹{yearlySavings.toLocaleString()}/yr
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-400 text-[11px]">Total Credits</p>
                    <p className="font-bold text-slate-800">{displayCredits.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[11px]">Daily Limit</p>
                    <p className="font-bold text-slate-800">{plan.daily_limit} / day</p>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-slate-600">
                  {(plan.features || []).map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleBuyPlan(plan)}
                disabled={buyingPlanId === plan.id}
                className={`mt-6 w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                    : isPopular
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {buyingPlanId === plan.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                {isCurrent
                  ? `Renew (${isYearly ? 'Yearly' : 'Monthly'})`
                  : `Buy ${isYearly ? 'Yearly' : 'Monthly'} with Razorpay`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">Payment History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Cycle</th>
                <th className="px-5 py-3">Order ID</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-400">
                    No payments yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{p.plan?.name || 'Plan'}</td>
                    <td className="px-5 py-3 text-xs capitalize text-slate-600">
                      {p.billing_cycle || 'monthly'}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {p.razorpay_order_id}
                    </td>
                    <td className="px-5 py-3 font-semibold text-slate-800">₹{p.amount_inr}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          p.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.status === 'failed'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">
                      {new Date(p.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Demo Razorpay Modal */}
      {demoOrder && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Razorpay Test Checkout</h3>
              <button onClick={() => setDemoOrder(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Razorpay live keys are not configured in Master API Settings yet, so this order is
              running in <strong>Sandbox Demo Mode</strong>.
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Plan</span>
                <span className="font-semibold text-slate-900">
                  {demoOrder.plan.name} ({demoOrder.billing_cycle || 'monthly'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Credits</span>
                <span className="font-semibold text-slate-900">
                  {(demoOrder.billing_cycle === 'yearly'
                    ? demoOrder.plan.total_credits * 12
                    : demoOrder.plan.total_credits
                  ).toLocaleString()}{' '}
                  ({demoOrder.plan.daily_limit}/day)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-emerald-700">₹{demoOrder.amount_inr}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDemoOrder(null)}
                className="px-4 py-2 text-xs rounded-xl border border-slate-200 text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDemoPayment}
                className="px-5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Simulate Payment Success
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
