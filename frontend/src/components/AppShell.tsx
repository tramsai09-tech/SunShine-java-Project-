import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { NotificationResponse, Role } from '../types/api';
import { Button, StatusBadge } from './ui';
import { SunShareLogo } from './SunShareLogo';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const navByRole: Record<Role, NavItem[]> = {
  MEMBER: [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/installations', label: 'Installations', icon: Zap },
    { to: '/app/readings', label: 'Energy Readings', icon: Gauge },
    { to: '/app/insights', label: 'Community Insights', icon: BarChart3 },
    { to: '/app/predictions', label: 'Predictions', icon: Sparkles },
    { to: '/app/community-posts', label: 'Opportunity Board', icon: MessageSquare },
  ],
  COMMUNITY_MANAGER: [
    { to: '/app', label: 'Coordinator Overview', icon: LayoutDashboard, end: true },
    { to: '/app/readings', label: 'Reading Review Queue', icon: ClipboardCheck },
    { to: '/app/anomalies', label: 'Data-Quality Alerts', icon: Activity },
    { to: '/app/installations', label: 'Installations', icon: Zap },
    { to: '/app/insights', label: 'Community Insights', icon: BarChart3 },
    { to: '/app/predictions', label: 'Predictions', icon: Sparkles },
    { to: '/app/community-posts', label: 'Opportunity Board', icon: MessageSquare },
    { to: '/app/community', label: 'Community & Members', icon: Settings2 },
    { to: '/app/reports', label: 'Reports', icon: FileBarChart },
  ],
  PLATFORM_ADMIN: [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/communities', label: 'Communities', icon: Building2 },
    { to: '/app/pending-requests', label: 'Pending Requests', icon: Clock },
    { to: '/app/predictions', label: 'Predictions', icon: Sparkles },
  ],
};

const routeTitles: Record<string, string> = {
  '/app': 'Overview',
  '/app/communities': 'Communities',
  '/app/pending-requests': 'Pending Community Requests',
  '/app/predictions': 'Energy Predictions',
  '/app/readings': 'Energy Readings',
  '/app/installations': 'Installations',
  '/app/insights': 'Community Insights',
  '/app/community-posts': 'Opportunity Board',
  '/app/anomalies': 'Data-Quality Alerts',
  '/app/community': 'Community & Members',
  '/app/reports': 'Reports',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);

  const loadNotifications = useCallback(async () => {
    try {
      const [count, list] = await Promise.all([
        api.getUnreadNotificationCount(),
        api.getNotifications(0, 12),
      ]);
      setUnreadCount(count);
      setNotifications(list.content);
    } catch {
      // ignore poll failure
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, user?.id]);

  if (!user) return null;

  const navItems = navByRole[user.role];
  const roleLabel =
    user.role === 'COMMUNITY_MANAGER'
      ? 'Cooperative Coordinator'
      : user.role === 'PLATFORM_ADMIN'
        ? 'Platform Admin'
        : user.memberType === 'PROSUMER'
          ? 'Prosumer'
          : 'Community Member';

  const currentSection = routeTitles[location.pathname] || 'Workspace';

  const handleMarkRead = async (id: number) => {
    await api.markNotificationRead(id);
    loadNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
        <Link to="/" className="overflow-hidden">
          {isCompact ? (
            <span className="w-8 h-8 rounded-lg bg-[#082C65] text-[#C9F75D] font-bold text-xs flex items-center justify-center">
              S
            </span>
          ) : (
            <SunShareLogo size={30} />
          )}
        </Link>
        <button
          type="button"
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[#64748B] hover:text-[#101828] hover:bg-[#F8FAFC] cursor-pointer"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCompact ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-[#64748B]"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!isCompact && (
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <p className="text-xs font-bold text-[#101828] truncate">{roleLabel}</p>
          <p className="text-[11px] font-mono-num text-[#64748B] truncate mt-0.5">
            {user.communityName || 'Global Platform'}
            {user.blockNumber && user.flatNumber ? ` · ${user.blockNumber}-${user.flatNumber}` : ''}
          </p>
        </div>
      )}

      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={isCompact ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isCompact ? 'justify-center' : ''
                } ${
                  isActive
                    ? 'bg-[#0754C8] text-white'
                    : 'text-[#64748B] hover:bg-[#EAF3FF] hover:text-[#082C65]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-2.5 border-t border-[#E2E8F0]">
        <Button
          variant="ghost"
          className={`w-full ${isCompact ? 'justify-center px-0' : 'justify-start'}`}
          onClick={handleLogout}
          title="Sign out"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompact && <span>Sign out</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#101828]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent(false)}</div>
          <div
            className="flex-1 bg-[#082C65]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-[#E2E8F0]"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs truncate">
              <Link to="/" className="text-[#64748B] hover:text-[#0754C8] font-medium">
                SunShare
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0" />
              <span className="text-[#64748B] hidden sm:inline">{roleLabel}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#101828] truncate">{currentSection}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notification Centre */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setNotifOpen((v) => !v);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#EAF3FF] cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#101828]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0754C8] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#101828]">Notification Centre</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#64748B] hover:text-[#101828] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#64748B] text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 text-xs space-y-1.5 ${
                            n.read ? 'bg-white' : 'bg-[#EAF3FF]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-[10px] font-semibold text-[#0754C8]">
                              {n.notificationType}
                            </span>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(n.id)}
                                className="text-[11px] font-semibold text-[#0754C8] hover:underline cursor-pointer"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-[#101828] leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen((v) => !v);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#EAF3FF] cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-[#082C65] text-[#C9F75D] text-xs font-bold flex items-center justify-center">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#101828] max-w-[120px] truncate">
                  {user.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl z-50 p-4 space-y-3">
                  <div>
                    <p className="text-sm font-bold text-[#101828]">{user.name}</p>
                    <p className="text-xs font-mono-num text-[#64748B] truncate">
                      {user.loginEmail}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={user.role} />
                    {user.memberType && <StatusBadge status={user.memberType} />}
                  </div>
                  {user.personalEmail && (
                    <p className="text-xs text-[#64748B]">Email: {user.personalEmail}</p>
                  )}
                  <div className="pt-2 border-t border-[#E2E8F0]">
                    <Button variant="secondary" size="sm" className="w-full" onClick={handleLogout}>
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
