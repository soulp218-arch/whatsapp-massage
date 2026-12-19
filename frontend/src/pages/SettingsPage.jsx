import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../api/axios';

export default function SettingsPage({ notify, onSettingsSaved }) {
  const [form, setForm] = useState({
    provider: 'test',
    api_url: '',
    phone_number_id: '',
    access_token: '',
    default_country_code: '91',
    quick_message: '',
    quick_media_url: '',
    default_template_name: '',
    default_template_lang: 'en_US',
  });
  const [hasToken, setHasToken] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/whatsapp/settings').then((res) => {
      const d = res.data.data;
      setHasToken(Boolean(d.has_token));
      setForm({
        provider: d.provider || 'test',
        api_url: d.api_url || '',
        phone_number_id: d.phone_number_id || '',
        access_token: '',
        default_country_code: d.default_country_code || '91',
        quick_message: d.quick_message || '',
        quick_media_url: d.quick_media_url || '',
        default_template_name: d.default_template_name || '',
        default_template_lang: d.default_template_lang || 'en_US',
      });
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/whatsapp/settings', form);
      setHasToken(Boolean(res.data.data.has_token));
      setForm((prev) => ({ ...prev, access_token: '' }));
      onSettingsSaved?.(res.data.data.provider);
      notify('success', res.data.message);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div>
        <h3 className="font-semibold text-slate-900">WhatsApp Client API Configuration</h3>
        <p className="text-xs text-slate-500 mt-1">
          Enter your WhatsApp API credentials below. Until you add a live API key, you can test the
          1-click flow using <strong>Test Mode</strong>.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">API Provider Mode</label>
        <select
          value={form.provider}
          onChange={(e) => setForm({ ...form, provider: e.target.value })}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="test">Test Mode (Simulated - No API Key Needed)</option>
          <option value="meta_cloud">Meta WhatsApp Cloud API (Official)</option>
          <option value="custom">Custom Client API (REST Endpoint)</option>
        </select>
      </div>

      {form.provider !== 'test' && (
        <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
          {form.provider === 'meta_cloud' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Meta Phone Number ID *
                </label>
                <input
                  value={form.phone_number_id}
                  onChange={(e) => setForm({ ...form, phone_number_id: e.target.value })}
                  placeholder="e.g. 123456789012345"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Default Meta Template Name (for 1-Click)
                  </label>
                  <input
                    value={form.default_template_name}
                    onChange={(e) => setForm({ ...form, default_template_name: e.target.value })}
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
                    onChange={(e) => setForm({ ...form, default_template_lang: e.target.value })}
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
                : 'Custom Client API Endpoint URL *'}
            </label>
            <input
              type="url"
              value={form.api_url}
              onChange={(e) => setForm({ ...form, api_url: e.target.value })}
              placeholder={
                form.provider === 'meta_cloud'
                  ? 'https://graph.facebook.com/v21.0'
                  : 'https://your-whatsapp-api.com/send-message'
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Access Token / API Key {hasToken && '(Already saved — leave blank to keep)'}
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
          Clicking <strong>1-Click Send</strong> on the Clients table will send this message or
          template.
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
