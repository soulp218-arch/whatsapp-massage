import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import api from './api/axios';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ClientsPage from './pages/ClientsPage';
import ComposePage from './pages/ComposePage';
import TemplatesPage from './pages/TemplatesPage';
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
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4500);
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
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-rose-600 text-white border-rose-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button onClick={() => setToast(null)} className="opacity-80 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <Routes>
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
              <Navigate to="/login" replace />
            )
          }
        >
          {/* Customer / Messaging Workspace Routes */}
          <Route
            path="/"
            element={
              isSuperAdmin && viewMode === 'admin' ? (
                <Navigate to="/admin" replace />
              ) : (
                <DashboardPage user={user} />
              )
            }
          />
          <Route path="/clients" element={<ClientsPage notify={notify} />} />
          <Route path="/compose" element={<ComposePage notify={notify} />} />
          <Route path="/templates" element={<TemplatesPage notify={notify} />} />
          <Route path="/logs" element={<LogsPage notify={notify} />} />
          <Route
            path="/plans"
            element={
              <PlansPage
                user={user}
                notify={notify}
                onSubscriptionUpdated={setSubscription}
              />
            }
          />

          {/* Super Admin Routes */}
          <Route
            path="/admin"
            element={isSuperAdmin ? <AdminDashboardPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/admin/users"
            element={
              isSuperAdmin ? <AdminUsersPage notify={notify} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="/admin/plans"
            element={
              isSuperAdmin ? <AdminPlansPage notify={notify} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="/admin/logs"
            element={isSuperAdmin ? <AdminLogsPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/settings"
            element={
              isSuperAdmin ? (
                <SettingsPage notify={notify} onSettingsSaved={setProvider} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
        </Route>

        <Route path="*" element={<Navigate to={user ? defaultHome : '/login'} replace />} />
      </Routes>
    </>
  );
}
