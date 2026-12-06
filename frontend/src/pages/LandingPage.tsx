import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PublicHeader } from '../components/PublicHeader';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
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
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
      <PublicHeader active="home" />

      {/* Centered Official University Welcome Section — Inspired by DEPINFOSKIKDA */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:py-16 lg:px-6">
        <section className="mx-auto max-w-3xl text-center">
          {/* Main Official Uppercase Heading */}
          <h1 className="font-heading text-[26px] font-bold uppercase tracking-[0.03em] text-[#21385C] sm:text-[30px]">
            BIENVENUE SUR PFE CONNECT
          </h1>

          {/* Signature Centered Hairline Divider with Sky-Blue Dash */}
          <div className="mx-auto my-5 flex w-36 items-center justify-center">
            <span className="h-px flex-1 bg-[#B8C6D9]" />
            <span className="h-[3px] w-10 bg-[#34A4DF]" />
            <span className="h-px flex-1 bg-[#B8C6D9]" />
          </div>

          {/* Bilingual Official University & Department Identity (rich deep navy tone) */}
          <div className="font-heading space-y-2 text-[#21385C]">
            <p dir="rtl" className="font-arabic text-[21px] font-bold leading-snug sm:text-[23px]">
              جامعة 20 أوت 1955 سكيكدة - كلية العلوم
            </p>
            <p dir="rtl" className="font-arabic text-[19px] font-bold leading-snug sm:text-[21px]">
              قسم الإعلام الآلي
            </p>
            <p className="pt-1 text-[17px] font-semibold leading-snug sm:text-[19px]">
              Université 20 Août 1955 Skikda - Faculté des Sciences
            </p>
            <p className="text-[17px] font-semibold leading-snug sm:text-[19px]">
              Département d&apos;Informatique
            </p>
          </div>

          {/* Centered Circular University Emblem */}
          <div className="my-7 flex justify-center">
            <img
              src="/university-logo.jpg"
              alt="Université 20 Août 1955 – Skikda"
              className="h-24 w-24 rounded-full bg-white object-contain p-1.5 shadow-sm ring-1 ring-[#C6D2E1] sm:h-28 sm:w-28"
            />
          </div>

          {/* Concise Portal Presentation (deep readable ink) */}
          <p className="mx-auto max-w-2xl text-[14.5px] font-medium leading-relaxed text-[#1E2D44] sm:text-[15px]">
            Plateforme officielle dédiée à la gestion des Projets de Fin d&apos;Études (Licence 3
            &amp; Master 2). Consultez librement les sujets proposés par les enseignants, testez le
            Matching IA sans créer de compte, suivez votre encadrement et accédez au planning des
            soutenances.
          </p>

          {/* Clean Direct Actions */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 rounded-[5px] bg-[#3D4D6B] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#24344D]"
            >
              <Compass className="h-4 w-4" />
              Explorer les sujets PFE
            </Link>
            <Link
              to="/matching"
              className="inline-flex items-center gap-2 rounded-[5px] border border-[#34A4DF] bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#21385C] transition-colors hover:bg-[#EBF6FC]"
            >
              <Sparkles className="h-4 w-4 text-[#2896D3]" />
              Matching IA (sans compte)
            </Link>
          </div>

          {/* Calm Inline Live Stats Strip */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13.5px] font-medium text-[#2E415B]">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[16px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.open_topics_count : '—'}
              </strong>
              <span>Sujets ouverts</span>
            </Link>
            <span className="text-[#94A3B8]" aria-hidden="true">•</span>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[16px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.supervisors_count : '—'}
              </strong>
              <span>Enseignants</span>
            </Link>
            <span className="text-[#94A3B8]" aria-hidden="true">•</span>
            <Link
              to="/matching"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[16px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.domains_count : '—'}
              </strong>
              <span>Domaines</span>
            </Link>
          </div>
        </section>

        {/* Minimal, Serene 3-Space Access Strip */}
        <section
          aria-label="Espaces de la plateforme"
          className="mx-auto mt-12 grid max-w-4xl gap-4 border-t border-[#CBD5E1] pt-10 md:grid-cols-3"
        >
          <div className="univ-card-hover group flex flex-col justify-between rounded-[6px] border border-[#CFD9E6] bg-white p-5">
            <div>
              <div className="font-heading mb-2.5 inline-flex items-center gap-2 text-[15px] font-bold text-[#21385C]">
                <GraduationCap className="h-4 w-4 text-[#2896D3]" />
                Étudiants (L3 / M2)
              </div>
              <p className="text-[13px] font-medium leading-relaxed text-[#2E415B]">
                Découvrez les sujets ouverts, formez votre groupe, déposez vos livrables et
                consultez votre planning et note de soutenance.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200/80">
              <Link
                to={user ? dashboardPath : '/register'}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1E75AD] hover:text-[#21385C]"
              >
                {user ? 'Accéder à mon espace' : 'Inscription étudiant'}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="univ-card-hover group flex flex-col justify-between rounded-[6px] border border-[#CFD9E6] bg-white p-5">
            <div>
              <div className="font-heading mb-2.5 inline-flex items-center gap-2 text-[15px] font-bold text-[#21385C]">
                <BookOpen className="h-4 w-4 text-[#2896D3]" />
                Enseignants &amp; Jurys
              </div>
              <p className="text-[13px] font-medium leading-relaxed text-[#2E415B]">
                Publiez vos sujets PFE, gérez vos demandes d&apos;encadrement, suivez les étapes
                et saisissez vos notes de jury.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200/80">
              <Link
                to={user ? dashboardPath : '/login'}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1E75AD] hover:text-[#21385C]"
              >
                Espace enseignant
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="univ-card-hover group flex flex-col justify-between rounded-[6px] border border-[#CFD9E6] bg-white p-5">
            <div>
              <div className="font-heading mb-2.5 inline-flex items-center gap-2 text-[15px] font-bold text-[#21385C]">
                <ShieldCheck className="h-4 w-4 text-[#2896D3]" />
                Administration
              </div>
              <p className="text-[13px] font-medium leading-relaxed text-[#2E415B]">
                Pilotez la campagne PFE, gérez les listes, générez le planning des soutenances
                sans conflits et éditez les PV officiels.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200/80">
              <Link
                to={user ? dashboardPath : '/login'}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1E75AD] hover:text-[#21385C]"
              >
                Pilotage département
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Official Deep Institutional Footer — Matching DEPINFOSKIKDA */}
      <footer className="bg-[#3D4D6B] py-5 text-xs text-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center lg:px-6">
          <div className="space-y-1">
            <div>
              Université 20 Août 1955 Skikda :{' '}
              <a
                href="https://www.univ-skikda.dz"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#5BC0F8] hover:underline"
              >
                www.univ-skikda.dz
              </a>
            </div>
            <div>
              Faculté des Sciences —{' '}
              <span className="text-slate-100">Département d&apos;Informatique</span>
            </div>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <div className="text-slate-200">Campagne PFE : 2025 / 2026</div>
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <Link to="/catalog" className="text-[#5BC0F8] hover:underline">
                Sujets PFE
              </Link>
              <Link to="/matching" className="text-[#5BC0F8] hover:underline">
                Matching IA
              </Link>
              <Link to="/faq" className="text-[#5BC0F8] hover:underline">
                Aide &amp; FAQ
              </Link>
              <Link to="/login" className="text-[#5BC0F8] hover:underline">
                Connexion
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
