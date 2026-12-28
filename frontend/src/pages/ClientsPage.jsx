import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Plus,
  Upload,
  Download,
  Search,
  Send,
  Pencil,
  Trash2,
  X,
  Loader2,
  FileSpreadsheet,
  Smartphone,
} from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import { parseClientSheet } from '../utils/excelImport';

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  company: '',
  status: 'active',
  notes: '',
};

export default function ClientsPage({ notify, askConfirm }) {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sendStatusFilter, setSendStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const [sendingId, setSendingId] = useState(null);
  const [sendingSmsId, setSendingSmsId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [columnMap, setColumnMap] = useState({ nameCol: -1, phoneCol: -1, emailCol: -1 });
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const fetchClients = (targetPage = page, targetPerPage = perPage) => {
    setLoading(true);
    api
      .get('/clients', {
        params: {
          search,
          status: statusFilter,
          send_status: sendStatusFilter,
          page: targetPage,
          per_page: targetPerPage,
        },
      })
      .then((res) => {
        setClients(res.data.data || []);
        setPagination(res.data.pagination || null);
        setSelectedIds([]);
        setSelectAllMatching(false);
      })
      .catch(() => notify('error', 'Failed to load clients'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchClients(1, perPage);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, sendStatusFilter, perPage]);

  const toggleSelect = (id) => {
    setSelectAllMatching(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    setSelectAllMatching(false);
    if (selectedIds.length === clients.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(clients.map((c) => c.id));
    }
  };

  const openCreate = () => {
    setEditingClient(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (client) => {
    setEditingClient(client);
    setForm({
      name: client.name || '',
      phone: client.phone || '',
      email: client.email || '',
      company: client.company || '',
      status: client.status || 'active',
      notes: client.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingClient) {
        await api.put(`/clients/${editingClient.id}`, form);
        notify('success', 'Client updated');
      } else {
        await api.post('/clients', form);
        notify('success', 'Client added');
      }
      setModalOpen(false);
      fetchClients();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save client');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (client) => {
    askConfirm({
      title: 'Delete Client',
      message: `Are you sure you want to delete ${client.name}? This action cannot be undone.`,
      confirmLabel: 'Delete Client',
      onConfirm: async () => {
        try {
          await api.delete(`/clients/${client.id}`);
          notify('success', `${client.name} deleted successfully`);
          setSelectedIds((prev) => prev.filter((id) => id !== client.id));
          fetchClients();
        } catch {
          notify('error', 'Failed to delete client');
        }
      },
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0 && !selectAllMatching) return;
    const countLabel = selectAllMatching ? pagination?.total || selectedIds.length : selectedIds.length;
    askConfirm({
      title: 'Delete Selected Clients',
      message: `Are you sure you want to delete ${countLabel} selected client(s) across ${selectAllMatching ? 'all pages' : 'this selection'}?`,
      confirmLabel: `Delete (${countLabel})`,
      onConfirm: async () => {
        setBulkDeleting(true);
        try {
          const payload = selectAllMatching
            ? {
                all_matching: true,
                search,
                status: statusFilter,
                send_status: sendStatusFilter,
              }
            : { client_ids: selectedIds };
          const res = await api.post('/clients/bulk-delete', payload);
          notify('success', res.data.message);
          setSelectedIds([]);
          setSelectAllMatching(false);
          fetchClients(1, perPage);
        } catch (err) {
          notify('error', err.response?.data?.message || 'Failed to delete selected clients');
        } finally {
          setBulkDeleting(false);
        }
      },
    });
  };

  const handleNavigateCampaign = async (targetPath) => {
    if (!selectAllMatching) {
      navigate(targetPath, { state: { selectedIds } });
      return;
    }
    try {
      const res = await api.get('/clients', {
        params: {
          search,
          status: statusFilter,
          send_status: sendStatusFilter,
          per_page: 'all',
        },
      });
      const allIds = (res.data.data || []).map((c) => c.id);
      navigate(targetPath, { state: { selectedIds: allIds } });
    } catch {
      notify('error', 'Failed to load all matching contacts');
    }
  };

  // 1-Click Direct Send (WhatsApp)
  const handleQuickSend = async (client) => {
    setSendingId(client.id);
    try {
      const res = await api.post(`/whatsapp/send/${client.id}`, { channel: 'whatsapp' });
      notify('success', `${client.name}: ${res.data.message}`);
      fetchClients();
    } catch (err) {
      notify('error', err.response?.data?.message || 'WhatsApp send failed');
    } finally {
      setSendingId(null);
    }
  };

  // 1-Click Normal SMS Send
  const handleQuickSms = async (client) => {
    setSendingSmsId(client.id);
    try {
      const res = await api.post(`/whatsapp/send/${client.id}`, { channel: 'sms' });
      notify('success', `${client.name}: ${res.data.message}`);
      fetchClients();
    } catch (err) {
      notify('error', err.response?.data?.message || 'SMS send failed');
    } finally {
      setSendingSmsId(null);
    }
  };

  const handleImportFileChange = async (file) => {
    setImportFile(file || null);
    setImportResult(null);
    setImportPreview(null);
    setColumnMap({ nameCol: -1, phoneCol: -1, emailCol: -1 });
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseClientSheet(buffer);
      if (!parsed.dataRows.length) {
        notify('error', 'Excel / CSV sheet is empty');
        return;
      }
      setImportPreview(parsed);
      setColumnMap(parsed.detected);
    } catch {
      notify('error', 'Unable to read Excel / CSV file');
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!importFile || !importPreview) return;
    if (columnMap.nameCol < 0 || columnMap.phoneCol < 0) {
      notify('error', 'Please select both Name and Mobile Number columns');
      return;
    }

    setImporting(true);
    setImportResult(null);

    try {
      const rows = importPreview.dataRows
        .map((row) => ({
          name: String(row[columnMap.nameCol] ?? '').trim(),
          phone: String(row[columnMap.phoneCol] ?? '').trim(),
          ...(columnMap.emailCol >= 0
            ? { email: String(row[columnMap.emailCol] ?? '').trim() }
            : {}),
        }))
        .filter((r) => r.name !== '' || r.phone !== '');

      if (!rows.length) {
        notify('error', 'No client rows found in the selected columns');
        setImporting(false);
        return;
      }

      const res = await api.post('/clients/import', { clients: rows });
      setImportResult(res.data);
      const allSkipped = res.data.imported === 0 && res.data.updated === 0 && res.data.skipped > 0;
      notify(allSkipped ? 'error' : 'success', res.data.message);
      fetchClients();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const handleExport = () => {
    if (clients.length === 0) {
      notify('error', 'No clients to export for current filter');
      return;
    }
    const hasAnyEmail = clients.some((c) => Boolean(c.email));
    const exportRows = clients.map((c) => ({
      Name: c.name,
      'Mobile Number': c.phone,
      ...(hasAnyEmail ? { Email: c.email || '' } : {}),
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clients');
    const dateStr = new Date().toISOString().slice(0, 10);
    const suffix = sendStatusFilter ? `-${sendStatusFilter.replace('_', '-')}` : '';
    XLSX.writeFile(workbook, `clients${suffix}-${dateStr}.xlsx`);
  };

  const handleDownloadSample = () => {
    const sampleRows = [
      { Name: 'Rahul Sharma', 'Mobile Number': '919876543210', Email: 'rahul@example.com' },
      { Name: 'Priya Verma', 'Mobile Number': '919812345678', Email: '' },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Clients');
    XLSX.writeFile(workbook, 'clients-sample.xlsx');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            value={sendStatusFilter}
            onChange={(e) => setSendStatusFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Delivery</option>
            <option value="sent">Sent</option>
            <option value="not_sent">Not Sent</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setImportResult(null);
              setImportFile(null);
              setImportPreview(null);
              setColumnMap({ nameCol: -1, phoneCol: -1, emailCol: -1 });
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
          >
            <Upload className="w-4 h-4" />
            Import Excel
          </button>

          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-900">
            <span>
              {selectAllMatching
                ? `All ${pagination?.total ?? selectedIds.length} matching client(s) selected`
                : `${selectedIds.length} client(s) on this page selected`}
            </span>
            {!selectAllMatching &&
              selectedIds.length === clients.length &&
              (pagination?.total ?? 0) > clients.length && (
                <button
                  type="button"
                  onClick={() => setSelectAllMatching(true)}
                  className="text-xs font-bold text-emerald-700 underline hover:text-emerald-900 cursor-pointer"
                >
                  Select all {pagination.total} matching clients
                </button>
              )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white cursor-pointer"
            >
              {bulkDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              {bulkDeleting
                ? 'Deleting...'
                : selectAllMatching
                  ? `Delete All (${pagination?.total ?? selectedIds.length})`
                  : 'Delete Selected'}
            </button>
            <button
              onClick={() => handleNavigateCampaign('/campaigns/sms')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Send SMS
            </button>
            <button
              onClick={() => handleNavigateCampaign('/campaigns/whatsapp')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={clients.length > 0 && selectedIds.length === clients.length}
                    onChange={toggleAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">WhatsApp Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    Loading clients...
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    No clients found. Add a client or Import Excel to get started.
                  </td>
                </tr>
              ) : (
                clients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(client.id)}
                        onChange={() => toggleSelect(client.id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{client.name}</p>
                      {client.email && <p className="text-xs text-slate-500">{client.email}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{client.phone}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            client.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {client.status}
                        </span>
                        {client.sent_count > 0 ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700">
                            Sent ({client.sent_count})
                          </span>
                        ) : client.failed_count > 0 ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700">
                            Failed
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">
                            Not Sent
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(client)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(client)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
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
            fetchClients(nextPage, perPage);
          }}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">
                {editingClient ? 'Edit Client' : 'Add Client'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  WhatsApp Phone * (with country code, e.g. 919876543210)
                </label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Import Clients (Excel / CSV)</h3>
              <button onClick={() => setImportOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Excel columns: <code>Name</code>, <code>Mobile Number</code>, and{' '}
              <code>Email</code> (Optional). Supports <code>.xlsx</code>, <code>.xls</code>,{' '}
              <code>.csv</code>. Sheets without Email are accepted automatically.
            </p>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:underline"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download Sample Excel (.xlsx)
            </button>

            <form onSubmit={handleImport} className="space-y-3">
              <input
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                required
                onChange={(e) => handleImportFileChange(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
              />
              {importPreview && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium text-slate-800">
                      {importPreview.dataRows.length} row{importPreview.dataRows.length === 1 ? '' : 's'} detected
                    </span>
                    {importPreview.hasHeader && importPreview.headerRowNumber > 1 && (
                      <span className="text-[11px] text-slate-500">
                        Header on row {importPreview.headerRowNumber}
                      </span>
                    )}
                    {!importPreview.hasHeader && (
                      <span className="text-[11px] text-amber-600 font-medium">No header row detected</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 font-medium shrink-0">Name Column *</span>
                      <select
                        value={columnMap.nameCol}
                        onChange={(e) => setColumnMap((m) => ({ ...m, nameCol: Number(e.target.value) }))}
                        className="w-44 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-800"
                      >
                        <option value={-1}>-- Select column --</option>
                        {importPreview.headers.map((h, idx) => (
                          <option key={idx} value={idx}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 font-medium shrink-0">Mobile Column *</span>
                      <select
                        value={columnMap.phoneCol}
                        onChange={(e) => setColumnMap((m) => ({ ...m, phoneCol: Number(e.target.value) }))}
                        className="w-44 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-800"
                      >
                        <option value={-1}>-- Select column --</option>
                        {importPreview.headers.map((h, idx) => (
                          <option key={idx} value={idx}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 shrink-0">Email (Optional)</span>
                      <select
                        value={columnMap.emailCol}
                        onChange={(e) => setColumnMap((m) => ({ ...m, emailCol: Number(e.target.value) }))}
                        className="w-44 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-800"
                      >
                        <option value={-1}>-- None --</option>
                        {importPreview.headers.map((h, idx) => (
                          <option key={idx} value={idx}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {columnMap.nameCol >= 0 && columnMap.phoneCol >= 0 && importPreview.dataRows[0] && (
                    <p className="text-[11px] text-slate-500 truncate pt-1 border-t border-slate-200">
                      Sample: <span className="font-medium text-slate-700">{importPreview.dataRows[0][columnMap.nameCol] || '—'}</span>
                      {' • '}
                      <span className="font-medium text-slate-700">{importPreview.dataRows[0][columnMap.phoneCol] || '—'}</span>
                    </p>
                  )}
                </div>
              )}
              {importResult && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                  <p className="font-medium">{importResult.message}</p>
                  {importResult.errors?.length > 0 && (
                    <ul className="list-disc pl-4 text-rose-600">
                      {importResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importing || !importFile || !importPreview || columnMap.nameCol < 0 || columnMap.phoneCol < 0}
                  className="px-4 py-2 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                >
                  {importing ? 'Importing...' : 'Upload & Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
