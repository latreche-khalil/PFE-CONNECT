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
  Globe,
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
    shortTitle: 'Notre Solution',
    tag: '02 • Notre Solution',
    notesAr:
      'اشرح كيف توحّد المنصة دورة حياة المشروع كاملة في 7 مراحل مترابطة (من تشكيل الفريق إلى الأرشفة) على 3 ركائز: منصة موحدة، ذكاء اصطناعي خفيف + تحسين OR-Tools، وحوكمة L3/M2 مع Audit SHA-256.',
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
    tag: '04 • INTELLIGENCE ARTIFICIELLE',
    notesAr:
      'اشرح المحرك من 3 زوايا:\n1) طريقة الحساب: 4 معايير (45% مهارات IDF، 25% نص TF-IDF، 20% تخصص، 10% بحث) + فلترة الطاقة.\n2) التفسيرية: مثال د. أمينة منصوري بدرجة 90.9%.\n3) الذكاء الخفيف (Frugal AI): مقاس فعلياً على Intel Core i5-1145G7 بزمن ~193 ms على CPU عادي، وذاكرة ~176 MB، وبدون GPU (No GPU required) ولا API خارجية.',
  },
  {
    id: 6,
    shortTitle: 'Preuve IA',
    tag: '05 • Validation & Ablation',
    notesAr:
      'نقطة القوة العلمية على 14 استعلاماً × 70 أستاذاً: في الملف الكامل يتفوّق المحرك الهجين (0.906) على كل من المهيكل (0.892) و TF-IDF (0.867). وعند غياب الوسوم ينهار المهيكل إلى 0.156 بينما يحافظ الهجين على 0.837 و Hit@3=100% + التفسيرية وفلترة الطاقة.',
  },
  {
    id: 7,
    shortTitle: 'Jurys OR-Tools',
    tag: '06 • OPTIMISATION & PLANIFICATION',
    notesAr:
      'خطاب السلايد 6:\n« La planification des soutenances est un problème de satisfaction de contraintes. Nous utilisons OR-Tools CP-SAT pour affecter les enseignants, les salles et les créneaux tout en respectant les disponibilités, la composition des jurys et les règles L3/M2. Sur notre scénario de test, les 15 soutenances ont été planifiées, sans conflit horaire ni conflit de salle. Un validateur indépendant vérifie ensuite le planning généré. »\nتوقف عند الرقم: 15/15 — 0 conflit.',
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
    tag: '08 • Architecture & Qualité',
    notesAr:
      'اشرح التقنيات الخفيفة (React + FastAPI + OR-Tools + SQLite)، ونتائج الاختبارات الآلية (15/15 pytest و 2/2 vitest)، واذكر الحدود العلمية الحالية بكل شفافية تمهيداً للمفاجأة في السلايد القادم.',
  },
  {
    id: 10,
    shortTitle: 'Interdisciplinarité',
    tag: '09 • Vision & Interdisciplinarité',
    notesAr:
      'هنا لحظة إبهار اللجنة! بعد إثبات جاهزية المنصة تقنياً، اكشف طموحها الحقيقي: لا تقتصر على قسم الإعلام الآلي فقط، بل تمتد لجميع الأقسام والكليات (رياضيات، بيولوجيا، لغات...) والأجمل من ذلك: جمع طلبة التخصصات المختلفة في مشاريع تخرج مشتركة (مثل: تشفير بين الرياضيات والإعلام الآلي، كشف أمراض الخلايا بين البيولوجيا والذكاء الاصطناعي، ومنصة ذكية لتعليم اللغات بين قسم اللغات والذكاء الاصطناعي).',
  },
  {
    id: 11,
    shortTitle: 'Conclusion',
    tag: '10 • Conclusion & Démo',
    notesAr:
      'اختم بـ 3 رسائل قوية (محلي وسيادي، مثبت علمياً، جاهز للتجربة الميدانية والتعاون بين الكليات) ثم اضغط مباشرة على Lancer la Démo Live!',
  },
];

const ABLATION_DATA = [
  { label: '1. Profil complet', structured: 0.892, tfidf: 0.867, hybrid: 0.906, hitS: '100%' },
  { label: '2. Tags partiels', structured: 0.691, tfidf: 0.893, hybrid: 0.883, hitS: '92.9%' },
  { label: '3. Texte seul', structured: 0.156, tfidf: 0.837, hybrid: 0.837, hitS: '35.7%' },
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
              <div className="flex flex-1 flex-col justify-between gap-6">
                <div className="grid flex-1 gap-7 lg:grid-cols-12 lg:items-center">
                  {/* Left / Center Hero: Big PFE CONNECT + Short Description */}
                  <div className="lg:col-span-6 flex flex-col items-center text-center lg:items-start lg:text-left space-y-5">
                    <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      Hackathon IA — IA légère pour l&apos;université algérienne
                    </span>

                    <div className="w-full">
                      <h1 className="text-5xl font-black tracking-tight text-slate-900 sm:text-6xl">
                        PFE <span className="text-blue-600">CONNECT</span>
                      </h1>
                      <div className="mx-auto mt-3.5 h-1.5 w-28 rounded-full bg-blue-600 lg:mx-0" />
                      <p className="mt-4 text-lg font-extrabold text-slate-800 sm:text-xl">
                        Plateforme intelligente de gestion du cycle des Projets de Fin d&apos;Études
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                        Du choix du sujet et la formation des équipes, jusqu&apos;à l&apos;encadrement,
                        la soutenance et l&apos;archivage.{' '}
                        <strong className="text-slate-800">
                          Toutes les étapes du PFE, unifiées sur une seule plateforme.
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Right Side: Visual PFE Journey Illustration */}
                  <div className="lg:col-span-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-3 shadow-sm">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                      <img
                        src="/pfe-journey.jpg"
                        alt="Cycle PFE CONNECT : Student -> AI Matching -> Supervision -> Jury -> Defense"
                        className="w-full aspect-video object-contain bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Team & University Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5 text-blue-700">
                    <Users className="h-4 w-4" />
                    Team : OUTLIERS
                  </span>
                  <span className="text-slate-600">
                    Hackathon IA — IA légère pour l&apos;université algérienne
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-800">
                    <GraduationCap className="h-4 w-4 text-emerald-600" />
                    Université 20 Août 1955 – Skikda
                  </span>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 2: THE PROBLEM ==================== */}
            {current === 1 && (
              <div className="flex flex-1 flex-col justify-between gap-5">
                <Header
                  tag={meta.tag}
                  title="Un même parcours PFE, trois acteurs confrontés à des défis différents."
                />

                <div className="grid flex-1 gap-4 lg:grid-cols-3">
                  {[
                    {
                      tag: '01 — CÔTÉ ÉTUDIANT 🎓',
                      subtitle: 'Trouver le bon projet et le bon encadrement',
                      headBg: 'bg-blue-600',
                      accentText: 'text-blue-700',
                      bulletColor: 'text-blue-600',
                      points: [
                        'Difficulté à identifier un sujet adapté à ses compétences et à ses centres d’intérêt.',
                        'Risque d’être encadré par un enseignant dont l’expertise est éloignée du domaine du projet.',
                        'Manque de visibilité sur l’avancement, les échéances et les retours de l’encadrant.',
                      ],
                    },
                    {
                      tag: '02 — CÔTÉ ENSEIGNANT 👨‍🏫',
                      subtitle: 'Encadrer, suivre et évaluer efficacement',
                      headBg: 'bg-amber-500',
                      accentText: 'text-amber-800',
                      bulletColor: 'text-amber-600',
                      points: [
                        'Difficulté à recevoir des projets correspondant à ses domaines d’expertise.',
                        'Répartition parfois déséquilibrée du nombre de projets à encadrer.',
                        'Suivi des étudiants, des livrables et des corrections dispersé entre plusieurs outils.',
                      ],
                    },
                    {
                      tag: '03 — CÔTÉ ADMINISTRATION 🏛️',
                      subtitle: 'Coordonner et contrôler tout le processus',
                      headBg: 'bg-rose-600',
                      accentText: 'text-rose-700',
                      bulletColor: 'text-rose-600',
                      points: [
                        'Affectation des sujets, des encadrants et constitution des jurys difficiles à coordonner.',
                        'Difficulté à faire correspondre les compétences des membres du jury aux domaines des projets.',
                        'Planification manuelle des soutenances : disponibilités, salles et conflits.',
                        'Gestion et suivi des règles, évaluations et dossiers L3 / M2.',
                      ],
                    },
                  ].map((col) => (
                    <div
                      key={col.tag}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm"
                    >
                      <div className={`${col.headBg} px-4 py-2.5 text-xs font-black tracking-wider text-white`}>
                        {col.tag}
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className={`text-sm font-extrabold ${col.accentText}`}>
                          {col.subtitle}
                        </h3>
                        <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700">
                          {col.points.map((pt) => (
                            <li key={pt} className="flex items-start gap-2">
                              <span className={`mt-0.5 text-sm font-black leading-none ${col.bulletColor}`}>
                                •
                              </span>
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-3 text-center">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-700">
                    <AlertTriangle className="h-4 w-4" />
                    Une conséquence commune
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-rose-900">
                    Perte de temps • Décisions difficiles à coordonner • Suivi fragmenté • Risque d&apos;inadéquation académique
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 3: NOTRE SOLUTION ==================== */}
            {current === 2 && (
              <div className="flex flex-1 flex-col justify-between gap-5">
                <Header
                  tag={meta.tag}
                  title="Un cycle de vie PFE complet, de l'équipe à l'archivage."
                />

                {/* Section 1: 7 Integrated Steps (Heading outside, larger full-width step cards) */}
                <div>
                  <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    <FolderKanban className="h-4 w-4" />
                    Un parcours intégré en 7 étapes (L3 &amp; M2)
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
                    {[
                      {
                        n: '01',
                        t: 'Constitution des équipes',
                        s: '1 à 4 étudiants',
                        c: 'bg-blue-600',
                        border: 'border-t-blue-600',
                      },
                      {
                        n: '02',
                        t: 'Choix du sujet',
                        s: 'Catalogue ou proposition libre',
                        c: 'bg-sky-600',
                        border: 'border-t-sky-600',
                      },
                      {
                        n: '03',
                        t: 'Matching IA',
                        s: 'Recommandation sujet – étudiant – encadrant',
                        c: 'bg-indigo-600',
                        border: 'border-t-indigo-600',
                      },
                      {
                        n: '04',
                        t: 'Validation & Affectation',
                        s: 'Demandes, capacités et quotas vérifiés',
                        c: 'bg-teal-600',
                        border: 'border-t-teal-600',
                      },
                      {
                        n: '05',
                        t: 'Espace de suivi',
                        s: 'Jalons • Tâches • Livrables • 3 indicateurs',
                        c: 'bg-emerald-600',
                        border: 'border-t-emerald-600',
                      },
                      {
                        n: '06',
                        t: 'Planification des jurys',
                        s: 'Optimisation OR-Tools • Contraintes vérifiées',
                        c: 'bg-amber-500',
                        border: 'border-t-amber-500',
                      },
                      {
                        n: '07',
                        t: 'Évaluation & Archivage',
                        s: "Notes • Validation • PV • Journal d'audit",
                        c: 'bg-violet-600',
                        border: 'border-t-violet-600',
                      },
                    ].map((st) => (
                      <div
                        key={st.n}
                        className={`flex min-h-[175px] flex-col items-center justify-start rounded-xl border border-slate-200 border-t-4 ${st.border} bg-slate-50/70 p-3.5 text-center shadow-sm`}
                      >
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-full ${st.c} text-sm font-black text-white shadow-sm`}
                        >
                          {st.n}
                        </div>
                        <div className="mt-3 text-xs font-black uppercase tracking-tight text-slate-900 leading-snug">
                          {st.t}
                        </div>
                        <div className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
                          {st.s}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 2: 3 Solution Pillars */}
                <div>
                  <div className="mb-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Une plateforme, trois piliers
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    {[
                      {
                        title: 'PLATEFORME UNIFIÉE',
                        sub: 'Un seul environnement pour étudiants, enseignants et administration.',
                        border: 'border-t-blue-600',
                        txt: 'text-blue-700',
                      },
                      {
                        title: 'IA LÉGÈRE + OPTIMISATION',
                        sub: 'Recommandations intelligentes et planification automatisée.',
                        border: 'border-t-emerald-500',
                        txt: 'text-emerald-700',
                      },
                      {
                        title: 'GOUVERNANCE & TRAÇABILITÉ',
                        sub: 'Règles L3 / M2 configurables • Audit chaîné par SHA-256',
                        border: 'border-t-violet-600',
                        txt: 'text-violet-700',
                      },
                    ].map((pill) => (
                      <div
                        key={pill.title}
                        className={`rounded-xl border border-slate-200 border-t-4 ${pill.border} bg-white p-4 text-center shadow-sm`}
                      >
                        <div className={`text-sm font-black tracking-wide ${pill.txt}`}>
                          {pill.title}
                        </div>
                        <div className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-600">
                          {pill.sub}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 4: ACTORS (STUDENT / PROF / ADMIN) ==================== */}
            {current === 3 && (
              <div className="flex flex-1 flex-col justify-between gap-4">
                <Header
                  tag={meta.tag}
                  title="Un espace dédié à chaque acteur. Un processus partagé."
                />

                <div className="grid flex-1 gap-4 lg:grid-cols-3">
                  {/* ÉTUDIANT */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm">
                    <div className="bg-blue-600 px-4 py-3 text-white">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="h-5 w-5" />
                        <h3 className="text-base font-black tracking-wide">ÉTUDIANT</h3>
                      </div>
                      <div className="mt-0.5 text-xs italic text-blue-100">
                        L3 &amp; M2 — Choisir, collaborer et progresser
                      </div>
                    </div>
                    <div className="flex-1 space-y-3 p-4 text-xs leading-snug text-slate-700">
                      <div>
                        <div className="mb-1.5 font-black text-blue-800">
                          Avant de commencer le travail sur le mémoire :
                        </div>
                        <ul className="space-y-1.5">
                          {[
                            'Créer ou rejoindre une équipe (1 à 4 étudiants).',
                            'Explorer les sujets ou proposer une idée libre.',
                            "Recevoir des recommandations IA de sujets et d'encadrants.",
                            "Envoyer une demande d'encadrement et suivre son statut.",
                          ].map((item) => (
                            <li key={item} className="flex items-start gap-2 font-medium">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-t border-slate-200 pt-2.5">
                        <div className="mb-1.5 font-black text-blue-800">
                          Pendant et après le travail sur le mémoire :
                        </div>
                        <ul className="space-y-1.5">
                          {[
                            'Gérer tâches, livrables, réunions et mémoire.',
                            'Consulter planning, retours, notes et documents.',
                          ].map((item) => (
                            <li key={item} className="flex items-start gap-2 font-medium">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* ENSEIGNANT */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm">
                    <div className="bg-emerald-600 px-4 py-3 text-white">
                      <div className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        <h3 className="text-base font-black tracking-wide">ENSEIGNANT</h3>
                      </div>
                      <div className="mt-0.5 text-xs italic text-emerald-100">
                        Deux rôles : Encadrant &amp; Membre de jury
                      </div>
                    </div>
                    <div className="flex-1 space-y-3 p-4 text-xs leading-snug text-slate-700">
                      <div>
                        <div className="mb-1.5 font-black text-emerald-800">
                          En tant qu&apos;encadrant :
                        </div>
                        <ul className="space-y-1.5">
                          {[
                            "Publier des sujets et définir sa capacité d'encadrement.",
                            'Accepter, refuser ou demander une modification.',
                            "Suivre les jalons, commenter les livrables et confirmer l'avancement réel.",
                          ].map((item) => (
                            <li key={item} className="flex items-start gap-2 font-medium">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-t border-slate-200 pt-2.5">
                        <div className="mb-1.5 font-black text-emerald-800">
                          En tant que membre de jury :
                        </div>
                        <ul className="space-y-1.5">
                          {[
                            'Déclarer ses disponibilités et consulter son planning.',
                            'Évaluer les projets selon la grille L3 / M2.',
                            'En tant que président : vérifier et valider les notes.',
                          ].map((item) => (
                            <li key={item} className="flex items-start gap-2 font-medium">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* ADMINISTRATION */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm">
                    <div className="bg-slate-800 px-4 py-3 text-white">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5" />
                        <h3 className="text-base font-black tracking-wide">ADMINISTRATION</h3>
                      </div>
                      <div className="mt-0.5 text-xs italic text-slate-300">
                        Chef de département — Piloter et contrôler
                      </div>
                    </div>
                    <ul className="flex-1 space-y-2 p-4 text-xs leading-snug text-slate-700">
                      {[
                        'Configurer les campagnes, règles et paramètres L3 / M2.',
                        'Importer les données Excel / CSV avec aperçu et validation.',
                        'Générer et organiser les jurys avec OR-Tools.',
                        'Suivre les projets, les indicateurs et les échéances.',
                        'Gérer les rôles, les accès (RBAC) et la bibliothèque documentaire.',
                        "Exporter les documents et vérifier le journal d'audit SHA-256.",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2 font-medium">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-700" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-center text-xs font-black tracking-widest text-blue-900">
                  TROIS ACTEURS • TROIS ESPACES • UNE PLATEFORME
                </div>
              </div>
            )}

            {/* ==================== SLIDE 5: LIGHTWEIGHT AI ==================== */}
            {current === 4 && (
              <div className="flex flex-1 flex-col justify-between gap-4">
                <Header
                  tag="04 • INTELLIGENCE ARTIFICIELLE"
                  title="Un moteur de matching hybride, léger et explicable."
                />

                <div className="grid flex-1 gap-4 lg:grid-cols-3">
                  {/* ZONE 1: COMMENT LE MATCHING FONCTIONNE */}
                  <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <Cpu className="h-5 w-5 text-blue-600" />
                      <h3 className="text-xs font-black tracking-wide text-slate-900 uppercase">
                        1. Comment le matching fonctionne
                      </h3>
                    </div>

                    <div className="mt-2.5 text-xs font-semibold text-slate-500">
                      Score de compatibilité basé sur 4 critères :
                    </div>

                    <div className="mt-2.5 flex-1 space-y-2.5">
                      {[
                        { label: 'Compétences structurées (IDF)', pct: 45, col: 'bg-blue-600', txt: 'text-blue-700' },
                        { label: 'Similarité textuelle FR/EN (TF-IDF)', pct: 25, col: 'bg-sky-500', txt: 'text-sky-700' },
                        { label: 'Domaine & sous-spécialité', pct: 20, col: 'bg-emerald-500', txt: 'text-emerald-700' },
                        { label: 'Axes de recherche & historique', pct: 10, col: 'bg-violet-600', txt: 'text-violet-700' },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                            <span>{item.label}</span>
                            <span className={`font-black ${item.txt}`}>{item.pct}%</span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${item.col}`}
                              style={{ width: `${Math.min(100, item.pct * 2)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>Filtre indépendant : capacité d&apos;encadrement disponible.</span>
                    </div>
                  </div>

                  {/* ZONE 2: UNE RECOMMANDATION EXPLICABLE */}
                  <div className="flex flex-col rounded-2xl border-2 border-blue-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-2 border-b border-blue-100 pb-2.5">
                      <Sparkles className="h-5 w-5 text-blue-600" />
                      <h3 className="text-xs font-black tracking-wide text-blue-900 uppercase">
                        2. Une recommandation explicable
                      </h3>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-black text-slate-900">Dr Amina Mansouri</div>
                        <div className="text-xs font-semibold text-slate-500">IA • Vision par ordinateur</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-black text-blue-600">90,9%</div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Score de compatibilité
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 text-xs">
                      <div className="grid grid-cols-2 bg-slate-100 px-3 py-1.5 font-bold text-slate-600">
                        <span>Critère</span>
                        <span className="text-right">Compatibilité</span>
                      </div>
                      <div className="divide-y divide-slate-100 bg-white">
                        {[
                          ['Compétences', '100%', 'text-blue-600'],
                          ['Similarité textuelle', '63,6%', 'text-sky-600'],
                          ['Domaine', '100%', 'text-emerald-600'],
                          ['Recherche', '100%', 'text-violet-600'],
                        ].map(([crit, comp, colClass]) => (
                          <div key={crit} className="grid grid-cols-2 px-3 py-1.5 font-semibold text-slate-700">
                            <span>{crit}</span>
                            <span className={`text-right font-black ${colClass}`}>{comp}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                        Compétences correspondantes :
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {['Deep Learning', 'CNN', 'PyTorch', 'Explainable AI'].map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700 border border-blue-200"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-auto pt-3">
                      <div className="flex items-center gap-1.5 text-xs font-black text-emerald-700">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span>Capacité disponible ✓</span>
                      </div>
                    </div>
                  </div>

                  {/* ZONE 3: UNE IA FRUGALE */}
                  <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                        <Award className="h-5 w-5 text-amber-500" />
                        <h3 className="text-xs font-black tracking-wide text-slate-900 uppercase">
                          3. Une IA frugale (Mesures Réelles)
                        </h3>
                      </div>

                      <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700">
                        {[
                          {
                            title: 'Exécution locale sur CPU standard.',
                            desc: '~193 ms mesurés sur Intel Core i5-1145G7 (70 profs) — No GPU required.',
                          },
                          {
                            title: 'Modèle ultra-compact (137,9 Ko) & ~176 Mo RAM.',
                            desc: 'Sans API externe ni ~2 Go de PyTorch — 100 % souverain et autonome.',
                          },
                          {
                            title: 'MiniLM disponible en extension optionnelle.',
                            desc: 'Activable via ENABLE_SENTENCE_TRANSFORMERS=true si serveur dédié.',
                          },
                        ].map((item) => (
                          <div key={item.title} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                            <div className="flex items-start gap-2 font-bold text-slate-900">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                              <span>{item.title}</span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500 pl-5">
                              {item.desc}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-center">
                      <div className="text-xs font-black text-amber-900">
                        NDCG@3 = 0.906 • 0 € API Cloud
                      </div>
                      <div className="text-[11px] font-medium text-amber-700 mt-0.5">
                        Conçu pour l&apos;infrastructure universitaire locale
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-center text-xs font-black tracking-widest text-blue-900">
                  RECOMMANDER • EXPLIQUER • FILTRER
                </div>
              </div>
            )}

            {/* ==================== SLIDE 6: AI PROOF (ABLATION) ==================== */}
            {current === 5 && (
              <div className="flex flex-1 flex-col justify-between gap-6">
                <Header tag={meta.tag} title="Preuve Scientifique : 14 requêtes × 70 enseignants" />

                <div className="grid gap-6 lg:grid-cols-12 items-center">
                  {/* Giant Clear Bar Chart */}
                  <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                        <BarChart3 className="h-4 w-4 text-blue-600" />
                        NDCG@3 selon la complétude des données (k = 3)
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
                                {b.v.toFixed(3)}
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
                    <div className="rounded-xl border border-blue-200 border-l-4 border-l-blue-600 bg-blue-50/60 p-4">
                      <div className="text-xs font-extrabold uppercase text-blue-700">
                        1. Profil complet (14 requêtes)
                      </div>
                      <div className="mt-1 text-base font-black text-blue-700">
                        Hybride : 0.906 🏆 <span className="font-semibold text-slate-600">vs Structuré 0.892 / TF-IDF 0.867</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-600">
                        Meilleur P@3 (0.381), R@3 (0.738) et Hit@3 (100%)
                      </div>
                    </div>

                    <div className="rounded-xl border border-rose-200 border-l-4 border-l-rose-500 bg-rose-50/70 p-4">
                      <div className="text-xs font-extrabold uppercase text-rose-700">
                        2. Texte libre seul (0 tag)
                      </div>
                      <div className="mt-1 text-base font-black text-rose-700">
                        Structuré s&apos;effondre : 0.156 (Hit 35.7%)
                      </div>
                      <div className="text-sm font-extrabold text-blue-700">
                        Hybride reste solide : 0.837 (Hit 100%)
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/70 p-4">
                      <div className="text-xs font-extrabold uppercase text-emerald-800">
                        3. Valeur ajoutée prouvée
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        Meilleur classement global + Robustesse + Explicabilité + Capacité
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 7: OR-TOOLS CP-SAT ==================== */}
            {current === 6 && (
              <div className="flex flex-1 flex-col justify-between gap-5">
                <Header
                  tag="06 • OPTIMISATION & PLANIFICATION"
                  title="Planification automatique des soutenances par OR-Tools CP-SAT"
                />

                {/* 1. TOP: 4 Crisp KPIs */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    { v: '15 / 15', l: 'Soutenances planifiées', border: 'border-t-blue-600', c: 'text-blue-600' },
                    { v: '0', l: 'Conflit horaire ou salle', border: 'border-t-emerald-500', c: 'text-emerald-600' },
                    { v: '8 / 8', l: 'Contraintes respectées', border: 'border-t-sky-500', c: 'text-sky-600' },
                    { v: 'Δ ≤ 2', l: 'Écart de charge max', border: 'border-t-amber-500', c: 'text-amber-600' },
                  ].map((k) => (
                    <div
                      key={k.l}
                      className={`rounded-2xl border border-slate-200 border-t-4 ${k.border} bg-white p-4 text-center shadow-sm`}
                    >
                      <div className={`text-3xl font-black tracking-tight ${k.c}`}>{k.v}</div>
                      <div className="mt-1 text-xs font-extrabold text-slate-700">{k.l}</div>
                    </div>
                  ))}
                </div>

                {/* 2. MIDDLE: Clean Split (Constraints vs Engine Pipeline) */}
                <div className="grid flex-1 gap-5 lg:grid-cols-12 items-stretch">
                  {/* Left: 8 Constraints in scannable keywords */}
                  <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <h3 className="text-xs font-black tracking-wider text-slate-800 uppercase">
                          8 Contraintes Strictes Modélisées
                        </h3>
                        <span className="text-[11px] font-bold text-slate-400">
                          L3 : 1 éval. | M2 : 2 éval. (param. 1..4)
                        </span>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2 text-xs font-semibold text-slate-700">
                        {[
                          'Unicité salle & créneau / PFE',
                          'Zéro chevauchement de salle',
                          'Zéro enseignant dédoublé',
                          'Encadrant présent (non notant)',
                          'Composition jury L3 / M2',
                          'Disponibilités respectées',
                          'Plafonds de charge respectés',
                          'Zéro conflit d’intérêts',
                        ].map((item) => (
                          <div key={item} className="flex items-center gap-2 py-1">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl bg-amber-50/70 px-3.5 py-2 text-xs font-bold text-amber-900 border border-amber-200">
                      Objectif d&apos;optimisation : équilibrage des charges + adéquation scientifique.
                    </div>
                  </div>

                  {/* Right: Minimal 3-Step Visual Pipeline */}
                  <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5 shadow-sm">
                    <div className="mb-2 border-b border-slate-200 pb-2 text-xs font-black tracking-wider text-slate-800 uppercase">
                      Le Moteur en Action
                    </div>

                    <div className="flex flex-1 flex-col justify-center gap-2 text-center">
                      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
                        <div className="text-[11px] font-bold text-slate-400 uppercase">Entrées</div>
                        <div className="text-xs font-extrabold text-slate-800">
                          Profs • Projets • Salles • Disponibilités
                        </div>
                      </div>

                      <div className="text-slate-400 text-xs font-black">▼</div>

                      <div className="rounded-xl border-2 border-blue-400 bg-blue-50/90 px-3 py-2.5 shadow-xs">
                        <div className="text-xs font-black text-blue-950">Solveur OR-Tools CP-SAT</div>
                        <div className="text-[11px] font-semibold text-blue-700">
                          Résolution &amp; équilibrage sous contraintes
                        </div>
                      </div>

                      <div className="text-emerald-500 text-xs font-black">▼</div>

                      <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 shadow-xs">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-black text-emerald-900">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>Validateur Indépendant Post-Solve</span>
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700">
                          Double contrôle de fiabilité garanti
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. BOTTOM: Single Crisp Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 shadow-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">
                      FEASIBLE
                    </span>
                    <span className="text-slate-500 font-medium">
                      Scénario de démonstration testé (15 soutenances)
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span>Adéquation scientifique moyenne des jurys : <strong className="text-blue-700">60%</strong></span>
                    <span>•</span>
                    <span>Écart de charge : <strong className="text-amber-700">2</strong></span>
                  </div>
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

            {/* ==================== SLIDE 9: ARCHITECTURE & QUALITÉ ==================== */}
            {current === 8 && (
              <div className="flex flex-1 flex-col justify-between gap-5">
                <Header tag={meta.tag} title="Architecture Légère, Qualité Testée & Limites Assumées" />

                <div className="grid gap-5 lg:grid-cols-3">
                  {[
                    {
                      icon: Layers,
                      title: 'Frontend Réactif',
                      stack: 'React 18 • TypeScript • Tailwind',
                      desc: 'Interfaces claires Étudiant / Enseignant / Admin avec contrôle d’accès RBAC strict.',
                      border: 'border-t-blue-600',
                      txt: 'text-blue-700',
                    },
                    {
                      icon: Cpu,
                      title: 'Backend + IA + OR',
                      stack: 'FastAPI • Scikit-Learn • OR-Tools',
                      desc: 'Moteur hybride local, solveur CP-SAT et validateur indépendant découplés.',
                      border: 'border-t-sky-500',
                      txt: 'text-sky-700',
                    },
                    {
                      icon: Database,
                      title: 'Données & Sécurité',
                      stack: 'SQLite / SQL • JWT • SHA-256',
                      desc: 'Journal d’audit cryptographique chaîné avec triggers d’immuabilité SQL.',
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
                        <div className="mt-2.5 text-lg font-black text-slate-900">{a.title}</div>
                        <div className={`mt-1 text-sm font-bold ${a.txt}`}>{a.stack}</div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">{a.desc}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Hardware Benchmark & Quality Verification Strip */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['CPU & GPU', 'Intel Core i5-1145G7 • No GPU required'],
                    ['RAM & Empreinte', '7.73 GB PC (Moteur : ~176 Mo)'],
                    ['Taille Modèle IA', '137,9 Ko (TF-IDF) + 78,5 Ko (Lexique)'],
                    ['Temps Mesurés', 'Matching ~193 ms • OR-Tools 15,59 s'],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center shadow-xs"
                    >
                      <div className="text-[11px] font-extrabold uppercase text-emerald-700">{k}</div>
                      <div className="mt-1 text-xs font-black text-slate-900">{v}</div>
                    </div>
                  ))}
                </div>

                {/* Honest Limits Chips */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Transparence Scientifique &amp; Limites Assumées
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      ['Données actuelles', 'Synthétiques → Pilote réel en département'],
                      ['Évaluation IA', '14 requêtes internes → Panel terrain prévu'],
                      ['IA Évolutive', 'MiniLM optionnel si serveur dédié'],
                      ['ML Retard', 'Prédiction supervisée après historique réel'],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-xs"
                      >
                        <div className="text-[11px] font-extrabold uppercase text-slate-400">{k}</div>
                        <div className="mt-1 text-xs font-bold text-slate-800">{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SLIDE 10: VISION & INTERDISCIPLINARITÉ ==================== */}
            {current === 9 && (
              <div className="flex flex-1 flex-col justify-between gap-4">
                <Header
                  tag="09 • VISION &amp; INTERDISCIPLINARITÉ"
                  title="L'Ambition : Une plateforme inter-facultés pour des PFE collaboratifs"
                />

                {/* Top Vision Statement */}
                <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-sky-50 p-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-5 w-5 text-blue-600 shrink-0" />
                      <div>
                        <div className="text-sm font-black text-slate-900">
                          Extension à toutes les facultés &amp; Briser les silos entre départements
                        </div>
                        <div className="text-xs font-medium text-slate-600">
                          Règles L3/M2 et référentiels configurables pour accueillir Sciences, Technologie, Biologie, Langues — et unir leurs étudiants dans des équipes PFE mixtes.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3 Concrete Interdisciplinary PFE Synergy Examples */}
                <div className="grid flex-1 gap-4 lg:grid-cols-3">
                  {/* Example 1: Math + CS */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="bg-blue-600 px-4 py-3 text-white">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                        Synergie #1 • Sécurité &amp; Théorie
                      </div>
                      <h3 className="text-base font-black">Mathématiques × Informatique</h3>
                    </div>
                    <div className="flex-1 space-y-2.5 p-4 text-xs leading-relaxed text-slate-700">
                      <div className="rounded-lg bg-blue-50 px-3 py-1.5 font-extrabold text-blue-900">
                        Projet : Nouvel algorithme de chiffrement
                      </div>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant Mathématiques :</strong> conçoit les fondements algébriques et les preuves de robustesse.
                      </p>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant Informatique :</strong> implémente, optimise et teste la sécurité du protocole.
                      </p>
                    </div>
                  </div>

                  {/* Example 2: Biology + AI */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="bg-emerald-600 px-4 py-3 text-white">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                        Synergie #2 • Santé &amp; Diagnostic
                      </div>
                      <h3 className="text-base font-black">Biologie × Intelligence Artificielle</h3>
                    </div>
                    <div className="flex-1 space-y-2.5 p-4 text-xs leading-relaxed text-slate-700">
                      <div className="rounded-lg bg-emerald-50 px-3 py-1.5 font-extrabold text-emerald-900">
                        Projet : Détection de maladies rares cellulaires
                      </div>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant Biologie :</strong> apporte l&apos;expertise microscopique et l&apos;annotation médicale des cellules.
                      </p>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant IA :</strong> entraîne le modèle de vision par ordinateur pour assister le diagnostic précoce.
                      </p>
                    </div>
                  </div>

                  {/* Example 3: Languages + AI */}
                  <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="bg-violet-600 px-4 py-3 text-white">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-violet-100">
                        Synergie #3 • EdTech &amp; Pédagogie
                      </div>
                      <h3 className="text-base font-black">Langues × Intelligence Artificielle</h3>
                    </div>
                    <div className="flex-1 space-y-2.5 p-4 text-xs leading-relaxed text-slate-700">
                      <div className="rounded-lg bg-violet-50 px-3 py-1.5 font-extrabold text-violet-900">
                        Projet : Plateforme IA d&apos;apprentissage des langues
                      </div>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant Langues :</strong> définit les méthodes didactiques, la progression et la linguistique.
                      </p>
                      <p className="font-medium">
                        <strong className="text-slate-900">Étudiant IA :</strong> développe le tuteur adaptatif et l&apos;évaluation automatique personnalisée.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom Ambition Strip */}
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-center text-xs font-black tracking-widest text-blue-900">
                  ÉQUIPES INTER-FACULTÉS • CO-ENCADREMENT MIXTE • INNOVATION UNIVERSITAIRE
                </div>
              </div>
            )}

            {/* ==================== SLIDE 11: CONCLUSION ==================== */}
            {current === 10 && (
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
