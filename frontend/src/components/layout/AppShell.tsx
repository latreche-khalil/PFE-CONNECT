import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, HelpCircle, LogOut, Menu, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n/fr';
import { cleanDisplayName } from '../../utils/format';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export const AppShell: React.FC<{
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  pageTitle: string;
  pageSubtitle?: string;
  children: React.ReactNode;
}> = ({ navItems, activeTab, onSelectTab, pageTitle, pageSubtitle, children }) => {
  const {
    user,
    demoMode,
    demoAccounts,
    demoLogin,
    logout,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllRead,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  const handleQuickSwitch = async (email: string) => {
    if (!email || email === user?.email) return;
    setSwitching(true);
    try {
      await demoLogin(email);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Official University Horizontal Top Navbar (#374A67) */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          {/* Left Circular University Crest + Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onSelectTab(navItems[0]?.id || 'overview')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold text-[#1E6E43] shadow-sm">
                <span className="leading-none text-center">
                  <span className="block text-[10px] text-[#374A67]">INFO</span>
                  <span className="block text-[11px] text-[#1E6E43]">PFE</span>
                </span>
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-bold tracking-wide text-white">{t.appName}</div>
                <div className="text-[10px] text-slate-300">
                  {user?.department_name || t.departmentDefault}
                </div>
              </div>
            </button>
          </div>

          {/* Center Horizontal Navigation Links (Gold Active Item like Official Site) */}
          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const active = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium transition-colors border-b-2 ${
                    active
                      ? 'border-[#F5C518] text-[#F5C518] font-semibold'
                      : 'border-transparent text-slate-100 hover:text-[#F5C518]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-[#2F7CF6] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Demo Switcher, Notifications, User & Logout */}
          <div className="flex items-center gap-2.5">
            {demoMode && demoAccounts.length > 0 && (
              <div className="hidden items-center gap-1.5 rounded bg-white/10 px-2.5 py-1 text-xs border border-white/20 xl:flex">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F5C518] shrink-0" />
                <select
                  aria-label="Changer de compte démonstration"
                  disabled={switching}
                  value={user?.email || ''}
                  onChange={(e) => handleQuickSwitch(e.target.value)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none max-w-[180px]"
                >
                  {!demoAccounts.some((a) => a.email === user?.email) && user && (
                    <option value={user.email} className="text-slate-900">
                      {cleanDisplayName(user.full_name)}
                    </option>
                  )}
                  {demoAccounts.map((acc) => (
                    <option key={acc.email} value={acc.email} className="text-slate-900">
                      [{t.roles[acc.role]}] {cleanDisplayName(acc.full_name)}
                    </option>
                  ))}
                </select>
                {switching && <RefreshCw className="h-3 w-3 animate-spin text-[#F5C518]" />}
              </div>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded p-1.5 text-slate-100 hover:bg-white/10"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded border border-slate-200 bg-white text-slate-800 shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-semibold text-[#2C4B7C]">
                      Notifications ({unreadCount} non lues)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-[11px] font-medium text-[#2F7CF6] hover:underline"
                      >
                        Tout marquer lu
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        Aucune notification pour le moment.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && markNotificationRead(n.id)}
                          className={`cursor-pointer px-4 py-2.5 text-xs ${
                            n.is_read ? 'bg-white text-slate-500' : 'bg-blue-50/60 text-[#2C4B7C]'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="mt-0.5 text-[11px]">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 border-l border-white/20 pl-2.5 md:flex">
              <div className="text-right leading-tight">
                <div className="text-xs font-semibold text-white max-w-[140px] truncate">
                  {user?.full_name.replace(' [Fictif]', '')}
                </div>
                <div className="text-[10px] text-[#F5C518]">
                  {user ? t.roles[user.role] : ''}
                </div>
              </div>
              <button
                onClick={logout}
                title="Déconnexion"
                className="rounded border border-white/25 bg-white/10 p-1.5 text-white hover:bg-white/20"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded border border-white/25 p-1.5 text-white lg:hidden"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#2E3F58] px-4 py-3 lg:hidden">
            <div className="flex flex-col space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-between rounded px-3 py-2 text-left text-sm ${
                    item.id === activeTab
                      ? 'bg-white/10 font-semibold text-[#F5C518]'
                      : 'text-slate-100 hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-[#2F7CF6] px-2 py-0.5 text-[10px] text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
              <button
                onClick={logout}
                className="mt-2 flex items-center gap-2 rounded border border-white/20 px-3 py-2 text-xs text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" /> Déconnexion
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Centered Official Page Title + Short Sky-Blue Underline Accent */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-7 pb-3 text-center">
        <h1 className="text-xl font-bold uppercase tracking-wide text-[#374A67] sm:text-2xl">
          {pageTitle}
        </h1>
        {pageSubtitle && <p className="mt-1 text-xs text-slate-500">{pageSubtitle}</p>}
        <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-4">
        <div className="space-y-5">{children}</div>
      </main>

      {/* Subtle Institutional Footer */}
      <footer className="border-t border-[#D8DEE6] bg-white py-3.5 text-center text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4">
          <span>
            {t.appName} — {t.departmentDefault} · Plateforme Universitaire PFE (IA &amp; OR-Tools)
          </span>
          <span className="text-slate-300">·</span>
          <Link to="/faq" className="inline-flex items-center gap-1 font-medium text-[#0D6EFD] hover:underline">
            <HelpCircle className="h-3 w-3" /> Aide &amp; FAQ
          </Link>
          <span className="text-slate-300">·</span>
          <span>Données de démonstration pseudonymisées</span>
        </div>
      </footer>
    </div>
  );
};
