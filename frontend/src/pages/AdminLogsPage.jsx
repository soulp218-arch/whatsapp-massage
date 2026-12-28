import { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';

export default function AdminLogsPage() {
  const [logs, setLogs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [userId, setUserId] = useState('');
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [channel, setChannel] = useState('');
  const [status, setStatus] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchLogs = (targetPage = page, targetPerPage = perPage) => {
    setLoading(true);
    api
      .get('/admin/logs', {
        params: {
          user_id: userId,
          channel,
          status,
          date_range: dateRange,
          search: search.trim(),
          page: targetPage,
          per_page: targetPerPage,
        },
      })
      .then((res) => {
        setLogs(res.data.data || []);
        setCustomers(res.data.customers || []);
        setSummary(res.data.summary || null);
        setPagination(res.data.pagination || null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      fetchLogs(1, perPage);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, channel, status, dateRange, search, perPage]);

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Total Platform Logs</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{summary.total.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <p className="text-[11px] font-semibold text-emerald-600 uppercase">Sent</p>
            <p className="text-xl font-bold text-emerald-700 mt-1">{summary.sent.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <p className="text-[11px] font-semibold text-rose-500 uppercase">Failed</p>
            <p className="text-xl font-bold text-rose-600 mt-1">{summary.failed.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase">WhatsApp / SMS</p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {summary.whatsapp} / {summary.sms}
            </p>
          </div>
        </div>
      )}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-bold text-slate-900">Platform-Wide Activity Logs</h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, msg..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-xl bg-white"
            />
          </div>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white max-w-[200px]"
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
          >
            <option value="">All Channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">Normal SMS</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
          >
            <option value="">All Status</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
          >
            <option value="">All Time</option>
            <option value="today">Today</option>
            <option value="7days">Last 7 Days</option>
          </select>
        </div>
        <button
          onClick={() => fetchLogs(page, perPage)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Loading logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{log.user?.name || 'Admin'}</p>
                      <p className="text-[11px] text-slate-400">{log.user?.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {log.client_name ? `${log.client_name} (${log.phone})` : log.phone}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          log.channel === 'sms'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {log.channel === 'sms' ? 'SMS' : 'WhatsApp'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{log.message}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          log.status === 'sent'
                            ? 'bg-emerald-50 text-emerald-700'
                            : log.status === 'simulated'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(log.created_at).toLocaleString()}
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
            fetchLogs(nextPage, perPage);
          }}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
