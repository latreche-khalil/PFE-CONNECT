import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { PublicHeader } from '../components/PublicHeader';

export const LandingPage: React.FC = () => {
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

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
      <PublicHeader active="home" />

      {/* Centered Official University Welcome Section — Fits Cleanly in 1 Viewport */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-4 sm:py-6 lg:px-6">
        <section className="mx-auto max-w-3xl text-center">
          {/* Main Official Uppercase Heading */}
          <h1 className="font-heading text-[23px] font-bold uppercase tracking-[0.03em] text-[#21385C] sm:text-[26px]">
            BIENVENUE SUR PFE CONNECT
          </h1>

          {/* Signature Centered Hairline Divider with Sky-Blue Dash */}
          <div className="mx-auto my-2.5 flex w-32 items-center justify-center">
            <span className="h-px flex-1 bg-[#B8C6D9]" />
            <span className="h-[3px] w-10 bg-[#34A4DF]" />
            <span className="h-px flex-1 bg-[#B8C6D9]" />
          </div>

          {/* Bilingual Official University & Department Identity (rich deep navy tone) */}
          <div className="font-heading space-y-0.5 text-[#21385C]">
            <p dir="rtl" className="font-arabic text-[19px] font-bold leading-snug sm:text-[21px]">
              جامعة 20 أوت 1955 سكيكدة - كلية العلوم
            </p>
            <p dir="rtl" className="font-arabic text-[17px] font-bold leading-snug sm:text-[19px]">
              قسم الإعلام الآلي
            </p>
            <p className="pt-0.5 text-[15.5px] font-semibold leading-snug sm:text-[17px]">
              Université 20 Août 1955 Skikda - Faculté des Sciences
            </p>
            <p className="text-[15.5px] font-semibold leading-snug sm:text-[17px]">
              Département d&apos;Informatique
            </p>
          </div>

          {/* Centered Circular University Emblem */}
          <div className="my-3.5 flex justify-center">
            <img
              src="/university-logo.jpg"
              alt="Université 20 Août 1955 – Skikda"
              className="h-20 w-20 rounded-full bg-white object-contain p-1 shadow-sm ring-1 ring-[#C6D2E1] sm:h-[86px] sm:w-[86px]"
            />
          </div>

          {/* Concise Portal Presentation (deep readable ink) */}
          <p className="mx-auto max-w-2xl text-[13.5px] font-medium leading-snug text-[#1E2D44] sm:text-[14px]">
            Plateforme officielle dédiée à la gestion des Projets de Fin d&apos;Études (Licence 3
            &amp; Master 2). Consultez librement les sujets proposés par les enseignants, testez le
            Matching IA sans créer de compte, suivez votre encadrement et accédez au planning des
            soutenances.
          </p>

          {/* Clean Direct Actions */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 rounded-[5px] bg-[#2E8BC0] px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2374A3]"
            >
              <Compass className="h-4 w-4" />
              Explorer les sujets PFE
            </Link>
            <Link
              to="/matching"
              className="inline-flex items-center gap-2 rounded-[5px] border border-[#34A4DF] bg-white px-4 py-2 text-[13px] font-semibold text-[#21385C] transition-colors hover:bg-[#EBF6FC]"
            >
              <Sparkles className="h-4 w-4 text-[#2896D3]" />
              Matching IA (sans compte)
            </Link>
          </div>

          {/* Calm Inline Live Stats Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[13px] font-medium text-[#2E415B]">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[15px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.open_topics_count : '—'}
              </strong>
              <span>Sujets ouverts</span>
            </Link>
            <span className="text-[#94A3B8]" aria-hidden="true">•</span>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[15px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.supervisors_count : '—'}
              </strong>
              <span>Enseignants</span>
            </Link>
            <span className="text-[#94A3B8]" aria-hidden="true">•</span>
            <Link
              to="/matching"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2896D3]"
            >
              <strong className="font-heading text-[15px] font-bold text-[#21385C]">
                {overviewStats ? overviewStats.domains_count : '—'}
              </strong>
              <span>Domaines</span>
            </Link>
          </div>
        </section>
      </main>

      {/* Official Deep Institutional Footer — Matching DEPINFOSKIKDA */}
      <footer className="bg-[#3D4D6B] py-3 text-xs text-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center lg:px-6">
          <div className="space-y-0.5">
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
