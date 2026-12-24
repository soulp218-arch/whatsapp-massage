import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  Upload,
  ListFilter,
  ClipboardPaste,
  CheckSquare,
  Loader2,
  Users,
  X,
} from 'lucide-react';
import api from '../api/axios';

export default function RecipientSelector({
  clients,
  selectedIds,
  onChangeSelected,
  onClientsUpdated,
  notify,
  accent = 'emerald',
}) {
  const [tab, setTab] = useState('filter'); // 'filter' | 'excel' | 'paste' | 'manual'
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [resolving, setResolving] = useState(false);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const activeClients = useMemo(
    () => clients.filter((c) => c.status === 'active'),
    [clients]
  );
  const notSentClients = useMemo(
    () => clients.filter((c) => !c.sent_count || c.sent_count === 0),
    [clients]
  );
  const failedClients = useMemo(
    () => clients.filter((c) => c.failed_count > 0),
    [clients]
  );

  const toggleClient = (id) => {
    onChangeSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applySegment = (list, label) => {
    const ids = list.map((c) => c.id);
    onChangeSelected(ids);
    notify?.('success', `Selected ${ids.length} ${label}`);
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });

      if (!rows.length) {
        notify?.('error', 'Uploaded Excel / CSV file is empty');
        return;
      }

      const res = await api.post('/clients/import', { clients: rows });
      const ids = res.data.client_ids || [];
      onChangeSelected(ids);
      onClientsUpdated?.();
      notify?.('success', `Selected ${ids.length} contact(s) from ${file.name}`);
    } catch (err) {
      notify?.('error', err.response?.data?.message || 'Excel upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleResolvePaste = async () => {
    const rawPhones = pasteText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawPhones.length === 0) {
      notify?.('error', 'Paste at least one phone number');
      return;
    }

    setResolving(true);
    try {
      const res = await api.post('/clients/resolve-phones', { phones: rawPhones });
      const ids = res.data.client_ids || [];
      onChangeSelected(ids);
      onClientsUpdated?.();
      notify?.('success', res.data.message);
    } catch (err) {
      notify?.('error', err.response?.data?.message || 'Failed to match numbers');
    } finally {
      setResolving(false);
    }
  };

  const activePill =
    accent === 'sky'
      ? 'bg-sky-600 text-white'
      : 'bg-emerald-600 text-white';

  const tabItems = [
    { id: 'filter', label: 'Smart Filter', icon: ListFilter },
    { id: 'excel', label: 'Excel List', icon: Upload },
    { id: 'paste', label: 'Paste Numbers', icon: ClipboardPaste },
    { id: 'manual', label: 'Manual', icon: CheckSquare },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col gap-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-500" />
          <h4 className="font-semibold text-sm text-slate-900">
            Target Recipients ({clients.length})
          </h4>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              selectedIds.length > 0
                ? accent === 'sky'
                  ? 'bg-sky-50 text-sky-700'
                  : 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {selectedIds.length} selected
          </span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSelected([])}
              className="text-xs text-rose-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
        {tabItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
              tab === id ? activePill : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3 h-3 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Smart Filter (1-Click Bulk Segments) */}
      {tab === 'filter' && (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-500">
            1-click select large groups without scrolling checkboxes (works for 1,000+ contacts):
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applySegment(activeClients, 'active contact(s)')}
              className="p-3 rounded-xl border border-slate-200 hover:border-emerald-400 bg-slate-50/70 hover:bg-emerald-50/40 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-900">All Active</p>
              <p className="text-[11px] text-slate-500">{activeClients.length} contacts</p>
            </button>
            <button
              type="button"
              onClick={() => applySegment(clients, 'contact(s)')}
              className="p-3 rounded-xl border border-slate-200 hover:border-emerald-400 bg-slate-50/70 hover:bg-emerald-50/40 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-900">All Contacts</p>
              <p className="text-[11px] text-slate-500">{clients.length} contacts</p>
            </button>
            <button
              type="button"
              onClick={() => applySegment(notSentClients, 'not-sent contact(s)')}
              className="p-3 rounded-xl border border-slate-200 hover:border-amber-400 bg-slate-50/70 hover:bg-amber-50/40 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-900">Not Sent Yet</p>
              <p className="text-[11px] text-slate-500">{notSentClients.length} contacts</p>
            </button>
            <button
              type="button"
              onClick={() => applySegment(failedClients, 'failed contact(s)')}
              className="p-3 rounded-xl border border-slate-200 hover:border-rose-400 bg-slate-50/70 hover:bg-rose-50/40 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-900">Failed WhatsApp</p>
              <p className="text-[11px] text-slate-500">{failedClients.length} contacts</p>
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Upload Excel List Directly */}
      {tab === 'excel' && (
        <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center">
          <p className="text-xs text-slate-600">
            Upload a separate <code>.xlsx</code>, <code>.xls</code>, or <code>.csv</code> list
            (Name &amp; Mobile Number) — only those contacts will be selected!
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {uploading ? 'Processing Sheet...' : 'Choose Excel / CSV File'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={uploading}
              onChange={handleExcelUpload}
            />
          </label>
        </div>
      )}

      {/* Tab 3: Paste Random Numbers */}
      {tab === 'paste' && (
        <div className="space-y-2.5">
          <p className="text-[11px] text-slate-500">
            Paste random mobile numbers (one per line or comma-separated). Existing contacts match
            automatically; new numbers are added.
          </p>
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'919876543210\n919812345678\n9823456789'}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
          <button
            type="button"
            onClick={handleResolvePaste}
            disabled={resolving}
            className={`w-full py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${activePill}`}
          >
            {resolving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {resolving ? 'Matching...' : 'Match & Select Numbers'}
          </button>
        </div>
      )}

      {/* Tab 4: Manual Search & Pick */}
      {tab === 'manual' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or phone..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={() => onChangeSelected(filteredClients.map((c) => c.id))}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
            >
              Select ({filteredClients.length})
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {filteredClients.slice(0, 100).map((client) => (
              <label
                key={client.id}
                className="flex items-center justify-between gap-3 py-2 cursor-pointer hover:bg-slate-50 px-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(client.id)}
                    onChange={() => toggleClient(client.id)}
                    className="rounded border-slate-300"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{client.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{client.phone}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 w-2 h-2 rounded-full ${
                    client.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </label>
            ))}
            {filteredClients.length > 100 && (
              <p className="text-[11px] text-slate-400 text-center py-2">
                Showing first 100 matches — use Search or Smart Filter for all {filteredClients.length}.
              </p>
            )}
            {filteredClients.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-6">No matching contacts.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
