import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UniversityLogo } from './ui';
import { t } from '../i18n/fr';

export type PublicNavKey = 'home' | 'catalog' | 'matching' | 'faq';

interface PublicHeaderProps {
  active: PublicNavKey;
}

const NAV_ITEMS: { key: PublicNavKey; to: string; label: string }[] = [
  { key: 'home', to: '/', label: 'Accueil' },
  { key: 'catalog', to: '/catalog', label: 'Sujets PFE' },
  { key: 'matching', to: '/matching', label: 'Matching IA' },
  { key: 'faq', to: '/faq', label: 'Aide & FAQ' },
];

export const PublicHeader: React.FC<PublicHeaderProps> = ({ active }) => {
  const { user } = useAuth();

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  return (
    <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:grid md:grid-cols-3 lg:px-6">
        {/* Left: Institutional Brand */}
        <Link to="/" className="flex items-center gap-3 shrink-0 justify-self-start">
          <UniversityLogo size="md" variant="circle" />
          <div>
            <div className="text-sm font-bold tracking-wide text-white leading-tight">
              {t.appName}
            </div>
            <div className="hidden text-[11px] text-slate-300 sm:block">
              {t.departmentDefault}
            </div>
          </div>
        </Link>

        {/* Center: Public Navigation Links */}
        <nav
          className="hidden items-center justify-center gap-6 text-[14px] font-medium md:flex justify-self-center"
          aria-label="Navigation principale"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className={
                active === item.key
                  ? 'font-medium text-[#F5C518]'
                  : 'font-normal text-white/95 transition-colors hover:text-[#47B2E4]'
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right: Auth / Space Actions */}
        <div className="flex items-center gap-2 justify-self-end">
          {user ? (
            <Link
              to={dashboardPath}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#34A4DF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2890C9]"
            >
              Mon espace ({t.roles[user.role]})
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-[4px] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
              >
                Se connecter
              </Link>
              <Link
                to="/register"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] bg-[#34A4DF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2890C9]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Créer un compte
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile quick nav bar (unified across all public pages) */}
      <nav
        aria-label="Navigation mobile"
        className="flex items-center justify-center gap-5 border-t border-white/10 bg-[#32425B] px-4 py-1.5 text-xs md:hidden"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={
              active === item.key
                ? 'font-semibold text-[#F5C518]'
                : 'text-slate-100 hover:text-[#F5C518]'
            }
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
};
