import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Send,
  Image as ImageIcon,
  Loader2,
  CheckSquare,
  FileCode2,
  Sparkles,
  CheckCheck,
  Search,
  XCircle,
  Smartphone,
  Users,
  Upload,
} from 'lucide-react';
import api from '../api/axios';

const PRESETS = [
  {
    label: 'Special Offer',
    text: 'Hi {{name}}, we have an exclusive offer for you this week! Reply to claim your discount.',
  },
  {
    label: 'Product Update',
    text: 'Hello {{name}}, check out our latest update! Let us know if you would like a quick demo.',
  },
  {
    label: 'Follow-up',
    text: 'Hi {{name}}, just following up from our team. Please let us know if you need any assistance.',
  },
];

export default function ComposePage({ notify }) {
  const location = useLocation();
  const [clients, setClients] = useState([]);
  const [selectedIds, setSelectedIds] = useState(location.state?.selectedIds || []);
  const [mode, setMode] = useState(location.state?.mode || 'post'); // 'post' | 'template' | 'sms'
  const [message, setMessage] = useState(
    location.state?.message || 'Hello {{name}}, here is our latest update!'
  );
  const [businessName, setBusinessName] = useState('Your Business');
  const [mediaUrl, setMediaUrl] = useState(location.state?.mediaUrl || '');
  const [imageError, setImageError] = useState(false);
  const [templateName, setTemplateName] = useState(location.state?.templateName || '');
  const [templateLang, setTemplateLang] = useState(location.state?.templateLang || 'en_US');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/clients').then((res) => setClients(res.data.data || []));
    api.get('/whatsapp/settings').then((res) => {
      const d = res.data?.data;
      if (d?.default_template_name) setTemplateName(d.default_template_name);
      if (d?.default_template_lang) setTemplateLang(d.default_template_lang);
      if (d?.business_name) setBusinessName(d.business_name);
    });
  }, []);

  const filteredClients = useMemo(
    () =>
      clients.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.phone.includes(search) ||
          (c.company || '').toLowerCase().includes(search.toLowerCase())
      ),
    [clients, search]
  );

  const previewClient = useMemo(() => {
    const firstSelected = clients.find((c) => selectedIds.includes(c.id));
    return (
      firstSelected || {
        name: 'Rahul Sharma',
        company: 'Sharma Traders',
        phone: '919876543210',
        email: 'rahul@example.com',
      }
    );
  }, [clients, selectedIds]);

  const renderedPreview = useMemo(() => {
    const raw =
      message.trim() ||
      (mode === 'template' && templateName
        ? `Template: ${templateName} (${templateLang || 'en_US'})`
        : 'Your WhatsApp message preview will appear here...');
    return raw
      .replaceAll('{{name}}', previewClient.name || 'Customer')
      .replaceAll('{{company}}', previewClient.company || 'Your Company')
      .replaceAll('{{phone}}', previewClient.phone || '')
      .replaceAll('{{email}}', previewClient.email || '');
  }, [message, mode, templateName, templateLang, previewClient]);

  const toggleClient = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllActive = () => {
    setSelectedIds(clients.filter((c) => c.status === 'active').map((c) => c.id));
  };

  const selectAllFiltered = () => {
    setSelectedIds(filteredClients.map((c) => c.id));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImageError(false);
      setMediaUrl(res.data.url);
      notify('success', `${file.name} uploaded!`);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      notify('error', 'Select at least 1 client');
      return;
    }

    if (mode === 'template' && !templateName.trim()) {
      notify('error', 'Enter your Meta approved template name');
      return;
    }

    setSending(true);
    try {
      const payload = {
        channel: mode === 'sms' ? 'sms' : 'whatsapp',
        client_ids: selectedIds,
        message: mode === 'template' ? message.trim() : message,
        media_url: mode === 'sms' ? null : mediaUrl.trim() || null,
        template_name: mode === 'template' ? templateName.trim() : null,
        template_lang: mode === 'template' ? templateLang.trim() || 'en_US' : null,
      };
      const res = await api.post('/whatsapp/send-bulk', payload);
      notify('success', res.data.message);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  const isQueuedBatch = selectedIds.length > 10;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Composer (7 cols) */}
      <form
        onSubmit={handleSend}
        className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Compose WhatsApp Post &amp; Message
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecting more than 10 clients automatically uses the background queue (safe for 300+ recipients).
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('post')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                mode === 'post' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              WhatsApp Post
            </button>
            <button
              type="button"
              onClick={() => setMode('template')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                mode === 'template' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Meta Template
            </button>
            <button
              type="button"
              onClick={() => setMode('sms')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                mode === 'sms' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-500'
              }`}
            >
              Normal SMS
            </button>
          </div>
        </div>

        {mode === 'template' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Meta Approved Template Name *
              </label>
              <div className="relative">
                <FileCode2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. hello_world or offer_update"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Language Code
              </label>
              <input
                value={templateLang}
                onChange={(e) => setTemplateLang(e.target.value)}
                placeholder="en_US"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            Presets:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setMessage(preset.text)}
              className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 text-slate-600 transition"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Message Box */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {mode === 'template' ? 'Log Note / Preview Text (Optional)' : 'Message / Post Caption *'}
            </label>
            <span className="text-[11px] text-slate-400">{message.length} / 4096</span>
          </div>
          <textarea
            required={mode === 'post'}
            rows={6}
            maxLength={4096}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your WhatsApp message or post caption..."
            className="w-full px-3.5 py-3 text-sm border border-slate-200 rounded-xl bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition"
          />
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="text-[11px] text-slate-400 mr-1">Insert variable:</span>
            {['{{name}}', '{{phone}}', '{{email}}'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setMessage((prev) => `${prev} ${tag}`)}
                className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono transition"
              >
                + {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Image URL + Thumbnail Preview (WhatsApp modes only) */}
        {mode !== 'sms' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Post Image (Upload from PC or Paste URL)
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer">
                {uploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {uploadingImage ? 'Uploading...' : 'Choose Image from PC'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImage}
                  onChange={handleImageUpload}
                />
              </label>
            </div>
            <div className="relative">
              <ImageIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => {
                  setImageError(false);
                  setMediaUrl(e.target.value);
                }}
                placeholder="https://example.com/offer-banner.jpg"
                className="w-full pl-10 pr-9 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition"
              />
              {mediaUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setMediaUrl('');
                    setImageError(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  title="Clear image"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Footer Action Bar */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              {selectedIds.length} selected
            </span>
            {selectedIds.length > 0 && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  isQueuedBatch
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {isQueuedBatch ? 'Background Queue (300+ Safe)' : 'Instant Send'}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={sending || selectedIds.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 disabled:opacity-60 transition cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? 'Sending...' : 'Send Now (1-Click)'}
          </button>
        </div>
      </form>

      {/* Right Column: Live WhatsApp Preview + Recipient Picker (5 cols) */}
      <div className="xl:col-span-5 space-y-5">
        {/* Live WhatsApp Phone Preview */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              Live WhatsApp Preview
            </span>
            <span className="text-[11px] text-slate-400 truncate max-w-[160px]">
              To: {previewClient.name}
            </span>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200">
            {/* WhatsApp Header */}
            <div className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-emerald-400/25 flex items-center justify-center text-xs font-bold">
                WA
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold">{businessName}</p>
                <p className="text-[10px] text-emerald-200">Official Business Account</p>
              </div>
            </div>

            {/* Chat Canvas */}
            <div className="bg-[#EFEAE2] p-4 min-h-[170px] flex flex-col justify-end">
              <div className="ml-auto max-w-[90%] bg-[#D9FDD3] text-slate-800 rounded-xl rounded-tr-xs shadow-xs overflow-hidden">
                {mediaUrl && !imageError && (
                  <img
                    src={mediaUrl}
                    alt="Post preview"
                    onError={() => setImageError(true)}
                    className="w-full max-h-40 object-cover border-b border-emerald-200/60"
                  />
                )}
                {mediaUrl && imageError && (
                  <div className="px-3 py-2 bg-amber-50 text-[11px] text-amber-700 border-b border-amber-200">
                    Unable to preview image URL (check link)
                  </div>
                )}
                <div className="px-3 py-2">
                  {mode === 'template' && templateName && (
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-1">
                      Template: {templateName}
                    </p>
                  )}
                  <p className="text-xs whitespace-pre-wrap leading-relaxed break-words">
                    {renderedPreview}
                  </p>
                  <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-500">
                    <span>
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recipient Picker */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col max-h-[420px] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h4 className="font-semibold text-sm text-slate-900">
              Select Recipients ({clients.length})
            </h4>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={selectAllActive}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Active
              </button>
              <button
                type="button"
                onClick={selectAllFiltered}
                className="text-xs font-medium text-slate-600 hover:underline"
              >
                All
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, company..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredClients.map((client) => (
              <label
                key={client.id}
                className="flex items-center justify-between gap-3 py-2.5 cursor-pointer hover:bg-slate-50 px-2 rounded-lg"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(client.id)}
                    onChange={() => toggleClient(client.id)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{client.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">
                      {client.phone}
                      {client.company ? ` · ${client.company}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 w-2 h-2 rounded-full ${
                    client.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </label>
            ))}
            {filteredClients.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-6">No clients available.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
