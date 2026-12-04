import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Compass,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { UniversityLogo } from '../components/ui';
import { t } from '../i18n/fr';

const QUICK_TEST_PROFILES = [
  { id: 'ia', label: 'IA & Deep Learning', skills: 'Deep Learning · Computer Vision · RAG & LLM' },
  { id: 'cyber', label: 'Cybersécurité & Réseaux', skills: 'Intrusion Detection · SIEM · Cryptography' },
  { id: 'web', label: 'Développement Web & GL', skills: 'Web Platforms · PHP · MySQL · REST API' },
  { id: 'data', label: 'Science des Données', skills: 'Data Mining · Machine Learning · Python' },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [overviewStats, setOverviewStats] = useState<{
    open_topics_count: number;
    supervisors_count: number;
    domains_count: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get('/public/matching/overview')
      .then((res) => {
        if (!active || !res.data) return;
        setOverviewStats({
          open_topics_count: Number(res.data.open_topics_count ?? 0),
          supervisors_count: Number(res.data.supervisors_count ?? 0),
          domains_count: Number(res.data.domains_count ?? 0),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Unified Institutional Top Bar (#374A67) — identical to PublicMatchingPage, PublicExplorePage & AppShell */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <Link to="/" className="flex items-center gap-3 shrink-0">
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

          <nav className="hidden items-center gap-5 text-[13px] md:flex" aria-label="Navigation principale">
            <Link to="/" className="font-semibold text-[#F5C518]">
              Accueil
            </Link>
            <Link to="/catalog" className="text-slate-100 hover:text-[#F5C518]">
              Sujets PFE
            </Link>
            <Link to="/matching" className="text-slate-100 hover:text-[#F5C518]">
              Matching IA
            </Link>
            <Link to="/faq" className="text-slate-100 hover:text-[#F5C518]">
              Aide &amp; FAQ
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
              >
                Mon espace ({t.roles[user.role]})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[4px] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  Se connecter
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile quick nav bar so navigation stays effortless on small screens */}
        <div className="flex items-center justify-center gap-5 border-t border-white/10 bg-[#2E3F59] px-4 py-1.5 text-xs md:hidden">
          <Link to="/catalog" className="text-slate-100 hover:text-[#F5C518]">
            Sujets PFE
          </Link>
          <Link to="/matching" className="text-slate-100 hover:text-[#F5C518]">
            Matching IA
          </Link>
          <Link to="/faq" className="text-slate-100 hover:text-[#F5C518]">
            Aide &amp; FAQ
          </Link>
        </div>
      </header>

      {/* Hero Section — Clean, Institutional, Immediately Actionable */}
      <section className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 lg:px-6 lg:py-14">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Column: Value Proposition + Direct Actions + Live KPIs */}
            <div className="lg:col-span-7">
              <span className="univ-pill mb-3">
                Portail Universitaire Officiel · Accès Public &amp; Espaces PFE
              </span>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#374A67] sm:text-4xl">
                Gérez vos projets de fin d&apos;études{' '}
                <span className="text-[#0D6EFD]">de A à Z</span>
              </h1>
              <div className="mt-3 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Trouvez votre sujet PFE grâce au matching IA sans créer de compte, constituez
                votre équipe, suivez l&apos;encadrement et consultez votre planning de soutenance
                dans un seul portail académique.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/matching"
                  className="inline-flex items-center gap-2 rounded-[5px] bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0B5ED7]"
                >
                  <Sparkles className="h-4 w-4" />
                  Matching IA (sans compte)
                </Link>
                <Link
                  to="/catalog"
                  className="inline-flex items-center gap-2 rounded-[5px] border border-[#2C4B7C]/40 bg-white px-5 py-2.5 text-sm font-semibold text-[#2C4B7C] hover:bg-[#F0F4F8]"
                >
                  <Compass className="h-4 w-4" />
                  Explorer les sujets
                </Link>
              </div>

              {/* Compact Live Stats Strip */}
              <div className="mt-7 grid grid-cols-3 gap-3 max-w-md">
                <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="text-xl font-extrabold text-[#2C4B7C]">
                    {overviewStats ? overviewStats.open_topics_count : '—'}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Sujets ouverts</div>
                </div>
                <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="text-xl font-extrabold text-[#2C4B7C]">
                    {overviewStats ? overviewStats.supervisors_count : '—'}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Enseignants</div>
                </div>
                <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="text-xl font-extrabold text-[#2C4B7C]">
                    {overviewStats ? overviewStats.domains_count : '—'}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Domaines</div>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive 1-Click Matching Demo Card */}
            <div className="lg:col-span-5">
              <div className="rounded-[5px] border border-[#D8DEE6] border-t-4 border-t-[#0D6EFD] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Zap className="h-3 w-3" /> Tester en 1 clic
                  </span>
                  <span className="text-[11px] font-semibold text-[#2BA6E0]">Sans compte</span>
                </div>

                <h2 className="text-base font-bold text-[#2C4B7C]">
                  Découverte &amp; Matching Intelligent
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Cliquez sur un profil type pour voir immédiatement les sujets recommandés par
                  l&apos;IA :
                </p>

                <div className="mt-3.5 space-y-2">
                  {QUICK_TEST_PROFILES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => navigate(`/matching?preset=${preset.id}`)}
                      className="group flex w-full items-center justify-between rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] px-3 py-2 text-left hover:border-[#0D6EFD] hover:bg-[#EFF6FF]"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#2C4B7C] group-hover:text-[#0D6EFD]">
                          {preset.label}
                        </div>
                        <div className="text-[10px] text-slate-500">{preset.skills}</div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0D6EFD] group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  ))}
                </div>

                <div className="mt-4 rounded-[4px] border border-[#BFDBFE] bg-[#EFF6FF]/70 px-3 py-2.5 text-[11px] text-[#1E3A5F]">
                  <div className="flex items-start gap-2">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                    <span>
                      Pour un matching personnalisé selon <strong>votre spécialité et vos centres d&apos;intérêt</strong>,{' '}
                      <Link to="/login" className="font-bold text-[#0D6EFD] hover:underline">
                        connectez-vous
                      </Link>{' '}
                      ou{' '}
                      <Link to="/register" className="font-bold text-[#0D6EFD] hover:underline">
                        créez un compte
                      </Link>
                      .
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Scores IA explicables · FR / EN / AR</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area on #F4F7FA Canvas — Short, Scannable & Role-Oriented */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 lg:px-6">
        {/* Section 1: Quick Access by Role */}
        <section aria-labelledby="roles-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="roles-heading" className="text-lg font-bold text-[#374A67]">
                Un espace dédié à chaque acteur du PFE
              </h2>
              <div className="mt-1.5 h-[3px] w-12 rounded-full bg-[#2BA6E0]" />
            </div>
            <Link
              to="/faq"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6EFD] hover:underline"
            >
              <HelpCircle className="h-3.5 w-3.5" /> Guide d&apos;utilisation &amp; FAQ
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[5px] border border-[#D8DEE6] border-t-4 border-t-[#0D6EFD] bg-white p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#2C4B7C]">
                  <span className="rounded bg-[#EFF6FF] p-2 text-[#0D6EFD]">
                    <GraduationCap className="h-4 w-4" />
                  </span>
                  Étudiants (L3 / M2)
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Découvrez les sujets adaptés à votre profil, formez votre binôme/groupe, déposez
                  vos livrables et consultez votre date et note de soutenance.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                <Link
                  to="/matching"
                  className="inline-flex items-center gap-1 rounded-[4px] bg-[#0D6EFD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                >
                  Matching IA <ArrowRight className="h-3 w-3" />
                </Link>
                <Link
                  to={user ? dashboardPath : '/register'}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#374A67] hover:bg-[#F8FAFC]"
                >
                  {user ? 'Mon espace' : 'Inscription'}
                </Link>
              </div>
            </div>

            <div className="rounded-[5px] border border-[#D8DEE6] border-t-4 border-t-[#2BA6E0] bg-white p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#2C4B7C]">
                  <span className="rounded bg-sky-50 p-2 text-[#2BA6E0]">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  Enseignants &amp; Jurys
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Publiez vos sujets, gérez vos demandes d&apos;encadrement selon votre capacité,
                  validez les jalons et saisissez vos évaluations de jury.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <Link
                  to={user ? dashboardPath : '/login'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6EFD] hover:underline"
                >
                  Accéder à l&apos;espace enseignant <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="rounded-[5px] border border-[#D8DEE6] border-t-4 border-t-[#374A67] bg-white p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#2C4B7C]">
                  <span className="rounded bg-slate-100 p-2 text-[#374A67]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  Administration &amp; Département
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Importez vos listes Excel/CSV, pilotez le calendrier PFE, générez le planning des
                  soutenances sans conflits (OR-Tools) et éditez les PV officiels.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <Link
                  to={user ? dashboardPath : '/login'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#374A67] hover:text-[#0D6EFD] hover:underline"
                >
                  Accéder au pilotage département <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Compact 4-Step PFE Cycle */}
        <section
          aria-labelledby="cycle-heading"
          className="rounded-[5px] border border-[#D8DEE6] bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-4">
            <h2 id="cycle-heading" className="text-base font-bold text-[#374A67]">
              Comment se déroule le cycle PFE ?
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Un parcours simple en 4 étapes claires, de la recherche de sujet jusqu&apos;à la
              soutenance.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01',
                icon: <Sparkles className="h-4 w-4 text-[#0D6EFD]" />,
                title: 'Découverte & Matching',
                desc: 'Explorez le catalogue ou testez le matching IA selon vos compétences.',
              },
              {
                num: '02',
                icon: <Users className="h-4 w-4 text-[#2BA6E0]" />,
                title: 'Équipe & Encadrant',
                desc: 'Formez votre groupe et faites valider votre demande d’encadrement.',
              },
              {
                num: '03',
                icon: <FolderKanban className="h-4 w-4 text-emerald-600" />,
                title: 'Espace Projet',
                desc: 'Suivez les jalons, tâches Kanban et livrables validés avec votre encadrant.',
              },
              {
                num: '04',
                icon: <CalendarCheck className="h-4 w-4 text-[#374A67]" />,
                title: 'Soutenance & PV',
                desc: 'Planning automatique sans conflits, notation du jury et note officielle.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-white border border-[#D8DEE6] shadow-xs">
                    {step.icon}
                  </span>
                  <span className="text-xs font-extrabold text-[#2BA6E0]">{step.num}</span>
                </div>
                <div className="text-xs font-bold text-[#2C4B7C]">{step.title}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Compact Institutional CTA Band */}
        <section className="rounded-[5px] bg-[#374A67] px-6 py-6 text-white shadow-sm flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-white sm:text-lg">
              Prêt à démarrer votre PFE ?
            </h2>
            <p className="mt-1 text-xs text-slate-200">
              Consultez les sujets disponibles librement ou connectez-vous à votre espace
              universitaire.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-4 py-2 text-xs font-semibold text-[#374A67] hover:bg-slate-100"
            >
              <Compass className="h-3.5 w-3.5" />
              Parcourir le catalogue
            </Link>
            <Link
              to={user ? dashboardPath : '/login'}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
            >
              {user ? 'Ouvrir mon espace' : 'Se connecter'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Compact Institutional Footer */}
      <footer className="border-t border-[#D8DEE6] bg-white py-5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row lg:px-6">
          <div className="flex items-center gap-2.5">
            <UniversityLogo size="nav" variant="circle" />
            <span>
              <strong className="text-[#374A67]">{t.appName}</strong> — {t.departmentDefault}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/catalog" className="hover:text-[#0D6EFD]">
              Catalogue
            </Link>
            <Link to="/matching" className="hover:text-[#0D6EFD]">
              Matching IA
            </Link>
            <Link to="/faq" className="hover:text-[#0D6EFD]">
              Aide &amp; FAQ
            </Link>
            <Link to="/login" className="hover:text-[#0D6EFD]">
              Connexion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
