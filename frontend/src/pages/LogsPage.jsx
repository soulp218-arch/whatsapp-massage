import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { RefreshCw, Send, Download, Search } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';

export default function LogsPage({ notify }) {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [statusFilter, setStatusFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchLogs = (targetPage = page, targetPerPage = perPage) => {
    setLoading(true);
    api
      .get('/whatsapp/logs', {
        params: {
          status: statusFilter,
          channel: channelFilter,
          date_range: dateRange,
          search: search.trim(),
          page: targetPage,
          per_page: targetPerPage,
        },
      })
      .then((res) => {
        setLogs(res.data.data || []);
        setSummary(res.data.summary || null);
        setPagination(res.data.pagination || null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchLogs(1, perPage);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, channelFilter, dateRange, search, perPage]);

  const filteredLogs = useMemo(() => logs, [logs]);

  const handleExportExcel = () => {
    if (filteredLogs.length === 0) {
      notify('error', 'No logs to export for current filter');
      return;
    }
    const rows = filteredLogs.map((log) => ({
      Name: log.client_name || '—',
      'Mobile Number': log.phone,
      Channel: (log.channel || 'whatsapp').toUpperCase(),
      Status: log.status,
      Message: log.message,
      Date: new Date(log.created_at).toLocaleString(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Logs');
    const dateStr = new Date().toISOString().slice(0, 10);
    const suffix = statusFilter ? `-${statusFilter}` : '';
    XLSX.writeFile(wb, `message-logs${suffix}-${dateStr}.xlsx`);
  };

  const handleResend = async (log) => {
    if (!log.client_id) {
      notify('error', 'Client no longer exists');
      return;
    }
    const tplMatch = (log.message || '').match(/^\[Template:\s*([^\]]+)\]\s*(.*)$/s);
    const payload = {
      channel: log.channel || 'whatsapp',
      message: tplMatch ? (tplMatch[2] || 'Template resend') : log.message,
      media_url: log.media_url,
      template_name: tplMatch ? tplMatch[1].trim() : '',
    };
    try {
      const res = await api.post(`/whatsapp/send/${log.client_id}`, payload);
      notify('success', res.data.message);
      fetchLogs(page, perPage);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Resend failed');
    }
  };

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Total Logs</p>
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

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-semibold text-slate-900 text-sm">Message Logs</h3>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name or phone..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
          >
            <option value="">All Channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">Normal SMS</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          <button
            onClick={fetchLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Info / Error</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading logs...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No message logs found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {log.client_name || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.phone}</td>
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
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                      {log.error_message || new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {log.client_id && (
                        <button
                          onClick={() => handleResend(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 hover:bg-slate-100 text-slate-700"
                        >
                          <Send className="w-3 h-3" />
                          Resend
                        </button>
                      )}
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
