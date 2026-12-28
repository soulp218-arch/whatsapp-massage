import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Send,
  AlertTriangle,
  Activity,
  UserPlus,
  Upload,
  Settings,
  ArrowRight,
  ChevronUp,
  Zap,
  CreditCard,
  Clock,
  FileCode2,
  ShieldCheck,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import api from '../api/axios';

export default function DashboardPage({ user, notify, onSubscriptionUpdated }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedApiMode, setSelectedApiMode] = useState('platform');
  const [claimingTrial, setClaimingTrial] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const loadStats = () => {
    api
      .get('/dashboard/stats')
      .then((res) => setStats(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleClaimTrial = async () => {
    setClaimingTrial(true);
    try {
      const res = await api.post('/billing/claim-trial', { api_mode: selectedApiMode });
      notify?.('success', res.data.message || '7-Day Free Trial activated!');
      onSubscriptionUpdated?.(res.data.subscription);
      loadStats();
    } catch (err) {
      notify?.('error', err.response?.data?.message || 'Could not claim free trial');
    } finally {
      setClaimingTrial(false);
    }
  };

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

  const sub = stats?.subscription;
  const totalClients = stats?.total_clients ?? 0;
  const activeClients = stats?.active_clients ?? 0;
  const inactiveClients = stats?.inactive_clients ?? 0;
  const sentLive = stats?.sent_live ?? 0;
  const failed = stats?.failed_messages ?? 0;
  const totalMessages = stats?.total_messages ?? 0;
  const successRate = stats?.success_rate ?? 100;
  const dailyTrend = stats?.daily_trend ?? [];

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const activeRatio = totalClients > 0 ? activeClients / totalClients : 0;
  const activeStroke = activeRatio * circumference;

  const maxDaily = Math.max(1, ...dailyTrend.map((d) => (d.sent || 0) + (d.failed || 0)));

  const creditPct =
    sub && sub.total_credits > 0
      ? Math.min(100, Math.round((sub.remaining_credits / sub.total_credits) * 100))
      : 0;
  const dailyPct =
    sub && sub.daily_limit > 0
      ? Math.min(100, Math.round((sub.today_sent / sub.daily_limit) * 100))
      : 0;

  const kpis = [
    {
      label: 'TOTAL CLIENTS',
      value: totalClients,
      sub: `${activeClients} active`,
      icon: Users,
      badge: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'MESSAGES SENT',
      value: stats?.sent_messages ?? 0,
      sub: 'Live deliveries',
      icon: Send,
      badge: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'FAILED MESSAGES',
      value: failed,
      sub: failed === 0 ? 'All clear' : 'Needs retry',
      icon: AlertTriangle,
      badge: 'bg-rose-50 text-rose-500',
    },
    {
      label: 'SUCCESS RATE',
      value: `${successRate}%`,
      sub: `${totalMessages} total logs`,
      icon: Activity,
      badge: 'bg-indigo-50 text-indigo-600',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Unclaimed Trial Onboarding Card: Choose API Mode & Claim 7-Day Free Trial */}
      {!isSuperAdmin && sub && sub.status === 'none' && !sub.has_claimed_trial && (
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 p-6 text-white shadow-lg space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-400/30">
                <Zap className="h-3.5 w-3.5" />
                Welcome, {user?.name}! Activate Your Account
              </span>
              <h2 className="mt-2 text-xl font-bold">
                Step 1: Choose Which API You Want · Step 2: Claim Your 7-Day Free Trial
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                Select how you want to send WhatsApp &amp; SMS messages, then click Claim Free Trial (50 credits · 10/day · 7 days).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedApiMode('platform')}
              className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                selectedApiMode === 'platform'
                  ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/30'
                  : 'border-white/15 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                  <Zap className="h-4 w-4 text-emerald-400" />
                  Use Our Platform WhatsApp API
                </span>
                {selectedApiMode === 'platform' && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Zero setup required. Click &amp; start using our WhatsApp &amp; SMS service immediately after claiming your trial.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedApiMode('custom')}
              className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                selectedApiMode === 'custom'
                  ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/30'
                  : 'border-white/15 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  Use My Own WhatsApp API
                </span>
                {selectedApiMode === 'custom' && (
                  <CheckCircle2 className="h-4 w-4 text-sky-400" />
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Connect your own Meta Business Account or Custom API in My API &amp; Connect after claiming your trial.
              </p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-300">
              Selected:{' '}
              <strong className="text-white">
                {selectedApiMode === 'platform'
                  ? 'Platform Managed API (Our Service)'
                  : 'My Own API (Meta / Custom)'}
              </strong>
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {selectedApiMode === 'custom' && (
                <Link
                  to="/settings/integrations"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Setup My API
                </Link>
              )}
              <button
                type="button"
                onClick={handleClaimTrial}
                disabled={claimingTrial}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
              >
                {claimingTrial ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                {claimingTrial ? 'Activating Trial...' : 'Claim 7-Day Free Trial & Activate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Plan & Quota Hero Banner (MSG91 / LeminAI style) */}
      {!isSuperAdmin && sub && (sub.status !== 'none' || sub.has_claimed_trial) && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Zap className="w-3 h-3" />
                {sub.plan_name}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                {sub.days_left} days left
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {sub.remaining_credits} Message Credits Remaining
            </h2>
            <p className="text-xs text-slate-500">
              Today&apos;s usage: <strong>{sub.today_sent}</strong> / {sub.daily_limit} daily limit
            </p>
          </div>

          <div className="flex-1 max-w-md space-y-2.5">
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Plan Credits</span>
                <span>
                  {sub.remaining_credits} / {sub.total_credits}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${creditPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                <span>Daily Send Limit</span>
                <span>
                  {sub.today_sent} / {sub.daily_limit}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </div>

          <Link
            to="/billing/plans"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs shrink-0 transition"
          >
            <CreditCard className="w-4 h-4" />
            Upgrade Plan
          </Link>
        </div>
      )}

      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start justify-between shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  {kpi.label}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{kpi.value}</p>
                <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 mt-1.5">
                  <ChevronUp className="w-3.5 h-3.5" />
                  {kpi.sub}
                </p>
              </div>
              <div className={`p-2.5 rounded-xl ${kpi.badge}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 2: 3 Analytics Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Message Status */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Message Status</h3>
            <span className="text-xs text-slate-400">{totalMessages} total</span>
          </div>

          <div className="flex items-center gap-6 py-2">
            <div className="text-xs text-slate-400 min-w-[54px]">
              {totalMessages === 0 ? 'No data' : `${totalMessages} logs`}
            </div>
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Sent
                </span>
                <span className="font-semibold text-slate-900">{sentLive}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Failed
                </span>
                <span className="font-semibold text-slate-900">{failed}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Client Status Donut */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Client Status</h3>
            <span className="text-xs text-slate-400">{totalClients} total</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="9"
                />
                {totalClients > 0 && (
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${activeStroke} ${circumference}`}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-slate-900 leading-none">
                  {totalClients}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5">Total</span>
              </div>
            </div>

            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active
                </span>
                <span className="font-semibold text-slate-900">{activeClients}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                  Inactive
                </span>
                <span className="font-semibold text-slate-900">{inactiveClients}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: 7-Day Trend */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">7-Day Trend</h3>
            <span className="text-xs text-slate-400">Messages</span>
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

      {/* Row 3: Quick Actions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Link
              to="/contacts"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-emerald-200 hover:shadow-xs transition"
            >
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Add / Manage Clients</p>
                <p className="text-xs text-slate-400">{totalClients} total clients</p>
              </div>
            </Link>

            <Link
              to="/contacts"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-amber-200 hover:shadow-xs transition"
            >
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Import / Export Excel</p>
                <p className="text-xs text-slate-400">Bulk upload contacts</p>
              </div>
            </Link>

            <Link
              to="/campaigns/whatsapp"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-sky-200 hover:shadow-xs transition"
            >
              <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Send WhatsApp</p>
                <p className="text-xs text-slate-400">Posts &amp; Meta templates</p>
              </div>
            </Link>

            <Link
              to="/campaigns/sms"
              className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-indigo-200 hover:shadow-xs transition"
            >
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <FileCode2 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Send Normal SMS</p>
                <p className="text-xs text-slate-400">Direct text messages</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Recent WhatsApp Activity */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Messaging Activity</h3>
            <Link
              to="/reports/logs"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
            >
              View all logs
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {stats?.recent_logs?.length ? (
            <div className="divide-y divide-slate-100">
              {stats.recent_logs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {log.client_name || log.phone}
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
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-xs text-slate-400">No messages sent yet.</p>
              <Link
                to="/contacts"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 mt-2 hover:underline"
              >
                Go to Clients
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Delivery Overview */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-900">Message Delivery Overview</h3>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              Failed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-3 items-end h-28 pt-2 border-b border-slate-200">
          {dailyTrend.map((d) => {
            const sentH = d.sent > 0 ? Math.max(12, Math.round((d.sent / maxDaily) * 100)) : 4;
            const failH = d.failed > 0 ? Math.max(12, Math.round((d.failed / maxDaily) * 100)) : 4;
            return (
              <div key={d.date} className="flex items-end justify-center gap-1.5 h-full">
                <div
                  title={`Sent: ${d.sent}`}
                  style={{ height: `${sentH}%` }}
                  className={`w-3.5 rounded-t ${d.sent > 0 ? 'bg-emerald-500' : 'bg-emerald-100'}`}
                />
                <div
                  title={`Failed: ${d.failed}`}
                  style={{ height: `${failH}%` }}
                  className={`w-3.5 rounded-t ${d.failed > 0 ? 'bg-sky-500' : 'bg-slate-100'}`}
                />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-7 gap-3 mt-2">
          {dailyTrend.map((d) => (
            <span key={d.date} className="text-center text-xs text-slate-400">
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
