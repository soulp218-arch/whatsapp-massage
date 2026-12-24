import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Phone,
  Upload,
  Download,
  Plus,
  Search,
  Trash2,
  History,
  MessageSquareText,
  CheckCircle2,
  PhoneOff,
  Clock,
  PhoneCall,
  Sparkles,
  X,
  UserCheck,
  ArrowLeft,
  Users,
  FolderOpen,
} from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';

const STATUS_META = {
  pending: { label: 'Pending', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  connected: { label: 'Connected', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  not_answered: { label: 'Not Answered', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  busy: { label: 'Busy', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  callback: { label: 'Callback', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  interested: { label: 'Interested', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  not_interested: { label: 'Not Interested', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const QUICK_NOTES = [
  'Call not answered — retry later',
  'Number busy right now',
  'Callback requested tomorrow',
  'Interested — send pricing details',
  'Switched off / unreachable',
  'Not interested at the moment',
];

export default function CallingPage({ user, notify, askConfirm }) {
  const isSuperAdmin = user?.role === 'super_admin';
  const fileInputRef = useRef(null);

  // Super Admin 2-level navigation: 'accounts' directory vs 'sheet' leads view
  const [adminView, setAdminView] = useState(isSuperAdmin ? 'accounts' : 'sheet');
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // Customer Accounts Directory state (for 50+ / 500+ users)
  const [accounts, setAccounts] = useState([]);
  const [accountsPagination, setAccountsPagination] = useState(null);
  const [accountsPage, setAccountsPage] = useState(1);
  const [accountsPerPage, setAccountsPerPage] = useState(25);
  const [accountSearch, setAccountSearch] = useState('');
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Calling Leads Sheet state
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({ all: 0 });
  const [leadsPagination, setLeadsPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [selectedIds, setSelectedIds] = useState([]);

  // Add Lead Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', phone: '', email: '' });
  const [savingLead, setSavingLead] = useState(false);

  // Update Status & Note Modal
  const [editingLead, setEditingLead] = useState(null);
  const [editStatus, setEditStatus] = useState('pending');
  const [editNote, setEditNote] = useState('');
  const [updatingCall, setUpdatingCall] = useState(false);

  // Call History Modal
  const [historyLead, setHistoryLead] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchAccounts = async (targetPage = accountsPage, targetPerPage = accountsPerPage) => {
    if (!isSuperAdmin) return;
    setLoadingAccounts(true);
    try {
      const res = await api.get('/admin/calling/accounts', {
        params: {
          search: accountSearch.trim(),
          page: targetPage,
          per_page: targetPerPage,
        },
      });
      setAccounts(res.data?.data || []);
      setAccountsPagination(res.data?.pagination || null);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to load customer accounts.');
    } finally {
      setLoadingAccounts(false);
    }
  };

  const fetchLeads = async (targetPage = page, targetPerPage = perPage) => {
    setLoading(true);
    try {
      const params = {
        page: targetPage,
        per_page: targetPerPage,
      };
      if (statusFilter !== 'all') params.call_status = statusFilter;
      if (search.trim()) params.search = search.trim();
      if (isSuperAdmin && selectedCustomer?.id) params.user_id = selectedCustomer.id;

      const res = await api.get('/calling', { params });
      const paginated = res.data?.data;
      setLeads(paginated?.data || []);
      setLeadsPagination({
        current_page: paginated?.current_page || 1,
        last_page: paginated?.last_page || 1,
        per_page: paginated?.per_page || targetPerPage,
        total: paginated?.total || 0,
        from: paginated?.from || 0,
        to: paginated?.to || 0,
      });
      setPage(paginated?.current_page || 1);
      setStats(res.data?.stats || { all: 0 });
      setSelectedIds([]);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to load calling sheet.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin || adminView !== 'accounts') return undefined;
    const timer = setTimeout(() => {
      setAccountsPage(1);
      fetchAccounts(1, accountsPerPage);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, adminView, accountSearch, accountsPerPage]);

  useEffect(() => {
    if (isSuperAdmin && adminView !== 'sheet') return undefined;
    const timer = setTimeout(() => {
      setPage(1);
      fetchLeads(1, perPage);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminView, selectedCustomer?.id, statusFilter, search, perPage]);

  const openCustomerSheet = (customer) => {
    setSelectedCustomer(customer);
    setStatusFilter('all');
    setSearch('');
    setPage(1);
    setAdminView('sheet');
  };

  const openAllLeadsSheet = () => {
    setSelectedCustomer(null);
    setStatusFilter('all');
    setSearch('');
    setPage(1);
    setAdminView('sheet');
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      const parsed = rows
        .map((row) => {
          const normalized = {};
          Object.keys(row).forEach((k) => {
            normalized[k.trim().toLowerCase()] = row[k];
          });
          const name = String(
            normalized.name || normalized['client name'] || normalized['full name'] || ''
          ).trim();
          const phone = String(
            normalized.phone ||
              normalized['mobile'] ||
              normalized['mobile number'] ||
              normalized['whatsapp'] ||
              normalized['whatsapp phone'] ||
              normalized['contact'] ||
              ''
          ).trim();
          const email = String(normalized.email || normalized['email address'] || '').trim();
          return { name, phone, email: email || null };
        })
        .filter((r) => r.name && r.phone);

      if (parsed.length === 0) {
        notify('error', 'No valid rows found. Include "Name" and "Mobile Number" columns.');
        return;
      }

      const payload = { leads: parsed };
      if (isSuperAdmin && selectedCustomer?.id) {
        payload.user_id = selectedCustomer.id;
      }

      const res = await api.post('/calling/import', payload);
      notify('success', res.data?.message || `Imported ${parsed.length} leads.`);
      fetchLeads(1, perPage);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Excel import failed.');
    }
  };

  const handleExportExcel = () => {
    if (leads.length === 0) {
      notify('info', 'No calling leads to export on this page.');
      return;
    }

    const exportRows = leads.map((lead) => {
      const row = {
        Name: lead.name,
        'Mobile Number': lead.phone,
        Email: lead.email || '',
        'Call Status': STATUS_META[lead.call_status]?.label || lead.call_status,
        'Admin Note': lead.admin_note || '',
        'Called By': lead.called_by || '',
        'Last Called At': lead.last_called_at
          ? new Date(lead.last_called_at).toLocaleString()
          : '',
      };
      if (isSuperAdmin) {
        row.Customer = lead.user?.name || '';
      }
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Calling Sheet');
    XLSX.writeFile(wb, `calling-sheet-${statusFilter}.xlsx`);
    notify('success', `Exported ${exportRows.length} calling leads.`);
  };

  const handleAddLead = async (e) => {
    e.preventDefault();
    setSavingLead(true);
    try {
      const payload = { ...newLead };
      if (isSuperAdmin && selectedCustomer?.id) {
        payload.user_id = selectedCustomer.id;
      }
      await api.post('/calling', payload);
      notify('success', 'Calling lead added.');
      setShowAddModal(false);
      setNewLead({ name: '', phone: '', email: '' });
      fetchLeads(1, perPage);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to add calling lead.');
    } finally {
      setSavingLead(false);
    }
  };

  const openCallModal = (lead) => {
    setEditingLead(lead);
    setEditStatus(lead.call_status || 'pending');
    setEditNote(lead.admin_note || '');
  };

  const handleSaveCallUpdate = async (e) => {
    e.preventDefault();
    if (!editingLead) return;
    setUpdatingCall(true);
    try {
      const res = await api.put(`/calling/${editingLead.id}`, {
        call_status: editStatus,
        admin_note: editNote,
      });
      notify('success', res.data?.message || 'Call status & note updated.');
      setEditingLead(null);
      fetchLeads(page, perPage);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to update call status.');
    } finally {
      setUpdatingCall(false);
    }
  };

  const openHistoryModal = async (lead) => {
    setHistoryLead(lead);
    setLoadingHistory(true);
    try {
      const res = await api.get(`/calling/${lead.id}/history`);
      setHistoryLogs(res.data?.data || []);
    } catch {
      notify('error', 'Could not load call history.');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteOne = (lead) => {
    askConfirm({
      title: 'Delete Calling Lead',
      message: `Remove ${lead.name} (${lead.phone}) and its call history?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await api.delete(`/calling/${lead.id}`);
          notify('success', 'Calling lead deleted.');
          fetchLeads(page, perPage);
        } catch {
          notify('error', 'Failed to delete lead.');
        }
      },
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    askConfirm({
      title: 'Delete Selected Leads',
      message: `Delete ${selectedIds.length} selected calling lead(s)? This cannot be undone.`,
      confirmLabel: 'Delete Selected',
      onConfirm: async () => {
        try {
          await api.post('/calling/bulk-delete', { ids: selectedIds });
          notify('success', `Deleted ${selectedIds.length} lead(s).`);
          fetchLeads(1, perPage);
        } catch {
          notify('error', 'Bulk delete failed.');
        }
      },
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l.id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // SUPER ADMIN: 50+ Registered Customer Accounts Directory
  if (isSuperAdmin && adminView === 'accounts') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Users className="h-3.5 w-3.5" />
              Super Admin Calling Desk
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Customer Calling Accounts
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select any registered customer account to open their calling sheet, dial leads, and leave live Admin Notes.
            </p>
          </div>

          <button
            type="button"
            onClick={openAllLeadsSheet}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <PhoneCall className="h-4 w-4" />
            View All Leads Combined
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              placeholder="Search customer by name, email or phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Customer Account</th>
                  <th className="px-4 py-3.5">Total Numbers</th>
                  <th className="px-4 py-3.5">Pending</th>
                  <th className="px-4 py-3.5">Not Answered</th>
                  <th className="px-4 py-3.5">Callback / Interested</th>
                  <th className="px-4 py-3.5">Last Activity</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingAccounts ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      Loading customer accounts...
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      No matching customer accounts found.
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => (
                    <tr key={acc.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{acc.name}</div>
                        <div className="text-xs text-slate-400">
                          {acc.email} {acc.phone ? `· ${acc.phone}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                          {acc.total_leads ?? 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {acc.pending_leads ?? 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                          {acc.not_answered_leads ?? 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            {acc.callback_leads ?? 0} Callback
                          </span>
                          <span className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                            {acc.interested_leads ?? 0} Interested
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {acc.last_called_at
                          ? new Date(acc.last_called_at).toLocaleString()
                          : 'Not called yet'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openCustomerSheet(acc)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          Open Calling Sheet
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={accountsPagination}
            onPageChange={(nextPage) => {
              setAccountsPage(nextPage);
              fetchAccounts(nextPage, accountsPerPage);
            }}
            onPerPageChange={(nextPerPage) => {
              setAccountsPerPage(nextPerPage);
              setAccountsPage(1);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setAdminView('accounts')}
              className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to All Customer Accounts
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <PhoneCall className="h-3.5 w-3.5" />
              {isSuperAdmin
                ? selectedCustomer
                  ? `Customer Sheet: ${selectedCustomer.name}`
                  : 'Super Admin Calling Desk (All Accounts)'
                : 'Telecalling Sheet & Live Notes'}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {isSuperAdmin
              ? selectedCustomer
                ? `${selectedCustomer.name} — Calling Sheet`
                : 'All Customer Calling Sheets'
              : 'Calling CRM & Admin Notes'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isSuperAdmin
              ? selectedCustomer
                ? `Viewing numbers uploaded by ${selectedCustomer.name} (${selectedCustomer.email}). Call updates & notes sync live to their panel.`
                : 'Combined view across all customer accounts. Mark call outcomes and leave live notes.'
              : 'Upload your calling Excel sheet, track which leads have been called, and read live Admin / Caller notes & call history.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleImportExcel}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Upload className="h-4 w-4 text-emerald-600" />
            Import Calling Sheet
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-500" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            statusFilter === 'all'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          All ({stats.all ?? 0})
        </button>
        {Object.entries(STATUS_META).map(([key, meta]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === key
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {meta.label} ({stats[key] ?? 0})
          </button>
        ))}
      </div>

      {/* Search & Bulk Actions */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email or admin note..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"
          />
        </div>

        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={handleBulkDelete}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Selected ({selectedIds.length})
          </button>
        )}
      </div>

      {/* Calling Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={leads.length > 0 && selectedIds.length === leads.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                </th>
                <th className="px-4 py-3.5">Lead</th>
                <th className="px-4 py-3.5">Phone</th>
                {isSuperAdmin && !selectedCustomer && <th className="px-4 py-3.5">Account</th>}
                <th className="px-4 py-3.5">Call Status</th>
                <th className="px-4 py-3.5">Admin / Caller Note</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={isSuperAdmin && !selectedCustomer ? 7 : 6}
                    className="px-4 py-12 text-center text-slate-400"
                  >
                    Loading calling sheet...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td
                    colSpan={isSuperAdmin && !selectedCustomer ? 7 : 6}
                    className="px-4 py-12 text-center"
                  >
                    <PhoneOff className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-700">No calling leads found</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Import an Excel sheet or add a lead to start telecalling.
                    </p>
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const meta = STATUS_META[lead.call_status] || STATUS_META.pending;
                  return (
                    <tr key={lead.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={() => toggleSelect(lead.id)}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{lead.name}</div>
                        {lead.email && <div className="text-xs text-slate-400">{lead.email}</div>}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-700">
                        <a
                          href={`tel:${lead.phone}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 transition hover:bg-emerald-100"
                          title="Click to dial"
                        >
                          <Phone className="h-3 w-3" />
                          {lead.phone}
                        </a>
                      </td>
                      {isSuperAdmin && !selectedCustomer && (
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => lead.user && openCustomerSheet(lead.user)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                          >
                            <UserCheck className="h-3 w-3 text-slate-500" />
                            {lead.user?.name || 'Unknown'}
                          </button>
                        </td>
                      )}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {lead.last_called_at && (
                          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            {new Date(lead.last_called_at).toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        {lead.admin_note ? (
                          <div>
                            <p className="text-xs font-medium text-slate-700">{lead.admin_note}</p>
                            {lead.called_by && (
                              <span className="text-[11px] text-slate-400">
                                Note by {lead.called_by}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">No note yet</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCallModal(lead)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                          >
                            <MessageSquareText className="h-3.5 w-3.5" />
                            Mark Call / Note
                          </button>
                          <button
                            type="button"
                            onClick={() => openHistoryModal(lead)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                            title="View Call History"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOne(lead)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete Lead"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          pagination={leadsPagination}
          onPageChange={(nextPage) => fetchLeads(nextPage, perPage)}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add Calling Lead</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddLead} className="mt-4 space-y-4">
              {isSuperAdmin && selectedCustomer && (
                <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                  Adding to: <strong>{selectedCustomer.name}</strong>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name *</label>
                <input
                  required
                  type="text"
                  value={newLead.name}
                  onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                  placeholder="e.g. Rajesh Kumar"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Mobile Number *
                </label>
                <input
                  required
                  type="text"
                  value={newLead.phone}
                  onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={newLead.email}
                  onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                  placeholder="client@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLead}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {savingLead ? 'Saving...' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Call Status & Admin Note Modal */}
      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Update Call Outcome & Note</h3>
                <p className="text-xs text-slate-500">
                  {editingLead.name} • {editingLead.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCallUpdate} className="mt-5 space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Call Status
                </label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STATUS_META).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEditStatus(key)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        editStatus === key
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quick Note Presets
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditNote(preset)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <Sparkles className="h-3 w-3" />
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Admin / Caller Note (Visible on Customer Sheet)
                </label>
                <textarea
                  rows={3}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Write call remarks, e.g., Call not answered, callback at 5 PM..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingCall}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {updatingCall ? 'Saving...' : 'Save Call Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Call History Modal */}
      {historyLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Call History Timeline</h3>
                <p className="text-xs text-slate-500">
                  {historyLead.name} • {historyLead.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryLead(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
              {loadingHistory ? (
                <p className="py-8 text-center text-sm text-slate-400">Loading history...</p>
              ) : historyLogs.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  No call attempts logged yet for this lead.
                </p>
              ) : (
                historyLogs.map((item) => {
                  const meta = STATUS_META[item.status] || STATUS_META.pending;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(item.created_at).toLocaleString()}
                        </span>
                      </div>
                      {item.note && <p className="mt-2 text-xs text-slate-700">{item.note}</p>}
                      <p className="mt-1 text-[11px] text-slate-400">
                        Updated by {item.updated_by_name}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
