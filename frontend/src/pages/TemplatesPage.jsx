import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Send,
  Tag,
  Image as ImageIcon,
  Video,
  FileText,
  Type,
  Link2,
  Phone,
  Copy,
  MessageSquareReply,
  Smartphone,
  CheckCheck,
  List,
  ArrowLeft,
  Loader2,
  Upload,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import api from '../api/axios';

const TEMPLATE_PRESETS = [
  {
    label: 'Welcome Offer',
    name: 'welcome_offer',
    category: 'MARKETING',
    language: 'en_US',
    body: 'Hello {{1}}, welcome to our store! Enjoy flat 20% OFF on your first order.',
    footer: 'Reply STOP to opt out',
  },
  {
    label: 'Festival Flash Sale',
    name: 'festival_flash_sale',
    category: 'MARKETING',
    language: 'en_US',
    body: 'Hi {{1}}, our Festive Flash Sale is LIVE now! Shop before midnight for exclusive savings.',
    footer: 'Limited time offer',
  },
  {
    label: 'Payment Reminder',
    name: 'payment_reminder',
    category: 'UTILITY',
    language: 'en_US',
    body: 'Dear {{1}}, this is a gentle reminder for your pending invoice. Please reply if you need assistance.',
    footer: 'Thank you for your business',
  },
  {
    label: 'Appointment Reminder',
    name: 'appointment_reminder',
    category: 'UTILITY',
    language: 'en_US',
    body: 'Hi {{1}}, reminder for your scheduled appointment tomorrow. Reply YES to confirm your slot.',
    footer: 'We look forward to seeing you',
  },
  {
    label: 'Order Shipped',
    name: 'order_shipped',
    category: 'UTILITY',
    language: 'en_US',
    body: 'Great news {{1}}! Your order has been dispatched and is on its way to you.',
    footer: 'Track anytime on WhatsApp',
  },
  {
    label: 'Customer Feedback',
    name: 'customer_feedback',
    category: 'MARKETING',
    language: 'en_US',
    body: 'Hi {{1}}, thank you for choosing us! We would love to hear your quick feedback on our service.',
    footer: 'Your feedback helps us improve',
  },
];

const INITIAL_FORM = {
  name: '',
  category: 'MARKETING',
  language: 'en_US',
  variable_type: 'number',
  header_type: 'none',
  header_text: '',
  header_media_url: '',
  is_limited_offer: false,
  offer_text: 'Limited-time offer! Ends soon.',
  body: 'Hello {{1}}, thank you for choosing us! Enjoy our latest offer.',
  footer: '',
  buttons: [],
};

export default function TemplatesPage({ notify, askConfirm }) {
  const navigate = useNavigate();
  const [view, setView] = useState('builder'); // 'builder' | 'list'
  const [templates, setTemplates] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [buttonMenuOpen, setButtonMenuOpen] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');

  const fetchTemplates = () => {
    setLoadingList(true);
    api
      .get('/templates')
      .then((res) => setTemplates(res.data.data || []))
      .finally(() => setLoadingList(false));
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const bodyVars = useMemo(() => {
    const matches = form.body.match(/\{\{[^}]+\}\}/g) || [];
    return [...new Set(matches)];
  }, [form.body]);

  const urlButtonCount = form.buttons.filter((b) => b.type === 'URL').length;
  const phoneButtonCount = form.buttons.filter((b) => b.type === 'PHONE_NUMBER').length;

  const handleNameChange = (val) => {
    const sanitized = val.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    setForm((prev) => ({ ...prev, name: sanitized }));
  };

  const handleAddVariable = () => {
    if (bodyVars.length >= 10) {
      notify('error', 'Maximum 10 variables allowed in body.');
      return;
    }
    const nextVar =
      form.variable_type === 'number' ? `{{${bodyVars.length + 1}}}` : '{{name}}';
    setForm((prev) => ({
      ...prev,
      body: `${prev.body}${prev.body && !prev.body.endsWith(' ') ? ' ' : ''}${nextVar}`,
    }));
  };

  const handleAddButton = (type) => {
    setButtonMenuOpen(false);
    if (form.buttons.length >= 10) {
      notify('error', 'Maximum 10 buttons allowed.');
      return;
    }
    if (type === 'URL' && urlButtonCount >= 2) {
      notify('error', 'Only 2 URL buttons are allowed.');
      return;
    }
    if (type === 'PHONE_NUMBER' && phoneButtonCount >= 1) {
      notify('error', 'Only 1 Phone Number button is allowed.');
      return;
    }

    const defaults = {
      QUICK_REPLY: { type: 'QUICK_REPLY', text: 'Interested', value: '' },
      URL: { type: 'URL', text: 'Visit Website', value: 'https://example.com' },
      PHONE_NUMBER: { type: 'PHONE_NUMBER', text: 'Call Us', value: '+919876543210' },
      COPY_CODE: { type: 'COPY_CODE', text: 'Copy Offer Code', value: 'SAVE20' },
    };

    setForm((prev) => ({
      ...prev,
      buttons: [...prev.buttons, defaults[type]],
    }));
  };

  const updateButton = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      buttons: prev.buttons.map((b, i) => (i === idx ? { ...b, [key]: val } : b)),
    }));
  };

  const removeButton = (idx) => {
    setForm((prev) => ({
      ...prev,
      buttons: prev.buttons.filter((_, i) => i !== idx),
    }));
  };

  const handleMediaUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, header_media_url: res.data.url }));
      setUploadedFileName(res.data.name || file.name);
      notify('success', `${file.name} uploaded!`);
    } catch (err) {
      notify('error', err.response?.data?.message || 'File upload failed');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify('error', 'Template name is required.');
      return;
    }
    if (form.footer.includes('{{')) {
      notify('error', 'Variables are not allowed in the footer.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/templates', form);
      notify('success', res.data.message);
      setForm(INITIAL_FORM);
      fetchTemplates();
      setView('list');
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncFromMeta = async () => {
    setSyncingMeta(true);
    try {
      const res = await api.post('/templates/sync-meta');
      notify('success', res.data.message || 'Synced templates from Meta!');
      fetchTemplates();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not sync from Meta');
    } finally {
      setSyncingMeta(false);
    }
  };

  const handleSubmitToMeta = async (id) => {
    setSubmittingId(id);
    try {
      const res = await api.post(`/templates/${id}/submit-meta`);
      notify('success', res.data.message || 'Template submitted to Meta!');
      fetchTemplates();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Meta submission failed');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDelete = (id) => {
    askConfirm({
      title: 'Delete Template',
      message: 'Are you sure you want to delete this WhatsApp template?',
      confirmLabel: 'Delete Template',
      onConfirm: async () => {
        try {
          await api.delete(`/templates/${id}`);
          notify('success', 'Template deleted successfully');
          fetchTemplates();
        } catch {
          notify('error', 'Failed to delete template');
        }
      },
    });
  };

  const previewBody = useMemo(() => {
    let text = form.body || 'Enter text for your message...';
    text = text.replace(/\{\{1\}\}/g, 'Rahul Sharma');
    text = text.replace(/\{\{2\}\}/g, 'SAVE20');
    text = text.replace(/\{\{name\}\}/g, 'Rahul Sharma');
    return text;
  }, [form.body]);

  return (
    <div className="space-y-5">
      {/* Top Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {view === 'builder' ? 'Create Template' : 'WhatsApp Message Templates'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {view === 'builder'
              ? 'Build a new WhatsApp message template with variables, media headers, and interactive buttons.'
              : 'Manage your saved templates and launch campaigns in 1 click.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSyncFromMeta}
            disabled={syncingMeta}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingMeta ? 'animate-spin' : ''}`} />
            {syncingMeta ? 'Syncing...' : 'Sync from Meta'}
          </button>
          {view === 'builder' ? (
            <button
              type="button"
              onClick={() => setView('list')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Saved Templates ({templates.length})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setView('builder')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Plus className="w-4 h-4" />
              Create Template
            </button>
          )}
        </div>
      </div>

      {view === 'list' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {loadingList ? (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              Loading templates...
            </div>
          ) : templates.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">No templates created yet.</p>
              <button
                type="button"
                onClick={() => setView('builder')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white"
              >
                <Plus className="w-4 h-4" />
                Create First Template
              </button>
            </div>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold text-slate-900 truncate">
                        {tpl.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700">
                          {tpl.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                          {tpl.language}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            tpl.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : tpl.status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : tpl.status === 'rejected'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {tpl.status || 'draft'}
                        </span>
                        {tpl.is_limited_offer && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700">
                            Offer
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(tpl.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete template"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {tpl.body}
                  </p>

                  {tpl.buttons?.length > 0 && (
                    <p className="text-[11px] text-slate-400">
                      {tpl.buttons.length} button(s) attached
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {tpl.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={submittingId === tpl.id}
                      onClick={() => handleSubmitToMeta(tpl.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                    >
                      {submittingId === tpl.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Submit to Meta
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      navigate('/campaigns/whatsapp', {
                        state: {
                          mode: 'template',
                          templateName: tpl.name,
                          templateLang: tpl.language,
                          message: tpl.body,
                          mediaUrl: tpl.header_media_url || '',
                        },
                      })
                    }
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Use in Broadcast
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Builder (8 cols) */}
          <div className="xl:col-span-8 space-y-5">
            {/* Quick-Load Multi-Template Presets */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Quick-Load Ready Templates (1-Click Fill)
                </span>
                <span className="text-[11px] text-slate-400">Pick one &amp; customize</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {TEMPLATE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...INITIAL_FORM,
                        name: preset.name,
                        category: preset.category,
                        language: preset.language,
                        body: preset.body,
                        footer: preset.footer,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-semibold text-slate-700 transition cursor-pointer"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 1: Template basics */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <h3 className="text-sm font-bold text-slate-900">Template basics</h3>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Name *</label>
                  <span className="text-[11px] text-slate-400">{form.name.length}/512</span>
                </div>
                <input
                  required
                  maxLength={512}
                  value={form.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. order_confirmation"
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Lowercase letters, numbers and underscores only
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="MARKETING">Marketing</option>
                    <option value="UTILITY">Utility</option>
                    <option value="AUTHENTICATION">Authentication</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Language
                  </label>
                  <select
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="en_US">English (US)</option>
                    <option value="en_GB">English (UK)</option>
                    <option value="hi">Hindi</option>
                    <option value="ar">Arabic</option>
                    <option value="es">Spanish</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Type of variable
                  </label>
                  <select
                    value={form.variable_type}
                    onChange={(e) => setForm({ ...form, variable_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="number">Number ({'{{1}}'}, {'{{2}}'}…)</option>
                    <option value="name">Name ({'{{name}}'})</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Header + Limited-Time Offer */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Header type</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add a title or choose which type of media you will use for this header.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'none', label: 'None', icon: null },
                  { id: 'text', label: 'Text', icon: Type },
                  { id: 'image', label: 'Image', icon: ImageIcon },
                  { id: 'video', label: 'Video', icon: Video },
                  { id: 'document', label: 'Document', icon: FileText },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setForm({ ...form, header_type: id })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                      form.header_type === id
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5" />}
                    {label}
                  </button>
                ))}
              </div>

              {form.header_type === 'text' && (
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Header Text</label>
                    <span className="text-[11px] text-slate-400">
                      {form.header_text.length}/60
                    </span>
                  </div>
                  <input
                    maxLength={60}
                    value={form.header_text}
                    onChange={(e) => setForm({ ...form, header_text: e.target.value })}
                    placeholder="Enter header title..."
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              )}

              {['image', 'video', 'document'].includes(form.header_type) && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Upload {form.header_type} from Computer or Paste URL
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer">
                      {uploadingMedia ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {uploadingMedia ? 'Uploading...' : `Choose ${form.header_type} from PC`}
                      <input
                        type="file"
                        className="hidden"
                        disabled={uploadingMedia}
                        accept={
                          form.header_type === 'image'
                            ? 'image/*'
                            : form.header_type === 'video'
                              ? 'video/*'
                              : '.pdf,.doc,.docx'
                        }
                        onChange={handleMediaUpload}
                      />
                    </label>
                  </div>

                  {uploadedFileName && (
                    <p className="text-[11px] font-medium text-emerald-700">
                      Selected: {uploadedFileName}
                    </p>
                  )}

                  <input
                    type="url"
                    value={form.header_media_url}
                    onChange={(e) => setForm({ ...form, header_media_url: e.target.value })}
                    placeholder="https://example.com/sample-media.jpg (or upload from PC above)"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              )}

              {/* Limited-Time Offer Optional */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700 mt-0.5">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Limited-Time Offer <span className="font-normal text-slate-500">• Optional</span>
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Display a countdown timer and offer details banner inside the message. Meta
                        requires both a Copy offer code button and a URL button.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.is_limited_offer}
                    onChange={(e) => setForm({ ...form, is_limited_offer: e.target.checked })}
                    className="rounded border-slate-300 text-emerald-600 mt-1"
                  />
                </div>

                {form.is_limited_offer && (
                  <input
                    maxLength={60}
                    value={form.offer_text}
                    onChange={(e) => setForm({ ...form, offer_text: e.target.value })}
                    placeholder="Offer banner text (e.g. Limited-time offer! Ends in 24h)"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-lg"
                  />
                )}
              </div>
            </div>

            {/* Section 3: Body & Footer */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-slate-900">Body *</label>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span>{form.body.length}/1024</span>
                    <span>{bodyVars.length}/10 vars</span>
                  </div>
                </div>
                <textarea
                  required
                  rows={5}
                  maxLength={1024}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Enter text for your message in English"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={handleAddVariable}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add variable
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-bold text-slate-900">
                    Footer <span className="text-xs font-normal text-slate-400">• Optional</span>
                  </label>
                  <span className="text-[11px] text-slate-400">{form.footer.length}/60</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2">
                  Variables are not allowed in the footer.
                </p>
                <input
                  maxLength={60}
                  value={form.footer}
                  onChange={(e) => setForm({ ...form, footer: e.target.value })}
                  placeholder="Add a short line of text to the bottom of your message"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Section 4: Buttons */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Buttons <span className="text-xs font-normal text-slate-400">• Optional</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create buttons that let customers respond or take action. Up to 10 buttons total.
                    If more than 3, they appear in a list. Only 2 URL and 1 phone buttons allowed.
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-400 shrink-0">
                  {form.buttons.length}/10
                </span>
              </div>

              {form.buttons.length > 0 && (
                <div className="space-y-2.5">
                  {form.buttons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                    >
                      <span className="sm:col-span-3 text-[11px] font-semibold uppercase text-slate-500">
                        {btn.type.replace('_', ' ')}
                      </span>
                      <input
                        required
                        maxLength={25}
                        value={btn.text}
                        onChange={(e) => updateButton(idx, 'text', e.target.value)}
                        placeholder="Button label"
                        className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                      {btn.type !== 'QUICK_REPLY' ? (
                        <input
                          required
                          value={btn.value}
                          onChange={(e) => updateButton(idx, 'value', e.target.value)}
                          placeholder={
                            btn.type === 'URL'
                              ? 'https://example.com'
                              : btn.type === 'PHONE_NUMBER'
                                ? '+919876543210'
                                : 'OFFER20'
                          }
                          className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                      ) : (
                        <span className="sm:col-span-4 text-[11px] text-slate-400">
                          Sends quick reply text
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeButton(idx)}
                        className="sm:col-span-1 justify-self-end p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setButtonMenuOpen((prev) => !prev)}
                  disabled={form.buttons.length >= 10}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  Add button
                </button>

                {buttonMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setButtonMenuOpen(false)}
                    />
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-20">
                      <button
                        type="button"
                        onClick={() => handleAddButton('QUICK_REPLY')}
                        className="w-full px-3.5 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                      >
                        <MessageSquareReply className="w-3.5 h-3.5 text-emerald-600" />
                        Quick Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddButton('URL')}
                        className="w-full px-3.5 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                      >
                        <Link2 className="w-3.5 h-3.5 text-sky-600" />
                        Visit Website (URL)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddButton('PHONE_NUMBER')}
                        className="w-full px-3.5 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                      >
                        <Phone className="w-3.5 h-3.5 text-indigo-600" />
                        Call Phone Number
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddButton('COPY_CODE')}
                        className="w-full px-3.5 py-2 text-xs text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5 text-amber-600" />
                        Copy Offer Code
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving Template...' : 'Save Template'}
              </button>
            </div>
          </div>

          {/* Right: Live WhatsApp Template Preview (4 cols) */}
          <div className="xl:col-span-4 xl:sticky xl:top-20 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                Template Preview
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {form.name || 'template_name'}
              </span>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-200">
              <div className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-400/25 flex items-center justify-center text-xs font-bold">
                  WA
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold">Your Business</p>
                  <p className="text-[10px] text-emerald-200">{form.category}</p>
                </div>
              </div>

              <div className="bg-[#EFEAE2] p-4 min-h-[260px] flex flex-col justify-end">
                <div className="w-full max-w-[92%] bg-white text-slate-800 rounded-xl shadow-xs overflow-hidden">
                  {/* Header Preview */}
                  {form.header_type === 'text' && form.header_text && (
                    <div className="px-3 pt-2.5 font-bold text-xs text-slate-900">
                      {form.header_text}
                    </div>
                  )}
                  {form.header_type === 'image' && (
                    <div className="bg-slate-100 h-28 flex items-center justify-center text-slate-400">
                      {form.header_media_url ? (
                        <img
                          src={form.header_media_url}
                          alt="Header"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-8 h-8" />
                      )}
                    </div>
                  )}
                  {form.header_type === 'video' && (
                    <div className="bg-slate-900 h-32 flex items-center justify-center text-white/70">
                      {form.header_media_url ? (
                        <video
                          src={form.header_media_url}
                          controls
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Video className="w-8 h-8" />
                      )}
                    </div>
                  )}
                  {form.header_type === 'document' && (
                    <div className="bg-slate-100 p-3 flex items-center gap-2 text-xs text-slate-600 border-b border-slate-200">
                      <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                      <span className="truncate">{uploadedFileName || 'Document.pdf'}</span>
                    </div>
                  )}

                  {/* Limited-Time Offer Banner */}
                  {form.is_limited_offer && (
                    <div className="mx-3 mt-2.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-[11px] font-medium text-amber-800">
                      <Tag className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{form.offer_text || 'Limited-time offer!'}</span>
                    </div>
                  )}

                  {/* Body & Footer */}
                  <div className="p-3 space-y-1.5">
                    <p className="text-xs whitespace-pre-wrap leading-relaxed break-words">
                      {previewBody}
                    </p>
                    {form.footer && (
                      <p className="text-[11px] text-slate-400 pt-1">{form.footer}</p>
                    )}
                    <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400">
                      <span>
                        {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
                    </div>
                  </div>

                  {/* Buttons Preview */}
                  {form.buttons.length > 0 && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100">
                      {form.buttons.slice(0, 3).map((btn, i) => (
                        <div
                          key={i}
                          className="py-2 px-3 text-center text-xs font-medium text-sky-600 flex items-center justify-center gap-1.5"
                        >
                          {btn.type === 'URL' && <Link2 className="w-3.5 h-3.5" />}
                          {btn.type === 'PHONE_NUMBER' && <Phone className="w-3.5 h-3.5" />}
                          {btn.type === 'COPY_CODE' && <Copy className="w-3.5 h-3.5" />}
                          <span>{btn.text || 'Button'}</span>
                        </div>
                      ))}
                      {form.buttons.length > 3 && (
                        <div className="py-2 px-3 text-center text-xs font-medium text-sky-600 flex items-center justify-center gap-1.5">
                          <List className="w-3.5 h-3.5" />
                          <span>See all options ({form.buttons.length})</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
