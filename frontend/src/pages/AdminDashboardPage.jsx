import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Sparkles,
  CreditCard,
  IndianRupee,
  Send,
  ArrowRight,
  ChevronUp,
  Settings,
  UserCog,
  Layers,
  Activity,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import api from '../api/axios';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/overview')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-28 bg-white rounded-2xl border border-slate-200/80 animate-pulse"
          />
        ))}
      </div>
    );
  }

  const totalCustomers = data?.total_customers ?? 0;
  const activeTrials = data?.active_trials ?? 0;
  const paidSubs = data?.paid_subscriptions ?? 0;
  const blocked = data?.blocked_customers ?? 0;
  const breakdown = data?.message_breakdown ?? {};
  const apiStatus = data?.api_status ?? {};
  const dailyTrend = data?.daily_trend ?? [];
  const maxDaily = Math.max(1, ...dailyTrend.map((d) => (d.sent || 0) + (d.failed || 0)));

  // Donut Ring for Paid vs Trial
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const totalPlans = activeTrials + paidSubs;
  const paidStroke = totalPlans > 0 ? (paidSubs / totalPlans) * circumference : 0;

  const cards = [
    {
      label: 'TOTAL CUSTOMERS',
      value: totalCustomers,
      sub: `${blocked} blocked`,
      icon: Users,
      badge: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'ACTIVE 7-DAY TRIALS',
      value: activeTrials,
      sub: 'Auto-activated on signup',
      icon: Sparkles,
      badge: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'PAID SUBSCRIPTIONS',
      value: paidSubs,
      sub: `${data?.total_clients ?? 0} total contacts`,
      icon: CreditCard,
      badge: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'TOTAL REVENUE',
      value: `₹${(data?.total_revenue_inr ?? 0).toLocaleString()}`,
      sub: `${data?.today_messages ?? 0} msgs today`,
      icon: IndianRupee,
      badge: 'bg-sky-50 text-sky-600',
    },
  ];

  return (
    <div className="space-y-5">
      {/* System Health & Master Integrations Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Master Infrastructure:
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              apiStatus.is_meta_connected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {apiStatus.is_meta_connected ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            WhatsApp:{' '}
            {apiStatus.whatsapp_provider === 'meta_cloud'
              ? 'Meta Cloud'
              : apiStatus.whatsapp_provider === 'custom'
                ? 'Custom API'
                : 'Test Mode'}
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-sky-50 text-sky-700 border-sky-200">
            SMS: {(apiStatus.sms_provider || 'test').toUpperCase()}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              apiStatus.razorpay_configured
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            Razorpay: {apiStatus.razorpay_configured ? 'Live Keys' : 'Sandbox Demo'}
          </span>
        </div>

        <Link
          to="/settings"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
        >
          <Settings className="w-3.5 h-3.5" />
          Configure Master APIs
        </Link>
      </div>

      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start justify-between shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  {c.label}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{c.value}</p>
                <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 mt-1.5">
                  <ChevronUp className="w-3.5 h-3.5" />
                  {c.sub}
                </p>
              </div>
              <div className={`p-2.5 rounded-xl ${c.badge}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 2: 3 Analytics Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Platform Message Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Platform Message Status</h3>
            <span className="text-xs text-slate-400">{data?.total_messages ?? 0} total</span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Sent (Live)
              </span>
              <span className="font-semibold text-slate-900">{breakdown.sent_live ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Simulated (Test)
              </span>
              <span className="font-semibold text-slate-900">{breakdown.simulated ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Failed
              </span>
              <span className="font-semibold text-slate-900">{breakdown.failed ?? 0}</span>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>WhatsApp: {breakdown.whatsapp ?? 0}</span>
              <span>Normal SMS: {breakdown.sms ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Subscription Mix Donut */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Customer Plan Mix</h3>
            <span className="text-xs text-slate-400">{totalPlans} active</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
                <circle cx="44" cy="44" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="9" />
                {totalPlans > 0 && (
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${paidStroke} ${circumference}`}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-slate-900 leading-none">{totalPlans}</span>
                <span className="text-[10px] text-slate-400 mt-0.5">Active</span>
              </div>
            </div>

            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Paid Plans
                </span>
                <span className="font-semibold text-slate-900">{paidSubs}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  7-Day Trial
                </span>
                <span className="font-semibold text-slate-900">{activeTrials}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: 7-Day Platform Traffic */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">7-Day Platform Traffic</h3>
            <span className="text-xs text-slate-400">All users</span>
          </div>

          <div className="flex items-end justify-between gap-2 h-20 pt-2 border-b border-emerald-500/70">
            {dailyTrend.map((d) => {
              const total = (d.sent || 0) + (d.failed || 0);
              const heightPct = total > 0 ? Math.max(14, Math.round((total / maxDaily) * 100)) : 4;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full">
                  <div
                    title={`${d.label}: ${total} messages`}
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[18px] rounded-t-md transition-all ${
                      total > 0 ? 'bg-emerald-500' : 'bg-emerald-100'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 mt-2">
            {dailyTrend.map((d) => (
              <span key={d.date} className="flex-1 text-center text-[11px] text-slate-400">
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Quick Admin Actions + Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Quick Admin Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Link
              to="/admin/users"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-emerald-200 transition"
            >
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <UserCog className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Users &amp; Activity</p>
                <p className="text-xs text-slate-400">{totalCustomers} registered</p>
              </div>
            </Link>

            <Link
              to="/admin/plans"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-amber-200 transition"
            >
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Manage Plans</p>
                <p className="text-xs text-slate-400">Trial, Monthly &amp; Yearly</p>
              </div>
            </Link>

            <Link
              to="/admin/logs"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-sky-200 transition"
            >
              <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Platform Logs</p>
                <p className="text-xs text-slate-400">{data?.total_messages ?? 0} total logs</p>
              </div>
            </Link>

            <Link
              to="/settings"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-indigo-200 transition"
            >
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Settings className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Master API Settings</p>
                <p className="text-xs text-slate-400">WhatsApp, SMS &amp; Razorpay</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Top Customers */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Top Customers</h3>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
            >
              Manage all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data?.top_customers?.length ? (
            <div className="divide-y divide-slate-100">
              {data.top_customers.map((u) => (
                <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{u.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {u.email} · {u.clients_count} contacts
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                      {u.subscription?.plan_name || 'Trial'}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {u.subscription?.remaining_credits ?? 0} credits left
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-8 text-center">No customers yet.</p>
          )}
        </div>
      </div>

      {/* Row 4: Recent Platform Activity + Recent Razorpay Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Platform Activity */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Platform Activity</h3>
            <Link
              to="/admin/logs"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
            >
              All logs <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 px-5">
            {data?.recent_logs?.length ? (
              data.recent_logs.map((log) => (
                <div key={log.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {log.user?.name || 'Admin'} → {log.client_name || log.phone}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">{log.message}</p>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      log.status === 'sent'
                        ? 'bg-emerald-50 text-emerald-700'
                        : log.status === 'simulated'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">No recent activity.</p>
            )}
          </div>
        </div>

        {/* Recent Razorpay Payments */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Razorpay Payments</h3>
            <Link
              to="/admin/plans"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
            >
              Manage Plans <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.recent_payments?.length ? (
                  data.recent_payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900 text-xs">
                          {p.user?.name || 'User'}
                        </p>
                        <p className="text-[11px] text-slate-400">{p.user?.email}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700">
                        {p.plan?.name || 'Plan'} ({p.billing_cycle || 'monthly'})
                      </td>
                      <td className="px-5 py-3 text-xs font-semibold text-slate-900">
                        ₹{p.amount_inr}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            p.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-400">
                      No Razorpay payments recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
