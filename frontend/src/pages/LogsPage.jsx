import { useEffect, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import api from '../api/axios';

export default function LogsPage({ notify }) {
  const [logs, setLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchLogs = () => {
    setLoading(true);
    api
      .get('/whatsapp/logs', { params: { status: statusFilter } })
      .then((res) => setLogs(res.data.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs();
  }, [statusFilter]);

  const handleResend = async (log) => {
    if (!log.client_id) {
      notify('error', 'Client no longer exists');
      return;
    }
    try {
      const res = await api.post(`/whatsapp/send/${log.client_id}`, {
        message: log.message,
        media_url: log.media_url,
      });
      notify('success', res.data.message);
      fetchLogs();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Resend failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-slate-900 text-sm">WhatsApp Message Logs</h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
          >
            <option value="">All Status</option>
            <option value="sent">Sent</option>
            <option value="simulated">Simulated (Test)</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <button
          onClick={fetchLogs}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Type</th>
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
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No message logs yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {log.client_name || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.phone}</td>
                    <td className="px-4 py-3 text-xs uppercase text-slate-500">
                      {log.message_type}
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
      </div>
    </div>
  );
}
