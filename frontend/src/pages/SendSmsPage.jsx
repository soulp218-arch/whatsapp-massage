import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Send, Loader2, Sparkles, Smartphone, Users } from 'lucide-react';
import api from '../api/axios';
import RecipientSelector from '../components/RecipientSelector';

const SMS_PRESETS = [
  {
    label: 'Special Offer',
    text: 'Hi {{name}}, enjoy 20% OFF this week! Use code SAVE20 on your next order.',
  },
  {
    label: 'Reminder',
    text: 'Hello {{name}}, this is a quick reminder regarding your scheduled update.',
  },
  {
    label: 'Thank You',
    text: 'Hi {{name}}, thank you for connecting with us! Reply or call us anytime.',
  },
];

export default function SendSmsPage({ notify }) {
  const location = useLocation();
  const [clients, setClients] = useState([]);
  const [selectedIds, setSelectedIds] = useState(location.state?.selectedIds || []);
  const [message, setMessage] = useState(
    'Hi {{name}}, thank you for connecting with us! Here is our latest update.'
  );
  const [sending, setSending] = useState(false);

  const fetchClients = () => {
    api.get('/clients').then((res) => setClients(res.data.data || []));
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const previewClient = useMemo(() => {
    return (
      clients.find((c) => selectedIds.includes(c.id)) || {
        name: 'Rahul Sharma',
        phone: '919876543210',
        email: 'rahul@example.com',
      }
    );
  }, [clients, selectedIds]);

  const renderedPreview = useMemo(() => {
    return (message.trim() || 'Your SMS text preview will appear here...')
      .replaceAll('{{name}}', previewClient.name || 'Customer')
      .replaceAll('{{phone}}', previewClient.phone || '')
      .replaceAll('{{email}}', previewClient.email || '');
  }, [message, previewClient]);

  const smsSegments = Math.max(1, Math.ceil(message.length / 160));
  const isQueuedBatch = selectedIds.length > 10;

  const handleSend = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      notify('error', 'Select at least 1 recipient');
      return;
    }

    setSending(true);
    try {
      const res = await api.post('/whatsapp/send-bulk', {
        channel: 'sms',
        client_ids: selectedIds,
        message,
      });
      notify('success', res.data.message);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to send SMS');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: SMS Composer */}
      <form
        onSubmit={handleSend}
        className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        <div className="pb-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">Send Normal Text Message (SMS)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Send plain SMS directly to any mobile number — ideal for customers not on WhatsApp.
          </p>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            <Sparkles className="w-3.5 h-3.5 text-sky-500" />
            Presets:
          </span>
          {SMS_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setMessage(preset.text)}
              className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 text-slate-600 transition cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* SMS Textarea */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">SMS Message *</label>
            <span className="text-[11px] text-slate-400">
              {message.length} chars · {smsSegments} SMS segment(s)
            </span>
          </div>
          <textarea
            required
            rows={6}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your normal SMS message..."
            className="w-full px-3.5 py-3 text-sm border border-slate-200 rounded-xl bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 transition"
          />
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="text-[11px] text-slate-400 mr-1">Insert variable:</span>
            {['{{name}}', '{{phone}}', '{{email}}'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setMessage((prev) => `${prev} ${tag}`)}
                className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono transition cursor-pointer"
              >
                + {tag}
              </button>
            ))}
          </div>
        </div>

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
                  isQueuedBatch ? 'bg-indigo-50 text-indigo-700' : 'bg-sky-50 text-sky-700'
                }`}
              >
                {isQueuedBatch ? 'Background Queue (300+ Safe)' : 'Instant SMS'}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={sending || selectedIds.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-sm disabled:opacity-60 transition cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? 'Sending...' : 'Send SMS Now'}
          </button>
        </div>
      </form>

      {/* Right Column: Live SMS Preview + Smart Recipient Selector */}
      <div className="xl:col-span-5 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Smartphone className="w-4 h-4 text-sky-600" />
              Live SMS Preview
            </span>
            <span className="text-[11px] text-slate-400 truncate max-w-[160px]">
              To: {previewClient.name}
            </span>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
            <div className="bg-slate-800 text-white px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold">Text Message (SMS)</span>
              <span className="text-[10px] text-slate-300">{previewClient.phone}</span>
            </div>
            <div className="p-4 min-h-[130px] flex flex-col justify-end">
              <div className="ml-auto max-w-[90%] bg-sky-600 text-white rounded-2xl rounded-br-xs px-3.5 py-2.5 shadow-xs">
                <p className="text-xs whitespace-pre-wrap leading-relaxed break-words">
                  {renderedPreview}
                </p>
              </div>
            </div>
          </div>
        </div>

        <RecipientSelector
          clients={clients}
          selectedIds={selectedIds}
          onChangeSelected={setSelectedIds}
          onClientsUpdated={fetchClients}
          notify={notify}
          accent="sky"
        />
      </div>
    </div>
  );
}
