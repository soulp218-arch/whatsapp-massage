import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Sparkles,
  CreditCard,
  IndianRupee,
  Send,
  ArrowRight,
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
    return <div className="py-10 text-center text-sm text-slate-400">Loading admin overview...</div>;
  }

  const cards = [
    {
      label: 'TOTAL CUSTOMERS',
      value: data?.total_customers ?? 0,
      icon: Users,
      badge: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'ACTIVE 7-DAY TRIALS',
      value: data?.active_trials ?? 0,
      icon: Sparkles,
      badge: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'PAID SUBSCRIPTIONS',
      value: data?.paid_subscriptions ?? 0,
      icon: CreditCard,
      badge: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'TOTAL REVENUE',
      value: `₹${(data?.total_revenue_inr ?? 0).toLocaleString()}`,
      icon: IndianRupee,
      badge: 'bg-sky-50 text-sky-600',
    },
  ];

  return (
    <div className="space-y-5">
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
              </div>
              <div className={`p-2.5 rounded-xl ${c.badge}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Messages Sent Today</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{data?.today_messages ?? 0}</p>
          </div>
          <Send className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Total Platform Messages</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{data?.total_messages ?? 0}</p>
          </div>
          <Link to="/admin/logs" className="text-xs font-semibold text-emerald-600 hover:underline">
            View Logs →
          </Link>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Total Stored Contacts</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{data?.total_clients ?? 0}</p>
          </div>
          <Link to="/admin/users" className="text-xs font-semibold text-emerald-600 hover:underline">
            Manage Users →
          </Link>
        </div>
      </div>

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
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.recent_payments?.length ? (
                data.recent_payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{p.user?.name || 'User'}</p>
                      <p className="text-xs text-slate-400">{p.user?.email}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{p.plan?.name || 'Plan'}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">₹{p.amount_inr}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          p.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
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
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-400">
                    No Razorpay payments recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
