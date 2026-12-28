import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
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
  CreditCard,
  PhoneCall,
  ShieldCheck,
  UserCog,
  Layers,
  Activity,
  Zap,
  ArrowLeftRight,
  Lock,
} from 'lucide-react';
import { getServiceLockReason } from './ServiceLockGate';

export default function Layout({
  provider,
  user,
  subscription,
  viewMode,
  onToggleViewMode,
  onLogout,
}) {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';
  const showAdminNav = isSuperAdmin && viewMode === 'admin';

  const customerNavGroups = [
    {
      title: 'OVERVIEW',
      items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true }],
    },
    {
      title: 'CONTACTS',
      items: [{ to: '/contacts', label: 'Clients & Import', icon: Users }],
    },
    {
      title: 'WHATSAPP',
      items: [
        { to: '/campaigns/whatsapp', label: 'Send WhatsApp', icon: MessageSquare },
        { to: '/inbox/live-chat', label: 'Live Chat Inbox', icon: MessageSquare },
        { to: '/campaigns/templates', label: 'Create Template', icon: FileCode2 },
      ],
    },
    {
      title: 'NORMAL SMS',
      items: [{ to: '/campaigns/sms', label: 'Send SMS', icon: Send }],
    },
    {
      title: 'CALLING CRM',
      items: [{ to: '/calling-crm', label: 'Calling Sheet & Notes', icon: PhoneCall }],
    },
    {
      title: 'REPORTS',
      items: [{ to: '/reports/logs', label: 'Message Logs', icon: History }],
    },
    {
      title: 'BILLING & API',
      items: [
        { to: '/settings/integrations', label: 'API & Integrations', icon: Settings },
        { to: '/billing/plans', label: 'Plans & Billing', icon: CreditCard },
      ],
    },
  ];

  const adminNavGroups = [
    {
      title: 'SUPER ADMIN',
      items: [
        { to: '/admin/overview', label: 'Admin Overview', icon: ShieldCheck, end: true },
        { to: '/admin/customers', label: 'Users & Activity', icon: UserCog },
        { to: '/admin/calling-desk', label: 'Calling Desk', icon: PhoneCall },
        { to: '/admin/plans', label: 'Manage Plans', icon: Layers },
        { to: '/admin/activity-logs', label: 'Platform Logs', icon: Activity },
      ],
    },
    {
      title: 'CONFIGURATION',
      items: [{ to: '/admin/integrations', label: 'Master API Settings', icon: Settings }],
    },
  ];

  const navGroups = showAdminNav ? adminNavGroups : customerNavGroups;

  const initials = (user?.name || 'User')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const providerLabel =
    provider === 'meta_cloud'
      ? 'Meta Cloud API'
      : provider === 'msg91'
        ? 'MSG91 API'
        : provider === 'custom'
          ? 'Custom Client API'
          : 'Not Configured';

  const handleSwitchMode = () => {
    const nextMode = viewMode === 'admin' ? 'customer' : 'admin';
    onToggleViewMode(nextMode);
    setProfileOpen(false);
    navigate(nextMode === 'admin' ? '/admin/overview' : '/dashboard');
  };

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
            {group.items.map(({ to, label, icon: Icon, end }) => {
              const needsSub = [
                '/campaigns/whatsapp',
                '/inbox/live-chat',
                '/campaigns/templates',
                '/campaigns/sms',
                '/calling-crm',
              ].includes(to);
              const isLocked =
                needsSub &&
                Boolean(getServiceLockReason(subscription, isSuperAdmin, to === '/calling-crm'));

              return (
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
                  {sidebarOpen && <span className="truncate flex-1">{label}</span>}
                  {sidebarOpen && isLocked && (
                    <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  )}
                </NavLink>
              );
            })}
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
              <p className="text-[11px] text-slate-400 truncate">
                {showAdminNav ? 'Super Admin Console' : 'Messaging Suite'}
              </p>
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
            {/* 1-Click Mode Switcher for Super Admin */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleSwitchMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {viewMode === 'admin' ? 'Switch to Customer View' : 'Back to Super Admin'}
              </button>
            )}

            {showAdminNav ? (
              <Link
                to="/admin/integrations"
                className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                  provider === 'test'
                    ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                }`}
              >
                Master API: {providerLabel}
              </Link>
            ) : (
              <Link
                to="/billing/plans"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100 transition"
              >
                <Zap className="w-3.5 h-3.5" />
                {subscription?.is_unlimited
                  ? 'Master Unlimited'
                  : `${subscription?.plan_name || 'Free Trial'} · ${subscription?.remaining_credits ?? 0} credits`}
              </Link>
            )}

            <Link
              to={showAdminNav ? '/admin/activity-logs' : '/reports/logs'}
              className="p-2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              title="Logs"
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
                  <p className="text-xs font-semibold text-slate-800">{user?.name || 'User'}</p>
                  <p className="text-[11px] text-slate-400">
                    {isSuperAdmin ? 'Super Admin' : subscription?.plan_name || 'Customer'}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200/80 py-1.5 z-20">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {user?.name || 'User'}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={handleSwitchMode}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-indigo-700 hover:bg-indigo-50 text-left"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        {viewMode === 'admin' ? 'Switch to Customer View' : 'Back to Super Admin'}
                      </button>
                    )}
                    {showAdminNav ? (
                      <Link
                        to="/admin/integrations"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        Master API Settings
                      </Link>
                    ) : (
                      <Link
                        to="/billing/plans"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Plans &amp; Billing
                      </Link>
                    )}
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
