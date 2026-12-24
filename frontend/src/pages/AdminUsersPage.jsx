import { useEffect, useState } from 'react';
import { Search, ShieldBan, ShieldCheck, Gift, X } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';

export default function AdminUsersPage({ notify }) {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [planId, setPlanId] = useState('');
  const [bonusCredits, setBonusCredits] = useState('');

  const fetchAll = (targetPage = page, targetPerPage = perPage) => {
    setLoading(true);
    Promise.all([
      api.get('/admin/users', { params: { search, page: targetPage, per_page: targetPerPage } }),
      api.get('/admin/plans'),
    ])
      .then(([uRes, pRes]) => {
        setUsers(uRes.data.data || []);
        setPagination(uRes.data.pagination || null);
        setPlans(pRes.data.data || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      fetchAll(1, perPage);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, perPage]);

  const handleToggleBlock = async (user) => {
    try {
      const res = await api.post(`/admin/users/${user.id}/toggle-block`);
      notify('success', res.data.message);
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Action failed');
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      const payload = {};
      if (planId) payload.plan_id = Number(planId);
      if (bonusCredits) payload.bonus_credits = Number(bonusCredits);

      const res = await api.post(`/admin/users/${selectedUser.id}/assign-plan`, payload);
      notify('success', res.data.message);
      setSelectedUser(null);
      setPlanId('');
      setBonusCredits('');
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Update failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Customers &amp; Usage</h3>
          <p className="text-xs text-slate-500">
            Monitor customer plans, daily usage, credits, or block/upgrade accounts.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Active Plan</th>
                <th className="px-4 py-3">Credits</th>
                <th className="px-4 py-3">Today</th>
                <th className="px-4 py-3">Contacts / Logs</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Loading customers...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No customers registered yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                        {u.subscription?.plan_name || 'None'}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {u.subscription?.days_left ?? 0} days left
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <strong>{u.subscription?.remaining_credits ?? 0}</strong> /{' '}
                      {u.subscription?.total_credits ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {u.subscription?.today_sent ?? 0} / {u.subscription?.daily_limit ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {u.clients_count} clients · {u.logs_count} logs
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setPlanId('');
                            setBonusCredits('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          Plan / Credits
                        </button>
                        <button
                          onClick={() => handleToggleBlock(u)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                            u.is_blocked
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.is_blocked ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" /> Unblock
                            </>
                          ) : (
                            <>
                              <ShieldBan className="w-3.5 h-3.5" /> Block
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          pagination={pagination}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            fetchAll(nextPage, perPage);
          }}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>

      {selectedUser && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Manage {selectedUser.name}</h3>
              <button onClick={() => setSelectedUser(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign / Switch Plan
                </label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">-- Keep current plan --</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₹{p.price_inr} · {p.total_credits} credits · {p.daily_limit}/day)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Or Add Bonus Credits
                </label>
                <input
                  type="number"
                  min={1}
                  value={bonusCredits}
                  onChange={(e) => setBonusCredits(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 text-xs rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
