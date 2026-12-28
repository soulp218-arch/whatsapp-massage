import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageSquare,
  PlugZap,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unplug,
  X,
  Zap,
} from 'lucide-react';
import api from '../api/axios';
import { launchMetaEmbeddedSignup } from '../utils/metaEmbeddedSignup';

const PLATFORM_BENEFITS = [
  'Zero Meta Business verification wait — start sending in 30 seconds',
  'No Facebook App ID, Token, or webhook setup needed',
  'Built-in Normal SMS Auto-Fallback if a number is not on WhatsApp',
  'All templates, media uploads & 300+ queue managed automatically',
];

const OWN_API_BENEFITS = [
  'Send messages from your own business name & WhatsApp number',
  '1-Click Facebook Login for Business (Meta Embedded Signup)',
  'Direct Meta conversation billing & Official Blue Tick eligibility',
  'Optional own MSG91 / Fast2SMS / Twilio SMS gateway support',
];

export default function MyApiPage({ notify, askConfirm }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectingMeta, setConnectingMeta] = useState(false);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [newPlainKey, setNewPlainKey] = useState('');
  const [showMetaGuideModal, setShowMetaGuideModal] = useState(false);
  const [showCurl, setShowCurl] = useState(false);
  const [conn, setConn] = useState(null);

  const [form, setForm] = useState({
    mode: 'platform',
    whatsapp_provider: 'meta_cloud',
    meta_phone_number_id: '',
    meta_waba_id: '',
    meta_access_token: '',
    meta_business_name: '',
    meta_display_phone: '',
    custom_api_url: '',
    custom_api_token: '',
    sms_provider: 'none',
    sms_api_key: '',
    sms_sender_id: '',
  });

  const applyData = (data) => {
    setConn(data);
    setForm((prev) => ({
      ...prev,
      mode: data.mode || 'platform',
      whatsapp_provider: data.whatsapp_provider || 'meta_cloud',
      meta_phone_number_id: data.meta_phone_number_id || '',
      meta_waba_id: data.meta_waba_id || '',
      meta_business_name: data.meta_business_name || '',
      meta_display_phone: data.meta_display_phone || '',
      custom_api_url: data.custom_api_url || '',
      sms_provider: data.sms_provider || 'none',
      sms_sender_id: data.sms_sender_id || '',
      meta_access_token: '',
      custom_api_token: '',
      sms_api_key: '',
    }));
  };

  useEffect(() => {
    api
      .get('/my-api')
      .then((res) => applyData(res.data.data))
      .catch(() => notify('error', 'Failed to load API settings'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistConnection = async (nextForm) => {
    setSaving(true);
    try {
      const res = await api.put('/my-api', nextForm);
      applyData(res.data.data);
      notify('success', res.data.message || 'API connection saved!');
      return true;
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save API connection');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const ok = await persistConnection(form);
    if (ok) setShowMetaGuideModal(false);
  };

  const handleOneClickMetaConnect = async () => {
    if (!conn?.embedded_signup?.ready) {
      setShowMetaGuideModal(true);
      return;
    }

    setConnectingMeta(true);
    try {
      const result = await launchMetaEmbeddedSignup({
        appId: conn.embedded_signup.meta_app_id,
        configId: conn.embedded_signup.meta_config_id,
      });

      const res = await api.post('/my-api/meta-embedded-callback', {
        ...result,
        scope: 'customer',
      });
      applyData(res.data.data);
      notify('success', res.data.message || 'WhatsApp Business Account connected in 1 click!');
    } catch (err) {
      notify('error', err.response?.data?.message || err.message || 'Meta connection failed');
    } finally {
      setConnectingMeta(false);
    }
  };

  const handleDisconnectMeta = () => {
    askConfirm({
      title: 'Disconnect Your WhatsApp API',
      message: 'Disconnect your WhatsApp Business Account and switch back to Platform Managed API?',
      confirmLabel: 'Disconnect',
      onConfirm: async () => {
        try {
          const res = await api.post('/my-api/meta-disconnect');
          applyData(res.data.data);
          notify('success', res.data.message);
        } catch {
          notify('error', 'Failed to disconnect');
        }
      },
    });
  };

  const handleGenerateKey = async () => {
    setGeneratingKey(true);
    try {
      const res = await api.post('/my-api/developer-key');
      setNewPlainKey(res.data.developer_api_key || '');
      applyData(res.data.data);
      notify('success', 'New Developer API Key generated. Copy it now!');
    } catch {
      notify('error', 'Failed to generate API key');
    } finally {
      setGeneratingKey(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    notify('success', 'Copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
        Loading your WhatsApp API workspace...
      </div>
    );
  }

  const isOwnMetaConnected = Boolean(conn?.is_meta_connected && form.mode === 'custom');
  const isPlatformActive = form.mode === 'platform';

  return (
    <div className="space-y-6">
      {/* Top Hero: Meta WhatsApp Business API Onboarding Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 sm:p-8 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
              <PlugZap className="h-3.5 w-3.5" />
              WhatsApp Business API Setup
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isPlatformActive
                ? 'Platform Managed API is Ready to Send'
                : isOwnMetaConnected
                  ? `${conn.meta_business_name || 'Your WhatsApp Business'} is Connected`
                  : 'Link Your WhatsApp Business Number in 1 Click'}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              {isPlatformActive
                ? 'You are using our zero-setup Platform API — no Meta approval or technical keys needed. Want your own business number instead? Connect directly with Meta below.'
                : 'Connect your Facebook Business Manager and WhatsApp number directly through Meta Embedded Signup, or paste your API credentials.'}
            </p>

            {/* 3-Step Visual Progress */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              {[
                { step: '1', label: 'Choose API Mode', done: true },
                {
                  step: '2',
                  label: isPlatformActive ? 'Platform Active' : 'Link Meta Account',
                  done: isPlatformActive || isOwnMetaConnected,
                },
                {
                  step: '3',
                  label: '1-Click Broadcasts',
                  done: isPlatformActive || isOwnMetaConnected,
                },
              ].map((item, idx) => (
                <div key={item.step} className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                      item.done
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-white/10 text-slate-300 border border-white/10'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/15 text-[10px]">
                        {item.step}
                      </span>
                    )}
                    {item.label}
                  </span>
                  {idx < 2 && <ArrowRight className="h-3.5 w-3.5 text-slate-500" />}
                </div>
              ))}
            </div>
          </div>

          {/* Right Card: Platform Status OR Meta Embedded Signup (only when mode === 'custom') */}
          <div className="lg:col-span-5">
            {isPlatformActive ? (
              <div className="rounded-2xl border border-emerald-400/25 bg-white/10 p-5 backdrop-blur-md space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 shadow-md">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">Platform Managed Gateway</p>
                      <p className="text-[11px] text-slate-300">Zero configuration required</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    Active
                  </span>
                </div>

                <div className="space-y-2 rounded-xl bg-black/25 p-3.5 text-xs text-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">WhatsApp Delivery</span>
                    <span className="font-semibold text-emerald-300">Ready</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Normal SMS Fallback</span>
                    <span className="font-semibold text-emerald-300">Supported</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Bulk Campaigns</span>
                    <span className="font-semibold text-emerald-300">100+ Batch Ready</span>
                  </div>
                </div>

                <Link
                  to="/campaigns/whatsapp"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400"
                >
                  <Send className="h-4 w-4" />
                  Start Sending Broadcast
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-400 text-slate-950 shadow-md">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">Meta Embedded Signup</p>
                      <p className="text-[11px] text-slate-300">Connect Your Own Business Number</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isOwnMetaConnected
                        ? 'bg-emerald-400/20 text-emerald-300'
                        : 'bg-amber-400/20 text-amber-200'
                    }`}
                  >
                    {isOwnMetaConnected ? 'Connected' : 'Not Linked'}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {isOwnMetaConnected ? (
                    <div className="flex items-center justify-between rounded-xl bg-black/25 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-white">
                          {conn.meta_business_name || 'WhatsApp Business'}
                        </p>
                        <p className="text-[11px] text-emerald-300">
                          {conn.meta_display_phone || `Phone ID: ${conn.meta_phone_number_id}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDisconnectMeta}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
                      >
                        <Unplug className="h-3 w-3" />
                        Disconnect
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOneClickMetaConnect}
                      disabled={connectingMeta}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#166fe5] disabled:opacity-60 cursor-pointer"
                    >
                      {connectingMeta ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ExternalLink className="h-4 w-4" />
                      )}
                      {connectingMeta ? 'Linking Meta Account...' : 'Continue with Facebook / Meta'}
                    </button>
                  )}

                  <p className="text-center text-[11px] text-slate-300">
                    {conn?.embedded_signup?.ready
                      ? 'Opens Meta popup to link your Business Manager & Phone Number in 1 click.'
                      : 'Click to open the Meta WhatsApp Setup Wizard or enter credentials below.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mode Comparison Cards: Why Platform API vs Own Meta API */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: Platform Managed API */}
          <div
            onClick={() => setForm({ ...form, mode: 'platform' })}
            className={`cursor-pointer rounded-2xl border p-6 transition-all ${
              form.mode === 'platform'
                ? 'border-emerald-500 bg-white ring-2 ring-emerald-500/20 shadow-md'
                : 'border-slate-200/80 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">Platform Managed API</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Sparkles className="h-3 w-3" />
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Fastest way to launch — everything pre-configured for you
                  </p>
                </div>
              </div>
              <input
                type="radio"
                name="api_mode"
                checked={form.mode === 'platform'}
                onChange={() => setForm({ ...form, mode: 'platform' })}
                className="mt-1 h-4 w-4 text-emerald-600 focus:ring-emerald-500"
              />
            </div>

            <div className="mt-4 rounded-xl bg-emerald-50/60 p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Why Platform API is Best for You
              </p>
              {PLATFORM_BENEFITS.map((item) => (
                <div key={item} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Own Meta / Custom API */}
          <div
            onClick={() => setForm({ ...form, mode: 'custom' })}
            className={`cursor-pointer rounded-2xl border p-6 transition-all ${
              form.mode === 'custom'
                ? 'border-sky-500 bg-white ring-2 ring-sky-500/20 shadow-md'
                : 'border-slate-200/80 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">Use My Own API (BYO API)</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                      <BadgeCheck className="h-3 w-3" />
                      Own Brand
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Connect your own Meta WABA, MSG91, or Custom REST endpoint
                  </p>
                </div>
              </div>
              <input
                type="radio"
                name="api_mode"
                checked={form.mode === 'custom'}
                onChange={() => setForm({ ...form, mode: 'custom' })}
                className="mt-1 h-4 w-4 text-sky-600 focus:ring-sky-500"
              />
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                What You Get With Your Own API
              </p>
              {OWN_API_BENEFITS.map((item) => (
                <div key={item} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Own API Credential Panel (only when mode === 'custom') */}
        {form.mode === 'custom' && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Your Own API Credentials</h3>
                <p className="text-xs text-slate-500">
                  Enter your Meta Cloud API, MSG91, or Custom REST details below (or link via 1-Click Facebook above).
                </p>
              </div>
              <button
                type="button"
                onClick={handleOneClickMetaConnect}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1877F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166fe5]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Link via Meta Popup
              </button>
              <a
                href="https://developers.facebook.com/apps/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#1877F2]" />
                Open Meta for Developers
              </a>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  WhatsApp Provider
                </label>
                <select
                  value={form.whatsapp_provider}
                  onChange={(e) => setForm({ ...form, whatsapp_provider: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="meta_cloud">Meta Official WhatsApp Cloud API</option>
                  <option value="msg91">MSG91 WhatsApp API</option>
                  <option value="custom">Custom Client REST API</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Normal SMS Provider (Optional)
                </label>
                <select
                  value={form.sms_provider}
                  onChange={(e) => setForm({ ...form, sms_provider: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="none">Use Platform SMS Default</option>
                  <option value="fast2sms">Fast2SMS (Own Key)</option>
                  <option value="msg91">MSG91 SMS (Own Key)</option>
                  <option value="twilio">Twilio SMS (Own Key)</option>
                </select>
              </div>
            </div>

            {form.whatsapp_provider === 'meta_cloud' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone Number ID
                  </label>
                  <input
                    value={form.meta_phone_number_id}
                    onChange={(e) => setForm({ ...form, meta_phone_number_id: e.target.value })}
                    placeholder="e.g. 109283746510293"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    WABA ID (Optional)
                  </label>
                  <input
                    value={form.meta_waba_id}
                    onChange={(e) => setForm({ ...form, meta_waba_id: e.target.value })}
                    placeholder="WhatsApp Business Account ID"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Permanent Access Token {conn?.has_meta_token && '(Saved)'}
                  </label>
                  <input
                    type="password"
                    value={form.meta_access_token}
                    onChange={(e) => setForm({ ...form, meta_access_token: e.target.value })}
                    placeholder={conn?.has_meta_token ? '••••••••••••' : 'EAA...'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {form.whatsapp_provider === 'custom' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Custom API Endpoint URL
                    </label>
                    <input
                      value={form.custom_api_url}
                      onChange={(e) => setForm({ ...form, custom_api_url: e.target.value })}
                      placeholder="https://api.yourprovider.com/send"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    API Token / AuthKey {conn?.has_custom_token && '(Saved)'}
                  </label>
                  <input
                    type="password"
                    value={form.custom_api_token}
                    onChange={(e) => setForm({ ...form, custom_api_token: e.target.value })}
                    placeholder={conn?.has_custom_token ? '••••••••••••' : 'Paste API token'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {form.sms_provider !== 'none' && (
              <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    SMS API Key {conn?.has_sms_key && '(Saved)'}
                  </label>
                  <input
                    type="password"
                    value={form.sms_api_key}
                    onChange={(e) => setForm({ ...form, sms_api_key: e.target.value })}
                    placeholder={conn?.has_sms_key ? '••••••••••••' : 'Enter SMS API key'}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    SMS Sender ID / DLT Header
                  </label>
                  <input
                    value={form.sms_sender_id}
                    onChange={(e) => setForm({ ...form, sms_sender_id: e.target.value })}
                    placeholder="e.g. MYBRND"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save API Mode &amp; Settings
          </button>
        </div>
      </form>

      {/* Compact Developer API Key Card (only shown when using Own API) */}
      {form.mode === 'custom' && (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              Developer API Key (External Software Integration)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Connect your own billing app, ERP, or website via{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">POST /api/v1/send</code>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCurl((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              {showCurl ? 'Hide API Docs' : 'View API Docs'}
            </button>
            <button
              type="button"
              onClick={handleGenerateKey}
              disabled={generatingKey}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${generatingKey ? 'animate-spin' : ''}`} />
              {conn?.has_developer_key ? 'Regenerate Key' : 'Generate Key'}
            </button>
          </div>
        </div>

        {(newPlainKey || conn?.developer_api_key_preview) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
            <div className="font-mono font-semibold text-emerald-900">
              {newPlainKey || conn.developer_api_key_preview}
            </div>
            {newPlainKey && (
              <button
                type="button"
                onClick={() => copyText(newPlainKey)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Key
              </button>
            )}
          </div>
        )}

        {showCurl && (
          <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-[11px] text-emerald-300">
{`curl -X POST ${window.location.origin.replace(':5173', ':8000')}/api/v1/send \\
  -H "X-API-Key: ${newPlainKey || 'YOUR_DEVELOPER_API_KEY'}" \\
  -H "Content-Type: application/json" \\
  -d '{"phone":"919876543210","name":"Rahul","channel":"whatsapp","message":"Hello Rahul, your order is confirmed!"}'`}
          </pre>
        )}
      </div>
      )}

      {/* Meta WhatsApp Link Wizard Modal (shown when Meta App ID is not yet set by Super Admin) */}
      {showMetaGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1877F2]/10 text-[#1877F2]">
                  <ExternalLink className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Link Your Meta WhatsApp Business Account
                  </h3>
                  <p className="text-xs text-slate-500">
                    Connect your Phone Number ID &amp; Access Token directly
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMetaGuideModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} autoComplete="off" className="mt-4 space-y-4">
              <div className="rounded-xl bg-sky-50 p-3.5 text-xs text-sky-900 space-y-2.5">
                <p>
                  Tip: If you don&apos;t have Meta Cloud API keys yet, simply select{' '}
                  <strong>Platform Managed API</strong> to start sending immediately without any
                  Meta setup!
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://developers.facebook.com/apps/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs hover:bg-[#166fe5]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open Meta for Developers
                  </a>
                  <a
                    href="https://business.facebook.com/settings/whatsapp-business-accounts/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Meta Business Manager
                  </a>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Meta Phone Number ID *
                </label>
                <input
                  required
                  name="wa_meta_phone_number_id"
                  autoComplete="off"
                  value={form.meta_phone_number_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mode: 'custom',
                      whatsapp_provider: 'meta_cloud',
                      meta_phone_number_id: e.target.value,
                    })
                  }
                  placeholder="e.g. 109283746510293"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  WhatsApp Business Account (WABA) ID
                </label>
                <input
                  value={form.meta_waba_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mode: 'custom',
                      whatsapp_provider: 'meta_cloud',
                      meta_waba_id: e.target.value,
                    })
                  }
                  placeholder="Optional WABA ID"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Permanent Access Token *
                </label>
                <input
                  required={!conn?.has_meta_token}
                  type="password"
                  name="wa_meta_access_token"
                  autoComplete="new-password"
                  value={form.meta_access_token}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mode: 'custom',
                      whatsapp_provider: 'meta_cloud',
                      meta_access_token: e.target.value,
                    })
                  }
                  placeholder="EAA..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMetaGuideModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Connect WhatsApp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
