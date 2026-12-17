import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronDown, HelpCircle, KeyRound, LogOut, Menu, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n/fr';
import { cleanDisplayName } from '../../utils/format';
import { AlertBanner, Button, Modal, UniversityLogo } from '../ui';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export interface NavGroup {
  section: string;
  label?: string;
  items: NavItem[];
}

export const AppShell: React.FC<{
  navItems: NavItem[];
  navGroups?: NavGroup[];
  roleSubtitle?: string;
  activeTab: string;
  onSelectTab: (id: string) => void;
  pageTitle: string;
  pageSubtitle?: string;
  topNotice?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  navItems,
  navGroups,
  roleSubtitle,
  activeTab,
  onSelectTab,
  pageTitle,
  pageSubtitle,
  topNotice,
  children,
}) => {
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
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const navBarRef = useRef<HTMLElement | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (newPw.length < 6) {
      setPwFeedback({ type: 'error', message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwFeedback({ type: 'error', message: 'Les deux nouveaux mots de passe ne correspondent pas.' });
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.post('/auth/change-password', {
        current_password: currentPw,
        new_password: newPw,
      });
      setPwFeedback({ type: 'success', message: res.data?.message || 'Mot de passe mis à jour avec succès.' });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwFeedback({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingPw(false);
    }
  };

  const flatItems = navGroups ? navGroups.flatMap((g) => g.items) : navItems;
  const hasProfileTab = flatItems.some((n) => n.id === 'profile');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (openGroup && navBarRef.current && !navBarRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setOpenGroup(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen, openGroup]);

  const handleQuickSwitch = async (email: string) => {
    if (!email || email === user?.email) return;
    setSwitching(true);
    try {
      await demoLogin(email);
    } catch {
      // Errors are surfaced by AuthContext / API interceptor
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
      {/* Tier 1: Official University Institutional Top Bar (#3D4D6B) */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-4 lg:px-6">
          {/* Left Circular University Crest + Brand */}
          <button
            type="button"
            onClick={() => onSelectTab(flatItems[0]?.id || 'overview')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <UniversityLogo size="nav" variant="circle" />
            <div>
              <div className="text-sm font-bold tracking-wide text-white leading-tight">
                {t.appName}
              </div>
              <div className="hidden text-[10px] text-slate-300 sm:block">
                {roleSubtitle || user?.department_name || t.departmentDefault}
              </div>
            </div>
          </button>

          {/* Right Controls: Demo Switcher, Notifications, User & Logout */}
          <div className="flex items-center gap-2.5">
            {demoMode && demoAccounts.length > 0 && (
              <div className="hidden items-center gap-1.5 rounded-[5px] bg-white/10 px-2.5 py-1 text-xs border border-white/20 md:flex">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F5C518] shrink-0" />
                <select
                  aria-label="Changer de compte démonstration"
                  disabled={switching}
                  value={user?.email || ''}
                  onChange={(e) => handleQuickSwitch(e.target.value)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none max-w-[210px] cursor-pointer"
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

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-[5px] p-1.5 text-slate-100 transition-colors hover:bg-white/10"
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="animate-modal-in absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-[6px] border border-slate-200 bg-white text-slate-800 shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-bold text-[#21385C]">
                      Notifications ({unreadCount} non lues)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          void markAllRead().catch(() => {});
                        }}
                        className="text-[11px] font-semibold text-[#1E75AD] hover:underline"
                      >
                        Tout marquer lu
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        Aucune notification pour le moment.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.is_read) {
                              void markNotificationRead(n.id).catch(() => {});
                            }
                          }}
                          className={`block w-full text-left cursor-pointer px-4 py-2.5 text-xs transition-colors hover:bg-slate-50 ${
                            n.is_read ? 'bg-white text-slate-500' : 'bg-[#EBF6FC]/70 text-[#1E2D44]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#21385C]">{n.title}</span>
                            {!n.is_read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#34A4DF]" />
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-relaxed">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 border-l border-white/20 pl-2.5 sm:flex">
              <button
                type="button"
                onClick={() => {
                  if (hasProfileTab) onSelectTab('profile');
                }}
                title={hasProfileTab ? 'Ouvrir mon profil' : undefined}
                className={`text-right leading-tight ${
                  hasProfileTab
                    ? 'rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                <div className="text-xs font-semibold text-white max-w-[160px] truncate">
                  {cleanDisplayName(user?.full_name || '')}
                </div>
                <div className="text-[10px] font-medium text-[#F5C518]">
                  {roleSubtitle || (user ? t.roles[user.role] : '')}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPwFeedback(null);
                  setPwModalOpen(true);
                }}
                title="Changer mon mot de passe"
                aria-label="Changer mon mot de passe"
                className="rounded-[5px] border border-white/25 bg-white/10 p-1.5 text-white transition-colors hover:bg-white/20"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={logout}
                title="Déconnexion"
                aria-label="Déconnexion"
                className="rounded-[5px] border border-white/25 bg-white/10 p-1.5 text-white transition-colors hover:bg-white/20"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-[5px] border border-white/25 p-1.5 text-white lg:hidden"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Tier 2: Horizontal Official Top Navbar (Direct items OR Clean Grouped Dropdowns) */}
        <nav
          ref={navBarRef}
          aria-label="Navigation principale"
          className="hidden border-t border-white/10 bg-[#2E3F58] lg:block"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap xl:flex-nowrap items-center justify-center gap-0.5 xl:gap-1 px-4 lg:px-6">
            {navGroups && navGroups.length > 0
              ? navGroups.map((group, groupIdx) => {
                  const isSingle = group.items.length === 1;
                  const activeItem = group.items.find((it) => it.id === activeTab);
                  const isGroupActive = Boolean(activeItem);
                  const groupBadge = group.items.reduce((acc, it) => acc + (it.badge || 0), 0);
                  const alignRight = groupIdx >= navGroups.length - 2;

                  if (isSingle) {
                    const item = group.items[0];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTab(item.id);
                          setOpenGroup(null);
                        }}
                        className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 xl:px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          isGroupActive
                            ? 'border-[#F5C518] bg-white/10 text-[#F5C518] font-semibold'
                            : 'border-transparent text-slate-100 hover:bg-white/5 hover:text-[#F5C518]'
                        }`}
                      >
                        <span className={isGroupActive ? 'text-[#F5C518]' : 'text-slate-300'}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                              isGroupActive
                                ? 'bg-[#F5C518] text-[#1E2D44]'
                                : 'bg-[#34A4DF] text-white'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  }

                  const isOpen = openGroup === group.section;
                  const groupLabel =
                    group.label ||
                    group.section.charAt(0) + group.section.slice(1).toLowerCase();

                  return (
                    <div
                      key={group.section}
                      className="relative"
                      onMouseEnter={() => setOpenGroup(group.section)}
                      onMouseLeave={() =>
                        setOpenGroup((cur) => (cur === group.section ? null : cur))
                      }
                    >
                      <button
                        type="button"
                        onClick={() => setOpenGroup(group.section)}
                        className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 xl:px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          isGroupActive
                            ? 'border-[#F5C518] bg-white/10 text-[#F5C518] font-semibold'
                            : 'border-transparent text-slate-100 hover:bg-white/5 hover:text-[#F5C518]'
                        }`}
                      >
                        <span className={isGroupActive ? 'text-[#F5C518]' : 'text-slate-300'}>
                          {(activeItem || group.items[0]).icon}
                        </span>
                        <span>{activeItem ? activeItem.label : groupLabel}</span>
                        {groupBadge > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                              isGroupActive
                                ? 'bg-[#F5C518] text-[#1E2D44]'
                                : 'bg-[#34A4DF] text-white'
                            }`}
                          >
                            {groupBadge}
                          </span>
                        )}
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div
                          className={`absolute ${
                            alignRight ? 'right-0' : 'left-0'
                          } top-full pt-1 z-40`}
                        >
                          <div className="animate-modal-in w-60 rounded-[6px] border border-[#D8DEE6] bg-white py-1.5 text-[#1E2D44] shadow-xl">
                            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              {group.section}
                            </div>
                            {group.items.map((item) => {
                              const active = item.id === activeTab;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    onSelectTab(item.id);
                                    setOpenGroup(null);
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                                    active
                                      ? 'bg-[#EBF6FC] font-semibold text-[#1E75AD]'
                                      : 'text-[#1E2D44] hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <span className={active ? 'text-[#1E75AD]' : 'text-slate-400'}>
                                      {item.icon}
                                    </span>
                                    <span>{item.label}</span>
                                  </span>
                                  {item.badge !== undefined && item.badge > 0 && (
                                    <span className="rounded-full bg-[#EBF6FC] px-1.5 py-0.5 text-[10px] font-bold text-[#1E75AD]">
                                      {item.badge}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              : navItems.map((item) => {
                  const active = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#F5C518] bg-white/10 text-[#F5C518] font-semibold'
                          : 'border-transparent text-slate-100 hover:bg-white/5 hover:text-[#F5C518]'
                      }`}
                    >
                      <span className={active ? 'text-[#F5C518]' : 'text-slate-300'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                            active ? 'bg-[#F5C518] text-[#1E2D44]' : 'bg-[#34A4DF] text-white'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
          </div>
        </nav>

        {/* Mobile & Tablet Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#2E3F58] px-3 py-3 sm:px-4 lg:hidden max-h-[78vh] overflow-y-auto">
            <div className="mb-3 flex items-center justify-between rounded-[5px] bg-white/10 px-3 py-2 sm:hidden">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {cleanDisplayName(user?.full_name || '')}
                </div>
                <div className="text-[10px] font-medium text-[#F5C518]">
                  {roleSubtitle || (user ? t.roles[user.role] : '')}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {navGroups && navGroups.length > 0
                ? navGroups.map((group) => (
                    <div key={group.section} className="space-y-1 rounded-[5px] bg-white/[0.04] p-2">
                      <div className="px-2 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {group.section}
                      </div>
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded px-3 py-2 text-left text-xs ${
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
                            <span className="rounded-full bg-[#34A4DF] px-2 py-0.5 text-[10px] font-bold text-white">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ))
                : navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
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
                        <span className="rounded-full bg-[#34A4DF] px-2 py-0.5 text-[10px] font-bold text-white">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  ))}

              {demoMode && demoAccounts.length > 0 && (
                <div className="mt-2 rounded border border-white/20 bg-white/5 p-2 md:hidden">
                  <div className="mb-1 text-[10px] uppercase text-[#F5C518] font-semibold">
                    Changer de compte démo
                  </div>
                  <select
                    value={user?.email || ''}
                    onChange={(e) => {
                      handleQuickSwitch(e.target.value);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full rounded bg-[#223247] px-2 py-1.5 text-xs text-white"
                  >
                    {demoAccounts.map((acc) => (
                      <option key={acc.email} value={acc.email}>
                        [{t.roles[acc.role]}] {cleanDisplayName(acc.full_name)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-2 sm:col-span-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPwFeedback(null);
                    setPwModalOpen(true);
                  }}
                  className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded border border-white/20 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                >
                  <KeyRound className="h-3.5 w-3.5" /> Mot de passe
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded border border-white/20 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" /> Déconnexion
                </button>
              </div>
            </div>
          </div>
        )}
        {topNotice}
      </header>

      {/* Compact Centered Official Page Title */}
      <div className="mx-auto w-full max-w-7xl px-3 pt-2.5 pb-1 text-center sm:px-4 sm:pt-3.5 lg:px-6">
        <div className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-0.5">
          <h1 className="font-heading text-sm font-bold uppercase tracking-wide text-[#21385C] sm:text-base">
            {pageTitle}
          </h1>
          {pageSubtitle && <p className="text-[11px] text-slate-500">· {pageSubtitle}</p>}
        </div>
        <div className="mx-auto mt-1.5 h-[2px] w-10 rounded-full bg-[#34A4DF]" />
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 pb-8 pt-2.5 sm:px-4 sm:pb-10 sm:pt-3 lg:px-6">
        <div className="space-y-4 sm:space-y-5">{children}</div>
      </main>

      {/* Subtle Institutional Footer */}
      <footer className="border-t border-[#D8DEE6] bg-white py-3.5 text-center text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 sm:px-4">
          <span>
            {t.appName} — {roleSubtitle || t.departmentDefault} · Plateforme Universitaire PFE
          </span>
          <span className="text-slate-300">·</span>
          <Link to="/faq" className="inline-flex items-center gap-1 font-medium text-[#1E75AD] hover:underline">
            <HelpCircle className="h-3 w-3" /> Aide &amp; FAQ
          </Link>
          {demoMode && (
            <>
              <span className="text-slate-300">·</span>
              <span>Données de démonstration pseudonymisées</span>
            </>
          )}
        </div>
      </footer>

      <Modal
        open={pwModalOpen}
        onClose={() => {
          setPwModalOpen(false);
          setPwFeedback(null);
        }}
        title="Changer mon mot de passe"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-3.5">
          {pwFeedback && (
            <AlertBanner
              type={pwFeedback.type}
              message={pwFeedback.message}
              onDismiss={() => setPwFeedback(null)}
            />
          )}
          <div>
            <label className="label-field">Mot de passe actuel <span className="text-red-600">*</span></label>
            <input
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="input-field"
              autoComplete="current-password"
            />
          </div>
          <div>
            <label className="label-field">Nouveau mot de passe (min. 6 caractères) <span className="text-red-600">*</span></label>
            <input
              type="password"
              required
              minLength={6}
              maxLength={128}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="label-field">Confirmer le nouveau mot de passe <span className="text-red-600">*</span></label>
            <input
              type="password"
              required
              minLength={6}
              maxLength={128}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setPwModalOpen(false);
                setPwFeedback(null);
              }}
            >
              Fermer
            </Button>
            <Button type="submit" size="sm" disabled={savingPw}>
              {savingPw ? 'Mise à jour...' : 'Enregistrer le mot de passe'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
