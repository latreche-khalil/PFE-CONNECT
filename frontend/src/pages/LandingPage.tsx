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
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PublicHeader } from '../components/PublicHeader';
import { Badge, Card, UniversityLogo } from '../components/ui';
import { t } from '../i18n/fr';
import { PublicCatalogTopic } from '../types';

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
    sample_topics: PublicCatalogTopic[];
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
          sample_topics: Array.isArray(res.data.sample_topics) ? res.data.sample_topics : [],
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
      <PublicHeader active="home" />

      {/* Hero Section — Unified with Authenticated Portal Design System */}
      <section className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 lg:px-6 lg:py-11">
          <div className="grid gap-7 lg:grid-cols-12 lg:items-center">
            {/* Left Column: Title + Actions + Dashboard-style KPI Cards */}
            <div className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge variant="teal">Portail Universitaire Officiel · PFE</Badge>
                <Badge variant="green" className="gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Campagne 2025/2026 · Choix ouverts
                </Badge>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#2C4B7C] sm:text-3xl lg:text-[34px] lg:leading-tight">
                Gérez vos projets de fin d&apos;études{' '}
                <span className="text-[#0D6EFD]">de A à Z</span>
              </h1>
              <div className="mt-3 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />
              <p className="mt-3.5 max-w-xl text-sm font-normal leading-relaxed text-slate-700 sm:text-[15px]">
                Trouvez votre sujet PFE grâce au matching IA sans créer de compte, constituez
                votre équipe, suivez l&apos;encadrement et consultez votre planning de soutenance
                dans un seul portail académique.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link
                  to="/matching"
                  className="inline-flex items-center gap-2 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#0B5ED7]"
                >
                  <Sparkles className="h-4 w-4" />
                  Matching IA (sans compte)
                </Link>
                <Link
                  to="/catalog"
                  className="inline-flex items-center gap-2 rounded-[5px] border border-[#B8C4D4] bg-white px-4 py-2 text-sm font-medium text-[#374A67] transition-colors hover:bg-[#F0F4F8]"
                >
                  <Compass className="h-4 w-4" />
                  Explorer les sujets
                </Link>
              </div>

              {/* Dashboard-consistent KPI Cards */}
              <div className="mt-6 grid max-w-lg grid-cols-3 gap-3">
                <Link to="/catalog" className="group block">
                  <Card className="transition-all duration-200 group-hover:border-[#374A67]/45 group-hover:bg-[#F3F6FA] group-hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#374A67]">
                      Sujets ouverts
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-2xl font-bold text-[#2C4B7C]">
                        {overviewStats ? overviewStats.open_topics_count : '—'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#374A67] transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Card>
                </Link>
                <Link to="/catalog" className="group block">
                  <Card className="transition-all duration-200 group-hover:border-[#374A67]/45 group-hover:bg-[#F3F6FA] group-hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#374A67]">
                      Enseignants
                    </div>
                    <div className="mt-1.5 text-2xl font-bold text-[#2C4B7C]">
                      {overviewStats ? overviewStats.supervisors_count : '—'}
                    </div>
                  </Card>
                </Link>
                <Link to="/matching" className="group block">
                  <Card className="transition-all duration-200 group-hover:border-[#374A67]/45 group-hover:bg-[#F3F6FA] group-hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#374A67]">
                      Domaines
                    </div>
                    <div className="mt-1.5 text-2xl font-bold text-[#0D6EFD]">
                      {overviewStats ? overviewStats.domains_count : '—'}
                    </div>
                  </Card>
                </Link>
              </div>
            </div>

            {/* Right Column: Official Portal Card for 1-Click Matching Demo */}
            <div className="lg:col-span-5">
              <Card
                className="transition-all duration-200 hover:border-[#374A67]/40 hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.16)]"
                title={
                  <span className="inline-flex items-center gap-1.5 text-[15px] text-[#1E3350]">
                    <Zap className="h-4 w-4 text-[#374A67]" />
                    Découverte &amp; Matching IA
                  </span>
                }
                subtitle="Testez en 1 clic avec un profil type"
                actions={<Badge variant="green">Sans compte</Badge>}
              >
                <div className="space-y-2">
                  {QUICK_TEST_PROFILES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => navigate(`/matching?preset=${preset.id}`)}
                      className="group flex w-full items-center justify-between rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-3 py-2.5 text-left transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#EEF3F8]"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#2C4B7C] group-hover:text-[#24344D]">
                          {preset.label}
                        </div>
                        <div className="truncate text-xs font-medium text-slate-700">{preset.skills}</div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#374A67] transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center gap-2 border-t border-slate-200/80 pt-3 text-xs font-medium text-slate-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Scores IA explicables · Multilingue FR / EN / AR</span>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area — Same #F4F7FA Canvas & Card System as Authenticated Dashboards */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-7 lg:px-6">
        {/* Section 1: Live Sample Topics inside Official Portal Card */}
        {overviewStats && overviewStats.sample_topics.length > 0 && (
          <Card
            className="transition-all duration-200 hover:border-[#374A67]/40 hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.16)]"
            title={<span className="text-[15px] text-[#1E3350]">Aperçu des sujets PFE ouverts</span>}
            subtitle="Sélection en direct du catalogue officiel du département"
            actions={
              <Link
                to="/catalog"
                className="inline-flex items-center gap-1 rounded-[5px] border border-[#B8C4D4] bg-white px-3 py-1.5 text-xs font-medium text-[#374A67] transition-colors hover:bg-[#F0F4F8]"
              >
                Voir tout le catalogue ({overviewStats.open_topics_count})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <div className="grid gap-4 md:grid-cols-3">
              {overviewStats.sample_topics.slice(0, 3).map((tp, idx) => (
                <Link
                  key={tp.code || `${tp.title}-${idx}`}
                  to="/catalog"
                  className="group flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC]/60 p-4 transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#F3F6FA] hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]"
                >
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                      <Badge variant="teal">{tp.domain}</Badge>
                      {tp.code && (
                        <span className="font-mono text-[11px] font-semibold text-slate-600">
                          {tp.code}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold leading-snug text-[#1E3350] line-clamp-2 transition-colors group-hover:text-[#374A67]">
                      {tp.title}
                    </h3>
                    {tp.supervisor_name && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#374A67]">
                        <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#374A67]" />
                        <span className="truncate">{tp.supervisor_name}</span>
                      </div>
                    )}
                    <p className="mt-2 text-[13px] leading-relaxed text-slate-700 line-clamp-2">
                      {tp.description}
                    </p>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                    <div className="flex flex-wrap gap-1">
                      {(tp.required_skills || []).slice(0, 3).map((sk) => (
                        <Badge key={sk} variant="neutral" className="text-[11px]">
                          {sk}
                        </Badge>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6EFD]">
                      Consulter
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        )}

        {/* Section 2: Dedicated Spaces by Role (Official Card System) */}
        <section aria-labelledby="roles-heading">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="roles-heading" className="text-base font-bold text-[#2C4B7C]">
                Un espace dédié à chaque acteur du PFE
              </h2>
              <p className="text-xs font-medium text-slate-700">
                Interfaces adaptées aux missions de chaque profil universitaire
              </p>
            </div>
            <Link
              to="/faq"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6EFD] hover:underline"
            >
              <HelpCircle className="h-3.5 w-3.5" /> Guide d&apos;utilisation &amp; FAQ
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="group transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#F3F6FA] hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2.5 text-[15px] font-bold text-[#1E3350] transition-colors group-hover:text-[#374A67]">
                    <span className="rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] p-2 text-[#0D6EFD]">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    Étudiants (L3 / M2)
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-700">
                    Découvrez les sujets adaptés à votre profil, formez votre binôme/groupe, déposez
                    vos livrables et consultez votre date et note de soutenance.
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200/80 pt-3">
                  <Link
                    to={user ? dashboardPath : '/register'}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6EFD] hover:underline"
                  >
                    {user ? 'Accéder à mon espace' : 'Créer un compte étudiant'}{' '}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Card>

            <Card className="group transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#F3F6FA] hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2.5 text-[15px] font-bold text-[#1E3350] transition-colors group-hover:text-[#374A67]">
                    <span className="rounded-[5px] border border-emerald-200 bg-emerald-50 p-2 text-emerald-700">
                      <BookOpen className="h-4 w-4" />
                    </span>
                    Enseignants &amp; Jurys
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-700">
                    Publiez vos sujets, gérez vos demandes d&apos;encadrement selon votre capacité,
                    validez les jalons et saisissez vos évaluations de jury.
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200/80 pt-3">
                  <Link
                    to={user ? dashboardPath : '/login'}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Accéder à l&apos;espace enseignant{' '}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Card>

            <Card className="group transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#F3F6FA] hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.18)]">
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2.5 text-[15px] font-bold text-[#1E3350] transition-colors group-hover:text-[#374A67]">
                    <span className="rounded-[5px] border border-[#CBD5E1] bg-[#F1F5F9] p-2 text-[#374A67]">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    Administration &amp; Département
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-700">
                    Importez vos listes Excel/CSV, pilotez le calendrier PFE, générez le planning des
                    soutenances sans conflits (planification automatique) et éditez les PV officiels.
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200/80 pt-3">
                  <Link
                    to={user ? dashboardPath : '/login'}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#374A67] hover:text-[#0D6EFD] hover:underline"
                  >
                    Accéder au pilotage département{' '}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Section 3: Parcours PFE en 4 étapes (Matches Authenticated OverviewTab Style) */}
        <Card
          className="transition-all duration-200 hover:border-[#374A67]/40 hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.16)]"
          title={<span className="text-[15px] text-[#1E3350]">Comment se déroule le cycle PFE ?</span>}
          subtitle="Un parcours simple en 4 étapes claires, de la recherche de sujet jusqu'à la soutenance."
        >
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: 'Étape 1',
                badge: 'teal' as const,
                icon: <Sparkles className="h-4 w-4 text-[#0D6EFD]" />,
                iconBg: 'bg-[#EFF6FF] border-[#BFDBFE]',
                title: 'Découverte & Matching',
                desc: 'Explorez le catalogue ou testez le matching IA selon vos compétences.',
              },
              {
                num: 'Étape 2',
                badge: 'navy' as const,
                icon: <Users className="h-4 w-4 text-[#374A67]" />,
                iconBg: 'bg-[#EEF2F7] border-[#CBD5E1]',
                title: 'Équipe & Encadrant',
                desc: 'Formez votre groupe et faites valider votre demande d’encadrement.',
              },
              {
                num: 'Étape 3',
                badge: 'green' as const,
                icon: <FolderKanban className="h-4 w-4 text-emerald-700" />,
                iconBg: 'bg-emerald-50 border-emerald-200',
                title: 'Espace Projet',
                desc: 'Suivez les étapes officielles et déposez vos livrables validés avec votre encadrant.',
              },
              {
                num: 'Étape 4',
                badge: 'amber' as const,
                icon: <CalendarCheck className="h-4 w-4 text-amber-700" />,
                iconBg: 'bg-amber-50 border-amber-200',
                title: 'Soutenance & PV',
                desc: 'Planning automatique sans conflits, notation du jury et note officielle.',
              },
            ].map((step) => (
                <div
                  key={step.num}
                  className="group rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 transition-all duration-200 hover:border-[#374A67]/45 hover:bg-[#EEF3F8]/70 hover:shadow-[0_6px_18px_-8px_rgba(55,74,103,0.16)]"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-[5px] border ${step.iconBg}`}
                    >
                      {step.icon}
                    </span>
                    <Badge variant={step.badge}>{step.num}</Badge>
                  </div>
                  <h3 className="text-sm font-bold text-[#1E3350] transition-colors group-hover:text-[#374A67]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{step.desc}</p>
                </div>
            ))}
          </div>
        </Card>

        {/* Section 4: Compact Institutional CTA Band */}
        <section className="flex flex-col gap-4 rounded-[6px] bg-[#374A67] px-6 py-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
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
              className="inline-flex items-center gap-1.5 rounded-[5px] bg-white px-4 py-2 text-xs font-semibold text-[#374A67] transition-colors hover:bg-[#F0F4F8]"
            >
              <Compass className="h-3.5 w-3.5" />
              Parcourir le catalogue
            </Link>
            <Link
              to={user ? dashboardPath : '/login'}
              className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B5ED7]"
            >
              {user ? 'Ouvrir mon espace' : 'Se connecter'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Compact Institutional Footer */}
      <footer className="border-t border-[#D8DEE6] bg-white py-5 text-xs font-medium text-slate-700">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row lg:px-6">
          <div className="flex items-center gap-2.5">
            <UniversityLogo size="nav" variant="circle" />
            <span>
              <strong className="font-bold text-[#2C4B7C]">{t.appName}</strong> —{' '}
              {t.departmentDefault}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/catalog" className="transition-colors hover:text-[#0D6EFD]">
              Catalogue
            </Link>
            <Link to="/matching" className="transition-colors hover:text-[#0D6EFD]">
              Matching IA
            </Link>
            <Link to="/faq" className="transition-colors hover:text-[#0D6EFD]">
              Aide &amp; FAQ
            </Link>
            <Link to="/login" className="transition-colors hover:text-[#0D6EFD]">
              Connexion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
