import { useEffect, useState } from 'react';
import {
  Save,
  MessageSquare,
  Smartphone,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Unplug,
  X,
  Loader2,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import api from '../api/axios';

export default function SettingsPage({ notify, askConfirm, onSettingsSaved }) {
  const [form, setForm] = useState({
    provider: 'test',
    api_url: '',
    phone_number_id: '',
    meta_app_id: '',
    meta_app_secret: '',
    meta_config_id: '',
    waba_id: '',
    business_name: '',
    connected_phone: '',
    access_token: '',
    default_country_code: '91',
    quick_message: '',
    quick_media_url: '',
    default_template_name: '',
    default_template_lang: 'en_US',
    sms_provider: 'test',
    sms_api_url: '',
    sms_api_key: '',
    sms_sender_id: '',
    sms_auto_fallback: false,
    razorpay_key_id: '',
    razorpay_key_secret: '',
  });
  const [isMetaConnected, setIsMetaConnected] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [hasSmsKey, setHasSmsKey] = useState(false);
  const [hasRazorpaySecret, setHasRazorpaySecret] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('whatsapp'); // 'whatsapp' | 'sms' | 'razorpay'

  // Meta Embedded Signup Modal
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectTab, setConnectTab] = useState('embedded'); // 'embedded' | 'manual'
  const [connecting, setConnecting] = useState(false);
  const [connectForm, setConnectForm] = useState({
    meta_app_id: '',
    meta_app_secret: '',
    meta_config_id: '',
    waba_id: '',
    phone_number_id: '',
    access_token: '',
    business_name: '',
    connected_phone: '',
  });

  const applySettings = (d) => {
    setIsMetaConnected(Boolean(d.is_meta_connected));
    setHasToken(Boolean(d.has_token));
    setHasSmsKey(Boolean(d.has_sms_key));
    setHasRazorpaySecret(Boolean(d.has_razorpay_secret));
    setForm({
      provider: d.provider || 'test',
      api_url: d.api_url || '',
      phone_number_id: d.phone_number_id || '',
      meta_app_id: d.meta_app_id || '',
      meta_config_id: d.meta_config_id || '',
      waba_id: d.waba_id || '',
      business_name: d.business_name || '',
      connected_phone: d.connected_phone || '',
      access_token: '',
      default_country_code: d.default_country_code || '91',
      quick_message: d.quick_message || '',
      quick_media_url: d.quick_media_url || '',
      default_template_name: d.default_template_name || '',
      default_template_lang: d.default_template_lang || 'en_US',
      sms_provider: d.sms_provider || 'test',
      sms_api_url: d.sms_api_url || '',
      sms_api_key: '',
      sms_sender_id: d.sms_sender_id || '',
      sms_auto_fallback: Boolean(d.sms_auto_fallback),
      razorpay_key_id: d.razorpay_key_id || '',
      razorpay_key_secret: '',
    });
    setConnectForm((prev) => ({
      ...prev,
      meta_app_id: d.meta_app_id || '',
      meta_config_id: d.meta_config_id || '',
      waba_id: d.waba_id || '',
      phone_number_id: d.phone_number_id || '',
      business_name: d.business_name || '',
      connected_phone: d.connected_phone || '',
    }));
  };

  useEffect(() => {
    api.get('/whatsapp/settings').then((res) => applySettings(res.data.data));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/whatsapp/settings', form);
      applySettings(res.data.data);
      onSettingsSaved?.(res.data.data.provider);
      notify('success', res.data.message);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMetaAppKeys = async () => {
    if (!connectForm.meta_app_id.trim() || !connectForm.meta_config_id.trim()) {
      notify('error', 'Enter Meta App ID and Embedded Signup Config ID first.');
      return;
    }
    setConnecting(true);
    try {
      const payload = {
        provider: form.provider || 'test',
        default_country_code: form.default_country_code || '91',
        quick_message:
          form.quick_message ||
          'Hello {{name}}, thanks for connecting with us! Here is our latest update.',
        meta_app_id: connectForm.meta_app_id.trim(),
        meta_config_id: connectForm.meta_config_id.trim(),
      };
      if (connectForm.meta_app_secret.trim()) {
        payload.meta_app_secret = connectForm.meta_app_secret.trim();
      }
      const res = await api.put('/whatsapp/settings', payload);
      applySettings(res.data.data);
      notify('success', 'Meta Embedded Signup keys saved! Now enabled for Admin & all Customers.');
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save Meta App keys');
    } finally {
      setConnecting(false);
    }
  };

  const handleLaunchEmbeddedSignup = () => {
    if (!connectForm.meta_app_id.trim() || !connectForm.meta_config_id.trim()) {
      notify('error', 'Enter Meta App ID and Embedded Signup Config ID first.');
      return;
    }

    const launchFb = () => {
      window.FB.init({
        appId: connectForm.meta_app_id.trim(),
        autoLogAppEvents: true,
        xfbml: true,
        version: 'v21.0',
      });

      window.FB.login(
        async (response) => {
          if (response.authResponse?.code) {
            try {
              await api.post('/my-api/meta-embedded-callback', {
                code: response.authResponse.code,
                scope: 'admin',
              });
              const settingsRes = await api.get('/whatsapp/settings');
              applySettings(settingsRes.data.data);
              onSettingsSaved?.(settingsRes.data.data.provider);
              setConnectModalOpen(false);
              notify('success', 'Master WhatsApp Business Account connected in 1 click!');
            } catch (err) {
              notify(
                'info',
                err.response?.data?.message ||
                  'Meta authorization completed! Save Meta App Secret or paste WABA ID, Phone Number ID & Token in Direct Connect.'
              );
              setConnectTab('manual');
            }
          } else {
            notify('error', 'Meta Embedded Signup was cancelled or not authorized.');
          }
        },
        {
          config_id: connectForm.meta_config_id.trim(),
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: '',
            sessionInfoVersion: '3',
          },
        }
      );
    };

    if (window.FB) {
      launchFb();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.defer = true;
    script.onload = launchFb;
    script.onerror = () => notify('error', 'Failed to load Meta Facebook SDK.');
    document.body.appendChild(script);
  };

  const handleManualConnect = async (e) => {
    e.preventDefault();
    setConnecting(true);
    try {
      const res = await api.post('/whatsapp/meta-connect', connectForm);
      applySettings(res.data.data);
      onSettingsSaved?.(res.data.data.provider);
      setConnectModalOpen(false);
      notify('success', res.data.message);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to connect WhatsApp Business Account');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    askConfirm({
      title: 'Disconnect WhatsApp Business Account',
      message: 'Are you sure you want to disconnect your Meta WhatsApp Business Account?',
      confirmLabel: 'Disconnect',
      onConfirm: async () => {
        try {
          const res = await api.post('/whatsapp/meta-disconnect');
          applySettings(res.data.data);
          onSettingsSaved?.(res.data.data.provider);
          notify('success', res.data.message);
        } catch {
          notify('error', 'Failed to disconnect');
        }
      },
    });
  };

  return (
    <div className="w-full space-y-5">
      {/* Page Header & Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <h2 className="text-base font-bold text-slate-900">Master API Settings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure your WhatsApp Business API, Normal SMS fallback, and Razorpay gateway.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('whatsapp')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp API
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sms')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'sms'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Normal SMS
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('razorpay')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'razorpay'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Razorpay Gateway
          </button>
        </div>
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Tab 1: WhatsApp API Setup + Config */}
        {activeTab === 'whatsapp' && (
          <>
          {/* WhatsApp Business API Setup (Meta Embedded Signup) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">WhatsApp Business API Setup</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Connect your number to Meta WhatsApp Business API
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                {isMetaConnected && form.business_name
                  ? form.business_name
                  : 'WhatsApp Business Account'}
              </p>
              <p className="text-xs text-slate-500">
                Meta Embedded Signup
                {isMetaConnected && form.waba_id ? ` · WABA: ${form.waba_id}` : ''}
                {isMetaConnected && form.connected_phone ? ` · ${form.connected_phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isMetaConnected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                <XCircle className="w-3.5 h-3.5" />
                Not Connected
              </span>
            )}

            {isMetaConnected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 transition"
              >
                <Unplug className="w-3.5 h-3.5" />
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConnectModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
              >
                Connect WhatsApp
              </button>
            )}
          </div>
        </div>
      </div>

        {/* WhatsApp API Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">WhatsApp Client API Configuration</h3>
              <p className="text-xs text-slate-500">
                Configure your live WhatsApp Business API credentials below (Meta Cloud, MSG91, or Custom REST API).
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              API Provider Mode
            </label>
            <select
              value={form.provider === 'test' ? 'meta_cloud' : form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="meta_cloud">Meta WhatsApp Cloud API (Official)</option>
              <option value="msg91">MSG91 WhatsApp API</option>
              <option value="custom">Custom Client API (REST Endpoint)</option>
            </select>
          </div>

          {form.provider !== 'test' && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              {(form.provider === 'meta_cloud' || form.provider === 'msg91') && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {form.provider === 'msg91'
                        ? 'MSG91 Integrated WhatsApp Number *'
                        : 'Meta Phone Number ID *'}
                    </label>
                    <input
                      value={form.phone_number_id}
                      onChange={(e) => setForm({ ...form, phone_number_id: e.target.value })}
                      placeholder={
                        form.provider === 'msg91' ? 'e.g. 15559512883' : 'e.g. 123456789012345'
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {form.provider === 'msg91'
                          ? 'Default MSG91 Template Name (Optional)'
                          : 'Default Meta Template Name (for 1-Click)'}
                      </label>
                      <input
                        value={form.default_template_name}
                        onChange={(e) =>
                          setForm({ ...form, default_template_name: e.target.value })
                        }
                        placeholder="e.g. hello_world or offer_update"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Template Language Code
                      </label>
                      <input
                        value={form.default_template_lang}
                        onChange={(e) =>
                          setForm({ ...form, default_template_lang: e.target.value })
                        }
                        placeholder="en_US"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {form.provider === 'meta_cloud'
                    ? 'API Base URL (Optional, default: https://graph.facebook.com/v21.0)'
                    : form.provider === 'msg91'
                      ? 'MSG91 WhatsApp API URL (Optional, default: https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/)'
                      : 'Custom Client API Endpoint URL *'}
                </label>
                <input
                  type="url"
                  value={form.api_url}
                  onChange={(e) => setForm({ ...form, api_url: e.target.value })}
                  placeholder={
                    form.provider === 'meta_cloud'
                      ? 'https://graph.facebook.com/v21.0'
                      : form.provider === 'msg91'
                        ? 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/'
                        : 'https://your-whatsapp-api.com/send-message'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {form.provider === 'msg91' ? 'MSG91 Authkey' : 'Access Token / API Key'}{' '}
                  {hasToken && '(Already saved — leave blank to keep)'}
                </label>
                <input
                  type="password"
                  value={form.access_token}
                  onChange={(e) => setForm({ ...form, access_token: e.target.value })}
                  placeholder={hasToken ? '••••••••••••••••' : 'Paste your WhatsApp API token'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Default Country Code
              </label>
              <input
                required
                value={form.default_country_code}
                onChange={(e) => setForm({ ...form, default_country_code: e.target.value })}
                placeholder="91"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Quick Post Image URL (Optional)
              </label>
              <input
                type="url"
                value={form.quick_media_url}
                onChange={(e) => setForm({ ...form, quick_media_url: e.target.value })}
                placeholder="https://example.com/post.jpg"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              1-Click Quick Message / Post Template *
            </label>
            <textarea
              required
              rows={3}
              value={form.quick_message}
              onChange={(e) => setForm({ ...form, quick_message: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            <p className="text-xs text-slate-400 mt-1">
              Clicking <strong>1-Click Send</strong> or <strong>SMS</strong> on the Clients table
              will send this message.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save WhatsApp Settings'}
            </button>
          </div>
        </div>
        </>
        )}

        {/* Tab 2: Normal SMS / Fallback Card */}
        {activeTab === 'sms' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                Normal Text Message (SMS) &amp; Fallback
              </h3>
              <p className="text-xs text-slate-500">
                Send normal text SMS to clients who are not on WhatsApp, or auto-fallback when
                WhatsApp delivery fails.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">SMS Provider</label>
            <select
              value={form.sms_provider === 'test' ? 'disabled' : form.sms_provider}
              onChange={(e) => setForm({ ...form, sms_provider: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="disabled">Disabled</option>
              <option value="fast2sms">Fast2SMS (India)</option>
              <option value="msg91">MSG91 (India)</option>
              <option value="twilio">Twilio SMS</option>
              <option value="custom_sms">Custom SMS REST API</option>
            </select>
          </div>

          {form.sms_provider !== 'test' && form.sms_provider !== 'disabled' && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {form.sms_provider === 'fast2sms'
                    ? 'Fast2SMS API URL (Optional, default: https://www.fast2sms.com/dev/bulkV2)'
                    : form.sms_provider === 'msg91'
                      ? 'MSG91 API URL (Optional, default: https://control.msg91.com/api/v5/flow)'
                      : 'SMS API Endpoint URL *'}
                </label>
                <input
                  type="url"
                  value={form.sms_api_url}
                  onChange={(e) => setForm({ ...form, sms_api_url: e.target.value })}
                  placeholder={
                    form.sms_provider === 'twilio'
                      ? 'https://api.twilio.com/2010-04-01/Accounts/YOUR_SID/Messages.json'
                      : form.sms_provider === 'msg91'
                        ? 'https://control.msg91.com/api/v5/flow'
                        : 'https://your-sms-provider.com/send'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    SMS API Key / Auth Token{' '}
                    {hasSmsKey && '(Saved — leave blank to keep)'}
                  </label>
                  <input
                    type="password"
                    value={form.sms_api_key}
                    onChange={(e) => setForm({ ...form, sms_api_key: e.target.value })}
                    placeholder={hasSmsKey ? '••••••••••••••••' : 'Paste SMS API key or SID:Token'}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {form.sms_provider === 'msg91'
                      ? 'Flow Template ID (v5) / Sender ID (v2)'
                      : 'Sender ID / From Number'}
                  </label>
                  <input
                    value={form.sms_sender_id}
                    onChange={(e) => setForm({ ...form, sms_sender_id: e.target.value })}
                    placeholder={
                      form.sms_provider === 'msg91'
                        ? 'e.g. 64f1a2b3c4d5e6f7a8b9c0d1 (or Sender ID)'
                        : 'e.g. +1234567890 or FSTSMS'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.sms_auto_fallback}
              onChange={(e) => setForm({ ...form, sms_auto_fallback: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            <span>Automatically send Normal SMS if WhatsApp delivery fails</span>
          </label>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save SMS Settings'}
            </button>
          </div>
        </div>
        )}

        {/* Tab 3: Razorpay Payment Gateway Card */}
        {activeTab === 'razorpay' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Razorpay Payment Gateway</h3>
              <p className="text-xs text-slate-500">
                Add your Razorpay Key ID and Secret for live customer plan upgrades. Leave blank
                to use Sandbox Demo Checkout.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Razorpay Key ID
              </label>
              <input
                value={form.razorpay_key_id}
                onChange={(e) => setForm({ ...form, razorpay_key_id: e.target.value })}
                placeholder="rzp_test_... or rzp_live_..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Razorpay Key Secret {hasRazorpaySecret && '(Saved — leave blank to keep)'}
              </label>
              <input
                type="password"
                value={form.razorpay_key_secret}
                onChange={(e) => setForm({ ...form, razorpay_key_secret: e.target.value })}
                placeholder={hasRazorpaySecret ? '••••••••••••••••' : 'Paste Razorpay Key Secret'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Razorpay Settings'}
            </button>
          </div>
        </div>
        )}
      </form>

      {/* Meta Embedded Signup Modal */}
      {connectModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Connect WhatsApp Business API
                  </h3>
                  <p className="text-xs text-slate-500">Meta Embedded Signup</p>
                </div>
              </div>
              <button
                onClick={() => setConnectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 w-full">
              <button
                type="button"
                onClick={() => setConnectTab('embedded')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                  connectTab === 'embedded' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                Meta Embedded Signup
              </button>
              <button
                type="button"
                onClick={() => setConnectTab('manual')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                  connectTab === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                Direct WABA Connect
              </button>
            </div>

            {connectTab === 'embedded' ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Launch Meta&apos;s official Embedded Signup popup to link your Facebook Business
                  Manager and WhatsApp number directly.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta App ID *
                  </label>
                  <input
                    name="meta_app_id_field"
                    autoComplete="off"
                    value={connectForm.meta_app_id}
                    onChange={(e) =>
                      setConnectForm({ ...connectForm, meta_app_id: e.target.value })
                    }
                    placeholder="e.g. 102938475610293"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Embedded Signup Config ID *
                  </label>
                  <input
                    name="meta_config_id_field"
                    autoComplete="off"
                    value={connectForm.meta_config_id}
                    onChange={(e) =>
                      setConnectForm({ ...connectForm, meta_config_id: e.target.value })
                    }
                    placeholder="e.g. 987654321098765"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta App Secret (Required for 1-Click Auto Token Exchange)
                  </label>
                  <input
                    type="password"
                    name="meta_app_secret_field"
                    autoComplete="new-password"
                    value={connectForm.meta_app_secret}
                    onChange={(e) =>
                      setConnectForm({ ...connectForm, meta_app_secret: e.target.value })
                    }
                    placeholder="Paste Meta App Secret and click Save before launch"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={handleSaveMetaAppKeys}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5 text-emerald-600" />
                    Save Keys for Customers
                  </button>
                  <button
                    type="button"
                    onClick={handleLaunchEmbeddedSignup}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Launch Meta Signup
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleManualConnect} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      WABA ID *
                    </label>
                    <input
                      required
                      value={connectForm.waba_id}
                      onChange={(e) => setConnectForm({ ...connectForm, waba_id: e.target.value })}
                      placeholder="WhatsApp Business Account ID"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number ID *
                    </label>
                    <input
                      required
                      value={connectForm.phone_number_id}
                      onChange={(e) =>
                        setConnectForm({ ...connectForm, phone_number_id: e.target.value })
                      }
                      placeholder="Meta Phone Number ID"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Business Name (Optional)
                    </label>
                    <input
                      value={connectForm.business_name}
                      onChange={(e) =>
                        setConnectForm({ ...connectForm, business_name: e.target.value })
                      }
                      placeholder="My Business"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      WhatsApp Number (Optional)
                    </label>
                    <input
                      value={connectForm.connected_phone}
                      onChange={(e) =>
                        setConnectForm({ ...connectForm, connected_phone: e.target.value })
                      }
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Permanent Access Token *
                  </label>
                  <input
                    required
                    type="password"
                    value={connectForm.access_token}
                    onChange={(e) =>
                      setConnectForm({ ...connectForm, access_token: e.target.value })
                    }
                    placeholder="EAA..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConnectModalOpen(false)}
                    className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={connecting}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                  >
                    {connecting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {connecting ? 'Connecting...' : 'Connect WhatsApp'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
