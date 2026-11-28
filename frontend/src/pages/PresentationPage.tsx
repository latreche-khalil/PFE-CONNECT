import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Presentation,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SlideMeta {
  id: number;
  shortTitle: string;
  tag: string;
  notesAr: string;
}

const SLIDES: SlideMeta[] = [
  {
    id: 1,
    shortTitle: 'Couverture',
    tag: 'PFE CONNECT',
    notesAr:
      'ابدأ بتعريف سريع: PFE CONNECT منصة ذكية، محلية 100% وقابلة للتدقيق لإدارة مشاريع التخرج L3 و M2 من تشكيل المجموعات حتى المناقشة.',
  },
  {
    id: 2,
    shortTitle: 'Problème',
    tag: '01 • Le Problème',
    notesAr:
      'اشرح المشاكل الأربع من الواقع الجامعي: تعيين يدوي غير شفاف، تضارب جداول اللجان، متابعة غير دقيقة للتقدم، وغياب سجل تتبع للنقاط والوثائق.',
  },
  {
    id: 3,
    shortTitle: 'Solution & Lifecycle',
    tag: '02 • La Solution & Cycle de Vie',
    notesAr:
      'اشرح كيف توحّد المنصة دورة حياة المشروع كاملة في 7 مراحل مترابطة مع فصل تام بين L3 و M2 وبدون أي اعتماد على السحابة.',
  },
  {
    id: 4,
    shortTitle: 'Acteurs',
    tag: '03 • Rôles & Fonctionnalités',
    notesAr:
      'استعرض سريعاً ما يفعله كل فاعل: الطالب (مجموعة، موضوع، مطابقة، متابعة)، الأستاذ (مواضيع، قبول، تحقق من التقدم، لجان ونقاط)، والإدارة (رزنامات، Excel، OR-Tools، أرشيف وAudit).',
  },
  {
    id: 5,
    shortTitle: 'IA Légère',
    tag: '04 • Intelligence Artificielle',
    notesAr:
      'اشرح المحرك الهجين (45% مهارات نادرة IDF، 25% تشابه نصي FR/EN، 20% تخصص، 10% بحث): محلي 100% على CPU عادي، يبرّر كل توصية، ويستبعد تلقائياً الأساتذة المشبعين. وMiniLM جاهز كخيار مستقبلي.',
  },
  {
    id: 6,
    shortTitle: 'Preuve IA',
    tag: '05 • Validation & Ablation',
    notesAr:
      'نقطة القوة العلمية: عند اكتمال المهارات الأداء ممتاز للجميع، لكن بمجرد أن يكتب الطالب وصفاً نصياً فقط ينهار المطابق المهيكل إلى 0.221 بينما يحافظ المحرك الهجين على 0.904 و Hit@3=100% + التفسيرية + فلترة الطاقة الاستيعابية.',
  },
  {
    id: 7,
    shortTitle: 'Jurys OR-Tools',
    tag: '06 • Planification Jurys',
    notesAr:
      'اشرح OR-Tools CP-SAT: نمذجة 8 قيود صارمة + مدقق مستقل بعد الحل. النتيجة: 15/15 مناقشة بصفر تعارض، وعدد مقيّمين قابل للتعديل حسب المستوى (L3=1 و M2=2).',
  },
  {
    id: 8,
    shortTitle: 'Gouvernance',
    tag: '07 • Gouvernance & Sécurité',
    notesAr:
      'اشرح ركائز الثقة: فصل L3/M2، متابعة 3 مؤشرات، سبب إلزامي لتعديل النقطة + مصادقة الرئيس، استيراد Excel وأرشيف RBAC، وسجل Audit كاشف للتلاعب بـ SHA-256 وTriggers SQLite.',
  },
  {
    id: 9,
    shortTitle: 'Architecture',
    tag: '08 • Architecture & Extension',
    notesAr:
      'اشرح التقنيات الخفيفة (React + FastAPI + OR-Tools + SQLite)، التوسع إلى أقسام أخرى (رياضيات، بيولوجيا، فيزياء…) عبر التهيئة، واذكر الحدود العلمية بكل شفافية.',
  },
  {
    id: 10,
    shortTitle: 'Conclusion',
    tag: '09 • Démo Live',
    notesAr:
      'اختم بـ 3 رسائل قوية (محلي وسيادي، مثبت علمياً، جاهز للتجربة الميدانية) ثم اضغط مباشرة على Lancer la Démo Live!',
  },
];

const ABLATION_DATA = [
  { label: '1. Profil complet', structured: 0.941, tfidf: 0.922, hybrid: 0.922, hitS: '100%' },
  { label: '2. Tags partiels', structured: 0.59, tfidf: 0.904, hybrid: 0.904, hitS: '87.5%' },
  { label: '3. Texte seul', structured: 0.221, tfidf: 0.904, hybrid: 0.904, hitS: '37.5%' },
];

const Header: React.FC<{ tag: string; title: string }> = ({ tag, title }) => (
  <div className="border-b border-slate-200 pb-3.5">
    <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-blue-700">
      {tag}
    </span>
    <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
      {title}
    </h1>
  </div>
);

export const PresentationPage: React.FC = () => {
  const { user } = useAuth();
  const [current, setCurrent] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const demoPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  const nextSlide = useCallback(() => {
    setCurrent((prev) => Math.min(SLIDES.length - 1, prev + 1));
  }, []);

  const prevSlide = useCallback(() => {
    setCurrent((prev) => Math.max(0, prev - 1));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen errors
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCurrent(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setCurrent(SLIDES.length - 1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setShowNotes((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextSlide, prevSlide, toggleFullscreen]);

  const meta = SLIDES[current];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Accueil
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <Presentation className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-black text-slate-800">PFE CONNECT</span>
            </div>
          </div>

          {/* Clickable Slide Pills */}
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrent(idx)}
                title={`${s.id}. ${s.shortTitle}`}
                className={`h-2.5 rounded-full transition-all ${
                  idx === current ? 'w-8 bg-blue-600' : 'w-2.5 bg-slate-300 hover:bg-blue-400'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-700">
              {current + 1} / {SLIDES.length}
            </span>
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold ${
                showNotes
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title="Notes orales (touche N)"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Notes</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              title="Plein écran (touche F)"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
            </button>
            <Link
              to={demoPath}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              Démo
            </Link>
          </div>
        </div>
      </header>

      {/* Main Slide Canvas */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500" />

          <div className="min-h-[540px] p-7 sm:p-11 flex flex-col justify-between">
            {/* ==================== SLIDE 1: COVER ==================== */}
            {current === 0 && (
              <div className="grid flex-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8 space-y-6">
                  <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Hackathon • IA légère pour l&apos;université algérienne
                  </span>

                  <div>
                    <h1 className="text-5xl font-black tracking-tight text-slate-900 sm:text-6xl">
                      PFE CONNECT
                    </h1>
                    <div className="mt-4 h-1.5 w-28 rounded-full bg-blue-600" />
                    <p className="mt-5 text-xl font-semibold text-slate-600 sm:text-2xl">
                      Gestion intelligente &amp; locale des Projets de Fin d&apos;Études
                    </p>
                    <p className="mt-1 text-base font-bold text-blue-700">
                      Licence 3 &amp; Master 2 • 100% Offline • Multi-Départements
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {[
                      { label: 'IA Explicable', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
                      { label: 'Jurys OR-Tools', cls: 'border-sky-200 bg-sky-50 text-sky-700' },
                      { label: 'Cycle L3 / M2', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
                      { label: 'Audit SHA-256', cls: 'border-violet-200 bg-violet-50 text-violet-700' },
                    ].map((b) => (
                      <span
                        key={b.label}
                        className={`rounded-full border px-4 py-1.5 text-sm font-extrabold ${b.cls}`}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Big Scannable Numbers */}
                <div className="lg:col-span-4 rounded-2xl border border-blue-100 bg-blue-50/70 p-5 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Base Live Opérationnelle
                  </div>
                  {[
                    { val: '90', label: 'Étudiants', border: 'border-l-blue-600', txt: 'text-blue-600' },
                    { val: '70', label: 'Enseignants', border: 'border-l-sky-500', txt: 'text-sky-600' },
                    { val: '180', label: 'Sujets PFE', border: 'border-l-emerald-500', txt: 'text-emerald-600' },
                    { val: '54', label: 'Projets • 0 Conflit', border: 'border-l-amber-500', txt: 'text-amber-600' },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className={`flex items-center justify-between rounded-xl border border-slate-200 border-l-4 ${k.border} bg-white px-4 py-3 shadow-sm`}
                    >
                      <span className="text-sm font-bold text-slate-700">{k.label}</span>
                      <span className={`text-3xl font-black ${k.txt}`}>{k.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== SLIDE 2: THE PROBLEM ==================== */}
            {current === 1 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="4 problèmes réels dans nos départements" />

                <div className="grid gap-5 md:grid-cols-2">
                  {[
                    {
                      num: '01',
                      title: 'Affectation opaque',
                      tags: ['Choix informels', 'Compétences invisibles', 'Quotas déséquilibrés'],
                      accent: 'border-l-rose-500',
                      badge: 'bg-rose-50 text-rose-700 border-rose-200',
                    },
                    {
                      num: '02',
                      title: 'Planification manuelle',
                      tags: ['Tableurs Excel', 'Conflits horaires / salles', 'Charge inéquitable'],
                      accent: 'border-l-amber-500',
                      badge: 'bg-amber-50 text-amber-700 border-amber-200',
                    },
                    {
                      num: '03',
                      title: 'Suivi fragmenté',
                      tags: ['Avancement non vérifié', 'Retards détectés tard', 'Livrables dispersés'],
                      accent: 'border-l-blue-600',
                      badge: 'bg-blue-50 text-blue-700 border-blue-200',
                    },
                    {
                      num: '04',
                      title: 'Faible traçabilité',
                      tags: ['Notes sans historique', 'Règles L3 / M2 mélangées', 'Aucun audit d’intégrité'],
                      accent: 'border-l-violet-600',
                      badge: 'bg-violet-50 text-violet-700 border-violet-200',
                    },
                  ].map((p) => (
                    <div
                      key={p.num}
                      className={`rounded-2xl border border-slate-200 border-l-4 ${p.accent} bg-slate-50/70 p-6`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`rounded-full border px-3 py-0.5 text-sm font-black ${p.badge}`}>
                          {p.num}
                        </span>
                        <h3 className="text-xl font-extrabold text-slate-900">{p.title}</h3>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {p.tags.map((tg) => (
                          <span
                            key={tg}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
                          >
                            • {tg}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-3 text-base font-extrabold text-rose-800">
                  <AlertTriangle className="h-5 w-5" />
                  Résultat : Perte de temps, erreurs humaines &amp; manque de transparence
                </div>
              </div>
            )}

            {/* ==================== SLIDE 3: SOLUTION & LIFECYCLE ==================== */}
            {current === 2 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="La Solution : Un cycle de vie PFE complet en 7 étapes" />

                {/* Visual 7-Stage Lifecycle */}
                <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-6">
                  <div className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    <FolderKanban className="h-4 w-4" />
                    Lifecycle complet (L3 &amp; M2)
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
                    {[
                      { n: '1', t: 'Groupes', s: '1 à 4 étudiants', c: 'bg-blue-600' },
                      { n: '2', t: 'Sujets', s: 'Catalogue ou libre', c: 'bg-sky-600' },
                      { n: '3', t: 'Matching IA', s: 'Choix encadrant', c: 'bg-indigo-600' },
                      { n: '4', t: 'Affectation', s: 'Quota respecté', c: 'bg-teal-600' },
                      { n: '5', t: 'Workspace', s: 'Suivi 3 métriques', c: 'bg-emerald-600' },
                      { n: '6', t: 'Jurys Auto', s: 'OR-Tools 0 conflit', c: 'bg-amber-500' },
                      { n: '7', t: 'Notes & PV', s: 'Validation + Audit', c: 'bg-violet-600' },
                    ].map((st) => (
                      <div
                        key={st.n}
                        className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm"
                      >
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-full ${st.c} text-base font-black text-white shadow`}
                        >
                          {st.n}
                        </div>
                        <div className="mt-3 text-sm font-extrabold text-slate-900">{st.t}</div>
                        <div className="mt-1 text-xs font-medium text-slate-500">{st.s}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3 Big Solution Pillars */}
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    {
                      title: 'Plateforme Unifiée',
                      sub: '1 seul outil de bout en bout',
                      border: 'border-t-blue-600',
                      txt: 'text-blue-700',
                    },
                    {
                      title: 'IA + Optimisation',
                      sub: 'Recommandation + Planification auto',
                      border: 'border-t-emerald-500',
                      txt: 'text-emerald-700',
                    },
                    {
                      title: '100% Locale & Traçable',
                      sub: 'Zéro cloud • L3 / M2 séparés • SHA-256',
                      border: 'border-t-violet-600',
                      txt: 'text-violet-700',
                    },
                  ].map((pill) => (
                    <div
                      key={pill.title}
                      className={`rounded-xl border border-slate-200 border-t-4 ${pill.border} bg-white p-5 text-center shadow-sm`}
                    >
                      <div className={`text-lg font-black ${pill.txt}`}>{pill.title}</div>
                      <div className="mt-1 text-sm font-semibold text-slate-600">{pill.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== SLIDE 4: ACTORS (STUDENT / PROF / ADMIN) ==================== */}
            {current === 3 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Que fait chaque acteur sur la plateforme ?" />

                <div className="grid flex-1 gap-5 lg:grid-cols-3">
                  {[
                    {
                      title: 'Étudiant',
                      sub: 'Licence 3 & Master 2',
                      icon: GraduationCap,
                      head: 'bg-blue-600',
                      check: 'text-blue-600',
                      actions: [
                        'Former un groupe (1 à 4, anti-doublon)',
                        'Explorer le catalogue des sujets',
                        'Proposer une idée libre',
                        'Lancer le Matching IA encadrant',
                        'Gérer tâches, réunions & mémoire',
                        'Consulter planning, notes & docs',
                      ],
                    },
                    {
                      title: 'Enseignant',
                      sub: 'Encadrant & Membre de Jury',
                      icon: Users,
                      head: 'bg-emerald-600',
                      check: 'text-emerald-600',
                      actions: [
                        'Publier des sujets PFE',
                        'Accepter / refuser les demandes',
                        'Gérer sa capacité & disponibilités',
                        'Valider l’avancement réel (Workspace)',
                        'Consulter son planning de jurys',
                        'Noter par grille L3/M2 & valider (Président)',
                      ],
                    },
                    {
                      title: 'Administration',
                      sub: 'Chef de Département / Comité',
                      icon: ShieldCheck,
                      head: 'bg-slate-800',
                      check: 'text-slate-800',
                      actions: [
                        'Piloter campagnes & KPIs (L3 / M2)',
                        'Importer Excel / CSV (avec aperçu)',
                        'Lancer la génération jurys OR-Tools',
                        'Configurer nb évaluateurs (L3=1 / M2=2)',
                        'Gérer la bibliothèque RBAC & exports',
                        'Vérifier l’intégrité Audit SHA-256',
                      ],
                    },
                  ].map((actor) => {
                    const Icon = actor.icon;
                    return (
                      <div
                        key={actor.title}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col shadow-sm"
                      >
                        <div className={`${actor.head} px-5 py-4 text-white`}>
                          <div className="flex items-center gap-2.5">
                            <Icon className="h-6 w-6" />
                            <div>
                              <h3 className="text-lg font-black leading-tight">{actor.title}</h3>
                              <div className="text-xs text-white/80">{actor.sub}</div>
                            </div>
                          </div>
                        </div>
                        <ul className="flex-1 space-y-3 p-5">
                          {actor.actions.map((act) => (
                            <li
                              key={act}
                              className="flex items-center gap-2.5 text-sm font-semibold text-slate-800"
                            >
                              <CheckCircle2 className={`h-4 w-4 shrink-0 ${actor.check}`} />
                              <span>{act}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== SLIDE 5: LIGHTWEIGHT AI ==================== */}
            {current === 4 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Moteur d'IA Légère : Hybride, Local & Explicable" />

                <div className="grid gap-6 lg:grid-cols-12 items-center">
                  {/* Left: 4 Big Visual Weight Bars */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-4">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        Score pondéré sur 4 critères
                      </div>
                      {[
                        { label: 'Compétences structurées (IDF)', pct: 45, bar: 'bg-blue-600', txt: 'text-blue-700' },
                        { label: 'Similarité textuelle FR/EN (TF-IDF)', pct: 25, bar: 'bg-sky-500', txt: 'text-sky-700' },
                        { label: 'Domaine & sous-spécialité', pct: 20, bar: 'bg-emerald-500', txt: 'text-emerald-700' },
                        { label: 'Axes de recherche & historique', pct: 10, bar: 'bg-violet-600', txt: 'text-violet-700' },
                      ].map((c) => (
                        <div key={c.label}>
                          <div className="flex items-center justify-between text-sm font-extrabold">
                            <span className="text-slate-800">{c.label}</span>
                            <span className={c.txt}>{c.pct}%</span>
                          </div>
                          <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${c.bar}`}
                              style={{ width: `${Math.min(100, c.pct * 1.9)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        { t: '100% Offline', c: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                        { t: 'CPU Standard', c: 'text-blue-700 bg-blue-50 border-blue-200' },
                        { t: 'Filtre Capacité', c: 'text-sky-700 bg-sky-50 border-sky-200' },
                        { t: 'MiniLM Optionnel', c: 'text-violet-700 bg-violet-50 border-violet-200' },
                      ].map((b) => (
                        <div
                          key={b.t}
                          className={`rounded-xl border py-2.5 px-2 text-center text-xs font-extrabold ${b.c}`}
                        >
                          {b.t}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Clean Example Card */}
                  <div className="lg:col-span-5 overflow-hidden rounded-2xl border-2 border-blue-200 bg-white shadow-md">
                    <div className="bg-blue-600 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white">
                      Sortie Explicable • Exemple Live
                    </div>
                    <div className="p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-lg font-black text-slate-900">Dr. Amina Mansouri</div>
                          <div className="text-xs font-semibold text-slate-500">
                            IA • Vision par Ordinateur
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-lg font-black text-white">
                          90.9%
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-center">
                        {[
                          ['Skills', '100%', 'text-blue-600'],
                          ['Texte', '63.6%', 'text-sky-600'],
                          ['Domaine', '100%', 'text-emerald-600'],
                          ['Rech.', '100%', 'text-violet-600'],
                        ].map(([l, v, cls]) => (
                          <div key={l} className="rounded-lg border border-slate-200 bg-slate-50 py-2">
                            <div className="text-[10px] font-bold text-slate-400">{l}</div>
                            <div className={`text-sm font-black ${cls}`}>{v}</div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {['Deep Learning', 'CNN', 'PyTorch', 'Explainable AI', 'Disponible ✓'].map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 6: AI PROOF (ABLATION) ==================== */}
            {current === 5 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Preuve Scientifique : Étude d'Ablation (70 enseignants)" />

                <div className="grid gap-6 lg:grid-cols-12 items-center">
                  {/* Giant Clear Bar Chart */}
                  <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                        <BarChart3 className="h-4 w-4 text-blue-600" />
                        NDCG@3 selon les données étudiant (k = 3)
                      </div>
                      <div className="flex gap-3 text-xs font-bold">
                        <span className="flex items-center gap-1 text-rose-600">
                          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Structuré
                        </span>
                        <span className="flex items-center gap-1 text-slate-500">
                          <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" /> TF-IDF
                        </span>
                        <span className="flex items-center gap-1 text-blue-700">
                          <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Hybride
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-3 gap-4 items-end border-b border-slate-300 pb-2 h-56">
                      {ABLATION_DATA.map((d) => (
                        <div key={d.label} className="flex h-full items-end justify-center gap-2">
                          {[
                            { v: d.structured, bg: 'bg-rose-500', txt: d.structured < 0.7 ? 'text-rose-600' : 'text-slate-700' },
                            { v: d.tfidf, bg: 'bg-slate-400', txt: 'text-slate-500' },
                            { v: d.hybrid, bg: 'bg-blue-600', txt: 'text-blue-700' },
                          ].map((b, bi) => (
                            <div key={bi} className="flex h-44 flex-col items-center justify-end w-9">
                              <span className={`mb-1 text-[11px] font-black ${b.txt}`}>
                                {b.v.toFixed(2)}
                              </span>
                              <div
                                className={`w-8 rounded-t-md ${b.bg}`}
                                style={{ height: `${Math.round(b.v * 100)}%` }}
                              />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 text-center text-xs font-extrabold text-slate-700">
                      {ABLATION_DATA.map((d) => (
                        <div key={d.label}>{d.label}</div>
                      ))}
                    </div>
                  </div>

                  {/* 3 Punchy Key Takeaways */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="rounded-xl border border-slate-200 border-l-4 border-l-slate-400 bg-white p-4">
                      <div className="text-xs font-extrabold uppercase text-slate-500">
                        1. Profil complet
                      </div>
                      <div className="mt-1 text-base font-extrabold text-slate-900">
                        Structuré <span className="text-slate-600">0.941</span> • Hybride{' '}
                        <span className="text-blue-700">0.922</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-500">HitRate@3 = 100%</div>
                    </div>

                    <div className="rounded-xl border border-rose-200 border-l-4 border-l-rose-500 bg-rose-50/70 p-4">
                      <div className="text-xs font-extrabold uppercase text-rose-700">
                        2. Texte libre seul (0 tag)
                      </div>
                      <div className="mt-1 text-base font-black text-rose-700">
                        Structuré s&apos;effondre : 0.221 (Hit 37.5%)
                      </div>
                      <div className="text-sm font-extrabold text-blue-700">
                        Hybride reste stable : 0.904 (Hit 100%)
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/70 p-4">
                      <div className="text-xs font-extrabold uppercase text-emerald-800">
                        3. Valeur ajoutée Hybride
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        Robustesse textuelle + Explicabilité 4 axes + Filtrage capacité
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 7: OR-TOOLS CP-SAT ==================== */}
            {current === 6 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Planification Automatique des Jurys (OR-Tools CP-SAT)" />

                {/* 4 Huge KPIs */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    { v: '15 / 15', l: 'Planifiées', border: 'border-t-blue-600', c: 'text-blue-600' },
                    { v: '0', l: 'Conflit horaire / salle', border: 'border-t-emerald-500', c: 'text-emerald-600' },
                    { v: '0 / 8', l: 'Contrainte violée', border: 'border-t-sky-500', c: 'text-sky-600' },
                    { v: 'L3=1 | M2=2', l: 'Évaluateurs (1..4)', border: 'border-t-amber-500', c: 'text-amber-600' },
                  ].map((k) => (
                    <div
                      key={k.l}
                      className={`rounded-2xl border border-slate-200 border-t-4 ${k.border} bg-white p-5 text-center shadow-sm`}
                    >
                      <div className={`text-3xl font-black ${k.c}`}>{k.v}</div>
                      <div className="mt-1.5 text-sm font-bold text-slate-700">{k.l}</div>
                    </div>
                  ))}
                </div>

                {/* 8 Constraints as Clean Chips */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                  <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    <Cpu className="h-4 w-4 text-blue-600" />
                    8 contraintes strictes + Validateur indépendant
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      '1. 1 créneau & 1 salle / PFE',
                      '2. 0 doublon de salle',
                      '3. 0 doublon d’enseignant',
                      '4. Encadrant obligatoire',
                      '5. Encadrant ≠ Évaluateur',
                      '6. Quota jury L3 / M2',
                      '7. Disponibilités respectées',
                      '8. Équilibrage des charges',
                    ].map((c) => (
                      <div
                        key={c}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-bold text-slate-800 shadow-sm"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-extrabold text-emerald-900">
                  <span>Statut : FEASIBLE</span>
                  <span>•</span>
                  <span>Écart de charge max : 2</span>
                  <span>•</span>
                  <span>Compatibilité moyenne : 60%</span>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 8: GOVERNANCE & AUDIT ==================== */}
            {current === 7 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Gouvernance Académique & Audit Tamper-Evident" />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      icon: Calendar,
                      title: 'L3 ≠ M2',
                      items: ['Calendriers séparés', 'Grilles dédiées (100%)'],
                      top: 'border-t-blue-600',
                      ic: 'text-blue-600',
                    },
                    {
                      icon: Scale,
                      title: '3 Métriques Suivi',
                      items: ['Tâches étudiant', 'Réel encadrant', 'Attendu planning'],
                      top: 'border-t-sky-500',
                      ic: 'text-sky-600',
                    },
                    {
                      icon: Award,
                      title: 'Notes Traçables',
                      items: ['Motif de révision requis', 'Validation Président'],
                      top: 'border-t-emerald-500',
                      ic: 'text-emerald-600',
                    },
                    {
                      icon: FileSpreadsheet,
                      title: 'Excel & Archives',
                      items: ['Aperçu VALID / ERROR', 'Accès strict RBAC'],
                      top: 'border-t-amber-500',
                      ic: 'text-amber-600',
                    },
                  ].map((g) => {
                    const Icon = g.icon;
                    return (
                      <div
                        key={g.title}
                        className={`rounded-2xl border border-slate-200 border-t-4 ${g.top} bg-white p-5 shadow-sm`}
                      >
                        <Icon className={`h-6 w-6 ${g.ic}`} />
                        <h3 className="mt-2.5 text-base font-black text-slate-900">{g.title}</h3>
                        <ul className="mt-3 space-y-1.5 text-sm font-semibold text-slate-600">
                          {g.items.map((it) => (
                            <li key={it}>• {it}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                {/* Crisp SHA-256 Chain */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-base font-black text-slate-900">
                      <Lock className="h-5 w-5 text-blue-600" />
                      Tamper-Evident Audit Log (SHA-256 + Triggers SQL)
                    </div>
                    <span className="rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-black text-white">
                      29 / 29 VÉRIFIÉES
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    {[
                      ['#1', 'GENESIS → 7a3f...'],
                      ['#2', '7a3f... → 4b91...'],
                      ['#28', '9d12... → e51c...'],
                      ['#29', 'e51c... → 3f80...'],
                    ].map(([id, h]) => (
                      <div
                        key={id}
                        className="rounded-xl border border-blue-200 bg-white px-4 py-3 font-mono text-xs shadow-sm"
                      >
                        <span className="font-sans text-sm font-black text-blue-700">Bloc {id}</span>
                        <div className="mt-1 text-slate-600">{h}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 9: ARCHITECTURE & PERSPECTIVES ==================== */}
            {current === 8 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Architecture Légère, Multi-Départements & Perspectives" />

                <div className="grid gap-5 lg:grid-cols-3">
                  {[
                    {
                      icon: Layers,
                      title: 'Frontend',
                      stack: 'React 18 • TypeScript • Tailwind',
                      border: 'border-t-blue-600',
                      txt: 'text-blue-700',
                    },
                    {
                      icon: Cpu,
                      title: 'Backend + IA + OR',
                      stack: 'FastAPI • Scikit-Learn • OR-Tools',
                      border: 'border-t-sky-500',
                      txt: 'text-sky-700',
                    },
                    {
                      icon: Database,
                      title: 'Données & Sécurité',
                      stack: 'SQLite / SQL • JWT RBAC • SHA-256',
                      border: 'border-t-emerald-500',
                      txt: 'text-emerald-700',
                    },
                  ].map((a) => {
                    const Icon = a.icon;
                    return (
                      <div
                        key={a.title}
                        className={`rounded-2xl border border-slate-200 border-t-4 ${a.border} bg-white p-5 shadow-sm`}
                      >
                        <Icon className={`h-6 w-6 ${a.txt}`} />
                        <div className="mt-2 text-lg font-black text-slate-900">{a.title}</div>
                        <div className={`mt-1 text-sm font-bold ${a.txt}`}>{a.stack}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Multi-department chips */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-blue-800">
                    Déploiement Multi-Départements (via configuration des règles &amp; référentiels)
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {[
                      'Informatique ✓',
                      'Mathématiques',
                      'Biologie',
                      'Physique',
                      'Génie Électrique',
                      'Sciences Économiques',
                    ].map((dept, i) => (
                      <span
                        key={dept}
                        className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${
                          i === 0
                            ? 'bg-blue-600 text-white'
                            : 'border border-blue-200 bg-white text-blue-800'
                        }`}
                      >
                        {dept}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Honest Limits Chips */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['Tests OK', '15/15 pytest • 2/2 vitest'],
                    ['Données actuelles', 'Synthétiques → Pilote réel'],
                    ['IA Évolutive', 'MiniLM en option future'],
                    ['ML Retard', 'Après collecte d’historiques'],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center"
                    >
                      <div className="text-xs font-extrabold uppercase text-slate-500">{k}</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== SLIDE 10: CONCLUSION ==================== */}
            {current === 9 && (
              <div className="flex flex-1 flex-col items-center justify-between gap-6 py-2 text-center">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    <Award className="h-4 w-4" />
                    PFE CONNECT
                  </span>
                  <h1 className="mx-auto max-w-3xl text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                    Une IA sobre, explicable et souveraine pour l&apos;université algérienne
                  </h1>
                  <div className="mx-auto h-1.5 w-24 rounded-full bg-blue-600" />
                </div>

                <div className="grid w-full gap-5 md:grid-cols-3">
                  {[
                    { t: 'Sobre & Locale', s: '100% Offline • 0 € API', top: 'border-t-blue-600', c: 'text-blue-700' },
                    { t: 'Scientifique', s: 'Ablation + CP-SAT + SHA-256', top: 'border-t-emerald-500', c: 'text-emerald-700' },
                    { t: 'Prête au Pilote', s: 'L3 / M2 • Multi-Départements', top: 'border-t-amber-500', c: 'text-amber-700' },
                  ].map((p) => (
                    <div
                      key={p.t}
                      className={`rounded-2xl border border-slate-200 border-t-4 ${p.top} bg-slate-50/70 p-6 shadow-sm`}
                    >
                      <div className={`text-2xl font-black ${p.c}`}>{p.t}</div>
                      <div className="mt-2 text-sm font-bold text-slate-600">{p.s}</div>
                    </div>
                  ))}
                </div>

                <div className="w-full max-w-2xl rounded-2xl bg-gradient-to-r from-blue-600 to-sky-600 p-6 text-white shadow-lg">
                  <div className="text-xl font-black">
                    Merci ! Place à la Démonstration Live
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <Link
                      to={demoPath}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-black text-blue-700 shadow hover:bg-blue-50"
                    >
                      <Play className="h-4 w-4" />
                      Lancer la Démo Live
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-white/20"
                    >
                      Retour Accueil
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Minimal Footer */}
            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-400">
              <span>PFE CONNECT • IA légère pour l&apos;université algérienne</span>
              <span className="font-extrabold text-blue-700">
                {current + 1} / {SLIDES.length}
              </span>
            </div>
          </div>
        </div>

        {/* Prev / Next Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={prevSlide}
            disabled={current === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Précédent
          </button>

          <div className="text-xs font-medium text-slate-500">
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono">←</kbd>{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono">→</kbd> naviguer •{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono">F</kbd> plein écran •{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono">N</kbd> notes
          </div>

          <button
            type="button"
            onClick={nextSlide}
            disabled={current === SLIDES.length - 1}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
          >
            Suivant
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Optional Presenter Cue Drawer */}
        {showNotes && (
          <div
            dir="rtl"
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-right shadow-sm"
          >
            <div className="text-xs font-extrabold text-amber-800">
              تذكير للشرح — السلايد {meta.id} ({meta.shortTitle})
            </div>
            <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
              {meta.notesAr}
            </p>
          </div>
        )}
      </main>
    </div>
  );
};
