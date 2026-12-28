import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, X, AlertTriangle } from 'lucide-react';
import api from './api/axios';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import ClientsPage from './pages/ClientsPage';
import ComposePage from './pages/ComposePage';
import SendSmsPage from './pages/SendSmsPage';
import CallingPage from './pages/CallingPage';
import LiveChatPage from './pages/LiveChatPage';
import MyApiPage from './pages/MyApiPage';
import TemplatesPage from './pages/TemplatesPage';
import ServiceLockGate from './components/ServiceLockGate';
import LogsPage from './pages/LogsPage';
import PlansPage from './pages/PlansPage';
import SettingsPage from './pages/SettingsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminPlansPage from './pages/AdminPlansPage';
import AdminLogsPage from './pages/AdminLogsPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [viewMode, setViewMode] = useState('customer'); // 'admin' | 'customer'
  const [authChecking, setAuthChecking] = useState(true);
  const [provider, setProvider] = useState('test');
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setAuthChecking(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        const loggedUser = res.data.user;
        setUser(loggedUser);
        setSubscription(res.data.subscription || null);
        setViewMode(loggedUser?.role === 'super_admin' ? 'admin' : 'customer');
        if (loggedUser?.role === 'super_admin') {
          return api.get('/whatsapp/settings');
        }
        return null;
      })
      .then((res) => {
        if (res?.data?.data?.provider) {
          setProvider(res.data.data.provider);
        }
      })
      .catch(() => {
        localStorage.removeItem('token');
        setUser(null);
        setSubscription(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const handleLoginSuccess = (loggedInUser, sub) => {
    setUser(loggedInUser);
    setSubscription(sub || null);
    setViewMode(loggedInUser?.role === 'super_admin' ? 'admin' : 'customer');
    if (loggedInUser?.role === 'super_admin') {
      api
        .get('/whatsapp/settings')
        .then((res) => setProvider(res.data?.data?.provider || 'test'))
        .catch(() => {});
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      setSubscription(null);
      setViewMode('customer');
    }
  };

  const notify = (type, message) => {
    setToast({ id: Date.now(), type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4500);
  };

  const askConfirm = ({ title, message, confirmLabel = 'Delete', onConfirm }) => {
    setConfirmState({ title, message, confirmLabel, onConfirm });
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  const isSuperAdmin = user?.role === 'super_admin';
  const defaultHome = isSuperAdmin && viewMode === 'admin' ? '/admin' : '/';

  return (
    <>
      {/* Top-Right Animated Toast Notification */}
      <div className="fixed top-5 right-5 z-[80] max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto bg-white rounded-2xl shadow-xl border p-3.5 flex items-start gap-3 ${
                toast.type === 'success' ? 'border-emerald-200' : 'border-rose-200'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl shrink-0 ${
                  toast.type === 'success'
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {toast.type === 'success' ? 'Success' : 'Action Failed'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 break-words">{toast.message}</p>
              </div>
              <button
                onClick={() => setToast(null)}
                className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Custom Confirmation Modal (Replaces window.confirm) */}
      <AnimatePresence>
        {confirmState && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[70] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.18 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200/80 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{confirmState.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {confirmState.message}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmState(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fn = confirmState.onConfirm;
                    setConfirmState(null);
                    fn?.();
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
                >
                  {confirmState.confirmLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Routes>
        <Route path="/website" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={defaultHome} replace />
            ) : (
              <LoginPage onLoginSuccess={handleLoginSuccess} />
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to={defaultHome} replace />
            ) : (
              <RegisterPage onLoginSuccess={handleLoginSuccess} />
            )
          }
        />

        <Route
          element={
            user ? (
              <Layout
                provider={provider}
                user={user}
                subscription={subscription}
                viewMode={viewMode}
                onToggleViewMode={setViewMode}
                onLogout={handleLogout}
              />
            ) : (
              <LandingPage />
            )
          }
        >
          {/* Customer / Messaging Workspace Routes */}
          <Route
            path="/"
            element={
              user ? (
                isSuperAdmin && viewMode === 'admin' ? (
                  <Navigate to="/admin/overview" replace />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              ) : (
                <LandingPage />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              <DashboardPage
                user={user}
                notify={notify}
                onSubscriptionUpdated={setSubscription}
              />
            }
          />
          <Route
            path="/contacts"
            element={<ClientsPage notify={notify} askConfirm={askConfirm} />}
          />
          <Route
            path="/campaigns/whatsapp"
            element={
              <ServiceLockGate subscription={subscription} isSuperAdmin={isSuperAdmin}>
                <ComposePage notify={notify} />
              </ServiceLockGate>
            }
          />
          <Route
            path="/inbox/live-chat"
            element={
              <ServiceLockGate subscription={subscription} isSuperAdmin={isSuperAdmin}>
                <LiveChatPage notify={notify} />
              </ServiceLockGate>
            }
          />
          <Route path="/live-chat" element={<Navigate to="/inbox/live-chat" replace />} />
          <Route
            path="/campaigns/sms"
            element={
              <ServiceLockGate subscription={subscription} isSuperAdmin={isSuperAdmin}>
                <SendSmsPage notify={notify} />
              </ServiceLockGate>
            }
          />
          <Route
            path="/calling-crm"
            element={
              <ServiceLockGate subscription={subscription} isSuperAdmin={isSuperAdmin} requiresCalling>
                <CallingPage user={user} notify={notify} askConfirm={askConfirm} />
              </ServiceLockGate>
            }
          />
          <Route
            path="/campaigns/templates"
            element={
              <ServiceLockGate subscription={subscription} isSuperAdmin={isSuperAdmin}>
                <TemplatesPage notify={notify} askConfirm={askConfirm} />
              </ServiceLockGate>
            }
          />
          <Route path="/reports/logs" element={<LogsPage notify={notify} />} />
          <Route
            path="/settings/integrations"
            element={<MyApiPage notify={notify} askConfirm={askConfirm} />}
          />
          <Route
            path="/billing/plans"
            element={
              <PlansPage
                user={user}
                notify={notify}
                onSubscriptionUpdated={setSubscription}
              />
            }
          />

          {/* Legacy Customer Route Redirects */}
          <Route path="/clients" element={<Navigate to="/contacts" replace />} />
          <Route path="/whatsapp" element={<Navigate to="/campaigns/whatsapp" replace />} />
          <Route path="/compose" element={<Navigate to="/campaigns/whatsapp" replace />} />
          <Route path="/sms" element={<Navigate to="/campaigns/sms" replace />} />
          <Route path="/calling" element={<Navigate to="/calling-crm" replace />} />
          <Route path="/templates" element={<Navigate to="/campaigns/templates" replace />} />
          <Route path="/logs" element={<Navigate to="/reports/logs" replace />} />
          <Route path="/my-api" element={<Navigate to="/settings/integrations" replace />} />
          <Route path="/plans" element={<Navigate to="/billing/plans" replace />} />

          {/* Super Admin Routes */}
          <Route
            path="/admin/overview"
            element={isSuperAdmin ? <AdminDashboardPage /> : <Navigate to="/dashboard" replace />}
          />
          <Route
            path="/admin/customers"
            element={
              isSuperAdmin ? <AdminUsersPage notify={notify} /> : <Navigate to="/dashboard" replace />
            }
          />
          <Route
            path="/admin/calling-desk"
            element={
              isSuperAdmin ? (
                <CallingPage user={user} notify={notify} askConfirm={askConfirm} />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/admin/plans"
            element={
              isSuperAdmin ? (
                <AdminPlansPage notify={notify} askConfirm={askConfirm} />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/admin/activity-logs"
            element={isSuperAdmin ? <AdminLogsPage /> : <Navigate to="/dashboard" replace />}
          />
          <Route
            path="/admin/integrations"
            element={
              isSuperAdmin ? (
                <SettingsPage
                  notify={notify}
                  askConfirm={askConfirm}
                  onSettingsSaved={setProvider}
                />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />

          {/* Legacy Admin Route Redirects */}
          <Route path="/admin" element={<Navigate to="/admin/overview" replace />} />
          <Route path="/admin/users" element={<Navigate to="/admin/customers" replace />} />
          <Route path="/admin/calling" element={<Navigate to="/admin/calling-desk" replace />} />
          <Route path="/admin/logs" element={<Navigate to="/admin/activity-logs" replace />} />
          <Route path="/settings" element={<Navigate to="/admin/integrations" replace />} />
        </Route>

        <Route path="*" element={<Navigate to={user ? defaultHome : '/login'} replace />} />
      </Routes>
    </>
  );
}
