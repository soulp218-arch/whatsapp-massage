import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import api from '../api/axios';

const emptyPlan = {
  name: '',
  description: '',
  price_inr: 999,
  yearly_price_inr: 9590,
  duration_days: 30,
  total_credits: 1000,
  daily_limit: 200,
  featuresText: '1-Click WhatsApp & SMS\nExcel Import & Export',
  is_trial: false,
  has_calling: false,
  is_active: true,
};

export default function AdminPlansPage({ notify, askConfirm }) {
  const [plans, setPlans] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyPlan);

  const fetchPlans = () => {
    api.get('/admin/plans').then((res) => setPlans(res.data.data || []));
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const openEdit = (plan) => {
    setEditing(plan);
    setForm({
      name: plan.name,
      description: plan.description || '',
      price_inr: plan.price_inr,
      yearly_price_inr: plan.yearly_price_inr ?? Math.round(plan.price_inr * 12 * 0.8),
      duration_days: plan.duration_days,
      total_credits: plan.total_credits,
      daily_limit: plan.daily_limit,
      featuresText: (plan.features || []).join('\n'),
      is_trial: Boolean(plan.is_trial),
      has_calling: Boolean(plan.has_calling),
      is_active: Boolean(plan.is_active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      description: form.description,
      price_inr: Number(form.price_inr),
      yearly_price_inr: Number(form.yearly_price_inr),
      duration_days: Number(form.duration_days),
      total_credits: Number(form.total_credits),
      daily_limit: Number(form.daily_limit),
      features: form.featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      is_trial: form.is_trial,
      has_calling: form.has_calling,
      is_active: form.is_active,
    };

    try {
      if (editing) {
        await api.put(`/admin/plans/${editing.id}`, payload);
        notify('success', 'Plan updated');
      } else {
        await api.post('/admin/plans', payload);
        notify('success', 'Plan created');
      }
      setModalOpen(false);
      fetchPlans();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save plan');
    }
  };

  const handleDelete = (plan) => {
    askConfirm({
      title: 'Delete Plan',
      message: `Are you sure you want to delete ${plan.name}?`,
      confirmLabel: 'Delete Plan',
      onConfirm: async () => {
        try {
          await api.delete(`/admin/plans/${plan.id}`);
          notify('success', 'Plan deleted successfully');
          fetchPlans();
        } catch (err) {
          notify('error', err.response?.data?.message || 'Delete failed');
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Manage Subscription Plans</h3>
          <p className="text-xs text-slate-500">
            Configure 7-Day Free Trial, Basic, Standard &amp; Premium limits and Razorpay pricing.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setForm(emptyPlan);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          New Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((p) => (
          <div
            key={p.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 text-sm">{p.name}</h4>
                <div className="flex items-center gap-1.5">
                  {p.has_calling && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                      Calling CRM
                    </span>
                  )}
                  {p.is_trial && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700">
                      Trial
                    </span>
                  )}
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900">
                ₹{p.price_inr}
                <span className="text-xs font-normal text-slate-400"> / mo</span>
              </p>
              {!p.is_trial && (
                <p className="text-xs text-emerald-700 font-medium">
                  Yearly: ₹{(p.yearly_price_inr ?? Math.round(p.price_inr * 12 * 0.8)).toLocaleString()} / yr
                </p>
              )}
              <p className="text-xs text-slate-500">
                {p.duration_days} days · {p.total_credits} credits · {p.daily_limit}/day
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => openEdit(p)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              {!p.is_trial && (
                <button
                  onClick={() => handleDelete(p)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editing ? `Edit ${editing.name}` : 'Create Plan'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.price_inr}
                    onChange={(e) => setForm({ ...form, price_inr: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Yearly (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.yearly_price_inr}
                    onChange={(e) => setForm({ ...form, yearly_price_inr: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Days
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.duration_days}
                    onChange={(e) => setForm({ ...form, duration_days: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Credits
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.total_credits}
                    onChange={(e) => setForm({ ...form, total_credits: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Daily Send Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.daily_limit}
                    onChange={(e) => setForm({ ...form, daily_limit: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.featuresText}
                  onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.has_calling)}
                  onChange={(e) => setForm({ ...form, has_calling: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Include Telecalling CRM &amp; Admin Notes Module
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white"
                >
                  Save Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
