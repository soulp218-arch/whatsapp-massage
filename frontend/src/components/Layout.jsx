import { useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Send,
  History,
  Settings,
  MessageSquare,
  Menu,
  Bell,
  ChevronDown,
  LogOut,
  X,
  FileCode2,
} from 'lucide-react';

const navGroups = [
  {
    title: 'OVERVIEW',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    title: 'CLIENTS',
    items: [{ to: '/clients', label: 'Clients & Import', icon: Users }],
  },
  {
    title: 'WHATSAPP',
    items: [
      { to: '/compose', label: 'Send Post / Message', icon: Send },
      { to: '/templates', label: 'Create Template', icon: FileCode2 },
      { to: '/logs', label: 'Message Logs', icon: History },
    ],
  },
  {
    title: 'CONFIGURATION',
    items: [{ to: '/settings', label: 'API Settings', icon: Settings }],
  },
];

export default function Layout({ provider, user, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = (user?.name || 'Admin')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const providerLabel =
    provider === 'meta_cloud'
      ? 'Meta Cloud API'
      : provider === 'custom'
        ? 'Custom Client API'
        : 'Test Mode';

  const providerBadge =
    provider === 'test'
      ? 'bg-amber-50 text-amber-700 border-amber-200/80'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200/80';

  const renderNav = (onNavigate) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {navGroups.map((group) => (
        <div key={group.title}>
          {sidebarOpen && (
            <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {group.title}
            </p>
          )}
          <div className="space-y-1">
            {group.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                title={!sidebarOpen ? label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  } ${!sidebarOpen ? 'justify-center' : ''}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarOpen && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex text-slate-800">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white border-r border-slate-200/80 shrink-0 transition-all duration-200 ${
          sidebarOpen ? 'w-60' : 'w-[72px]'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          {sidebarOpen && (
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">WA Client</p>
              <p className="text-[11px] text-slate-400 truncate">Admin Panel</p>
            </div>
          )}
        </div>

        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold text-slate-900">WA Client</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNav(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="hidden md:inline-flex p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              title="Toggle sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden inline-flex p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              title="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/settings"
              className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${providerBadge}`}
            >
              {providerLabel}
            </Link>

            <Link
              to="/logs"
              className="p-2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              title="Message Logs"
            >
              <Bell className="w-4 h-4" />
            </Link>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-full hover:bg-slate-50 transition"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold flex items-center justify-center">
                  {initials}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-slate-800">{user?.name || 'Admin'}</p>
                  <p className="text-[11px] text-slate-400">Super Admin</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200/80 py-1.5 z-20">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {user?.name || 'Admin'}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                    </div>
                    <Link
                      to="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      API Settings
                    </Link>
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-5 w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
