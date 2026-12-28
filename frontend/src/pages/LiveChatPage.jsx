import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Webhook,
  X,
} from 'lucide-react';
import api from '../api/axios';

export default function LiveChatPage({ notify }) {
  const [conversations, setConversations] = useState([]);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedPhone, setSelectedPhone] = useState('');
  const [selectedName, setSelectedName] = useState('');

  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [verifyToken, setVerifyToken] = useState('wa_client_verify_2026');
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const chatEndRef = useRef(null);
  const fileRef = useRef(null);

  const fetchConversations = async (silent = false) => {
    if (!silent) setLoadingConvos(true);
    try {
      const res = await api.get('/live-chat/conversations', {
        params: { search: search.trim() },
      });
      const list = res.data?.data || [];
      setConversations(list);
      if (res.data?.webhook?.verify_token) {
        setVerifyToken(res.data.webhook.verify_token);
      }
      if (!selectedPhone && list.length > 0) {
        setSelectedPhone(list[0].phone);
        setSelectedName(list[0].contact_name);
      }
    } catch {
      if (!silent) notify('error', 'Failed to load conversations');
    } finally {
      if (!silent) setLoadingConvos(false);
    }
  };

  const fetchMessages = async (phone, silent = false) => {
    if (!phone) return;
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await api.get(`/live-chat/messages/${encodeURIComponent(phone)}`);
      setMessages(res.data?.data || []);
      setConversations((prev) =>
        prev.map((c) => (c.phone === phone ? { ...c, unread_count: 0 } : c))
      );
    } catch {
      if (!silent) notify('error', 'Failed to load messages');
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => fetchConversations(false), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    if (selectedPhone) {
      fetchMessages(selectedPhone, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPhone]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      fetchConversations(true);
      if (selectedPhone) fetchMessages(selectedPhone, true);
    }, 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, selectedPhone, search]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMediaUrl(res.data.url);
      notify('success', `${file.name} attached!`);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedPhone || (!replyText.trim() && !mediaUrl.trim())) return;

    setSending(true);
    try {
      const res = await api.post('/live-chat/send', {
        phone: selectedPhone,
        contact_name: selectedName,
        message: replyText.trim() || 'Media attachment',
        media_url: mediaUrl.trim() || null,
      });
      setReplyText('');
      setMediaUrl('');
      if (res.data?.data) {
        setMessages((prev) => [...prev, res.data.data]);
      } else {
        fetchMessages(selectedPhone, true);
      }
      fetchConversations(true);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const webhookUrl = `${window.location.origin.replace(':5173', ':8000')}/api/webhooks/meta`;

  const copyText = (txt) => {
    navigator.clipboard.writeText(txt);
    notify('success', 'Copied to clipboard!');
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">Live Chat Inbox (2-Way WhatsApp)</h2>
          <p className="text-xs text-slate-500">
            Receive customer replies in real time via Meta Webhook and reply 1-to-1 right here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
            {autoRefresh ? 'Live Sync On' : 'Live Sync Off'}
          </button>

          <button
            type="button"
            onClick={() => setWebhookModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Webhook className="h-3.5 w-3.5" />
            Webhook Setup
          </button>

          <button
            type="button"
            onClick={() => {
              fetchConversations(false);
              if (selectedPhone) fetchMessages(selectedPhone, false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 2-Pane Chat Layout */}
      <div className="grid h-[calc(100vh-14rem)] min-h-[520px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:grid-cols-12">
        {/* Left: Conversations List */}
        <div className="flex flex-col border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer or phone..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingConvos ? (
              <p className="py-12 text-center text-xs text-slate-400">Loading chats...</p>
            ) : conversations.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <MessageCircle className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">No conversations yet</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Sent messages and incoming customer replies will appear here automatically.
                </p>
              </div>
            ) : (
              conversations.map((c) => {
                const active = c.phone === selectedPhone;
                const initials = (c.contact_name || c.phone || '?')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={c.phone}
                    type="button"
                    onClick={() => {
                      setSelectedPhone(c.phone);
                      setSelectedName(c.contact_name);
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition cursor-pointer ${
                      active ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {c.contact_name}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {c.last_at
                            ? new Date(c.last_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-400">{c.phone}</p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-600">{c.last_message}</p>
                        {c.unread_count > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                            {c.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Thread */}
        <div className="flex flex-col bg-[#EFEAE2] lg:col-span-8">
          {selectedPhone ? (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{selectedName || selectedPhone}</p>
                  <p className="font-mono text-[11px] text-slate-500">{selectedPhone}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  WhatsApp 2-Way Chat
                </span>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
                {loadingMsgs ? (
                  <p className="py-12 text-center text-xs text-slate-500">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500">
                    No messages in this thread yet.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isOut = m.direction === 'outbound';
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                            isOut
                              ? 'rounded-tr-none bg-[#D9FDD3] text-slate-900'
                              : 'rounded-tl-none bg-white text-slate-900'
                          }`}
                        >
                          {m.media_url && (
                            <img
                              src={m.media_url}
                              alt="attachment"
                              className="mb-2 max-h-48 rounded-xl object-cover"
                            />
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                            <span>
                              {new Date(m.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isOut &&
                              (m.status === 'read' ? (
                                <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                              ) : m.status === 'delivered' ? (
                                <CheckCheck className="h-3.5 w-3.5 text-slate-500" />
                              ) : (
                                <Check className="h-3.5 w-3.5 text-slate-500" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Reply Input */}
              <form
                onSubmit={handleSendReply}
                className="border-t border-slate-200 bg-white p-3 space-y-2"
              >
                {mediaUrl && (
                  <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                    <span className="truncate">Image attached: {mediaUrl}</span>
                    <button
                      type="button"
                      onClick={() => setMediaUrl('')}
                      className="text-rose-600 hover:underline ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadImage}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    title="Attach image"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </button>

                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type your reply..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />

                  <button
                    type="submit"
                    disabled={sending || (!replyText.trim() && !mediaUrl.trim())}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <MessageCircle className="h-10 w-10 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Select a conversation to view &amp; reply
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Configure your Meta Webhook once so every incoming customer WhatsApp message lands
                here automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Meta Webhook Setup Modal */}
      {webhookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Meta WhatsApp Webhook Configuration
              </h3>
              <button
                type="button"
                onClick={() => setWebhookModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Paste these 2 values in{' '}
              <strong>Meta for Developers → WhatsApp → Configuration → Webhook</strong> and
              subscribe to the <strong>messages</strong> field:
            </p>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Callback URL
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="flex-1 truncate font-mono text-slate-800">{webhookUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyText(webhookUrl)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Verify Token
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="flex-1 truncate font-mono text-slate-800">{verifyToken}</span>
                  <button
                    type="button"
                    onClick={() => copyText(verifyToken)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900">
              Note: Meta servers can only reach a public <strong>https://</strong> domain (e.g.
              after deploying live or using ngrok during local testing).
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
