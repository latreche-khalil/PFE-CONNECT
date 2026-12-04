import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Database,
  Globe,
  GraduationCap,
  Lightbulb,
  LogIn,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n/fr';
import { buildTopicAuthQuery, mergePublicContext } from '../utils/publicContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  ScoreBar,
  Spinner,
  UniversityLogo,
} from '../components/ui';
import {
  PublicDiscoveryResponse,
  PublicMatchingOptions,
  PublicTopicMatchResponse,
  PublicTopicRecommendation,
} from '../types';

const FALLBACK_OPTIONS: PublicMatchingOptions = {
  academic_domains: [
    'Intelligence Artificielle',
    'Cybersécurité',
    'Science des Données',
    'Génie Logiciel',
    'Développement Web',
    'Développement Mobile',
    'Cloud Computing',
    'Réseaux et Télécommunications',
    "Systèmes d'Information",
    'Systèmes Embarqués et IoT',
    'Vision par Ordinateur',
    'Traitement Automatique du Langage',
    'Blockchain',
    'Optimisation et Recherche Opérationnelle',
    'Bioinformatique',
  ],
  academic_levels: ['Licence 3', 'Master 2'],
  skills: [
    'Python',
    'React',
    'FastAPI',
    'PostgreSQL',
    'Docker',
    'TypeScript',
    'Machine Learning',
    'PyTorch',
    'Scikit-learn',
    'Deep Learning',
    'NLP',
    'Computer Vision',
    'Network Security',
    'Flutter',
    'REST API',
    'CI/CD',
  ],
  research_interests: [
    'Trustworthy AI',
    'Medical AI',
    'Edge AI',
    'Vision par Ordinateur',
    'EdTech',
    'NLP Arabe et Français',
    'Explainable AI',
    'Big Data',
    'Microservices',
    'Clean Architecture',
  ],
};

interface QuickProfilePreset {
  id: string;
  label: string;
  level: string;
  domain: string;
  skills: string[];
  research_interests: string[];
  description: string;
  accent: string;
  icon: 'ai' | 'sec' | 'web' | 'data' | 'iot';
}

export const QUICK_PROFILES: QuickProfilePreset[] = [
  {
    id: 'ia',
    label: 'IA & Deep Learning',
    level: 'Master 2',
    domain: 'Intelligence Artificielle',
    skills: ['Python', 'Deep Learning', 'Machine Learning', 'Computer Vision', 'RAG & LLM', 'Medical AI'],
    research_interests: ['Deep Learning', 'Computer Vision', 'Medical AI', 'RAG & LLM'],
    description:
      "Conception d'un système intelligent basé sur le Deep Learning, la vision par ordinateur et les LLM/RAG pour la classification d'images médicales et l'aide à la décision.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'ai',
  },
  {
    id: 'cyber',
    label: 'Cybersécurité & Réseaux',
    level: 'Master 2',
    domain: 'Cybersécurité',
    skills: ['Intrusion Detection', 'Cryptography', 'SIEM', 'Réseaux', 'Python', 'Cloud & Fog Computing'],
    research_interests: ['Cryptography', 'SOC', "Détection d'anomalies par IA", 'Réseaux'],
    description:
      "Conception et déploiement d'une architecture de cybersécurité avec SIEM, détection d'intrusions par IA, cryptographie et protection des réseaux cloud.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'sec',
  },
  {
    id: 'web',
    label: 'Développement Web & GL',
    level: 'Licence 3',
    domain: 'Développement Web',
    skills: ['E-Commerce & Web Platforms', 'PHP', 'MySQL', 'Information Systems', 'REST API', 'Bootstrap'],
    research_interests: ['E-Commerce & Web Platforms', 'E-Learning & Learning Analytics', 'Microservices'],
    description:
      "Conception et réalisation d'une application web complète de gestion et de plateforme e-learning / e-commerce avec base de données MySQL et API REST.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'web',
  },
  {
    id: 'data',
    label: 'Science des Données',
    level: 'Master 2',
    domain: 'Science des Données',
    skills: ['Python', 'Machine Learning', 'Data Mining', 'Data Analysis', 'Analyse de données', 'Deep Learning'],
    research_interests: ['Data Mining', 'Machine Learning', "Détection d'anomalies par IA", 'Intelligence Artificielle'],
    description:
      "Système intelligent d'analyse de données, Data Mining et apprentissage automatique pour la prédiction et la détection d'anomalies sur grands volumes de données.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'data',
  },
  {
    id: 'iot',
    label: 'IoT & Systèmes Embarqués',
    level: 'Master 2',
    domain: 'Systèmes Embarqués et IoT',
    skills: ['IoT & Embedded Systems', 'IoT', 'Machine Learning', 'Réseaux', 'Python', 'Cloud & Fog Computing'],
    research_interests: ['IoT', 'Vision embarquée', 'Réseaux', "Détection d'anomalies par IA"],
    description:
      "Système embarqué et réseau de capteurs IoT intelligent combinant détection d'attaques par Machine Learning, Edge/Fog Computing et supervision temps réel.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'iot',
  },
];

const renderPresetIcon = (icon: QuickProfilePreset['icon']) => {
  switch (icon) {
    case 'ai':
      return <Sparkles className="h-4 w-4 text-[#0D6EFD]" />;
    case 'sec':
      return <Shield className="h-4 w-4 text-emerald-600" />;
    case 'web':
      return <Globe className="h-4 w-4 text-[#2BA6E0]" />;
    case 'data':
      return <Database className="h-4 w-4 text-indigo-600" />;
    case 'iot':
      return <Cpu className="h-4 w-4 text-[#374A67]" />;
  }
};

const DISCOVERY_EXAMPLES = [
  {
    label: 'FR · Systèmes intelligents & IoT',
    text: "Je m'intéresse aux systèmes intelligents, à l'IoT et au Cloud Computing, et je cherche des pistes de PFE adaptées.",
  },
  {
    label: 'AR · الأمن السيبراني والشبكات',
    text: 'أهتم بالأمن السيبراني وحماية الشبكات وكشف الاختراقات لكنني لا أعرف أي مشروع تخرج أختار.',
  },
  {
    label: 'EN · AI, Medicine & Neuroscience',
    text: "I'm interested in Artificial Intelligence, medicine, and neuroscience, but I don't know exactly what project I should work on.",
  },
];

const INITIAL_VISIBLE_SKILLS = 10;

const extractTargetPills = (profileText?: string): string[] => {
  const cleaned = (profileText || '')
    .replace(/^Destiné à\s*:\s*/i, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/[,/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
};

export const PublicMatchingPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [engineMode, setEngineMode] = useState<'structured' | 'discover'>(() =>
    user && searchParams.get('mode') === 'discover' ? 'discover' : 'structured'
  );

  const profileSectionRef = useRef<HTMLElement | null>(null);
  const domainSelectRef = useRef<HTMLSelectElement | null>(null);
  const resultsSectionRef = useRef<HTMLElement | null>(null);
  const autoPresetTriggeredRef = useRef(false);

  const [options, setOptions] = useState<PublicMatchingOptions>(FALLBACK_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Authenticated Personalized Form State
  const initialDomainParam = searchParams.get('domain') || '';
  const initialQueryParam = searchParams.get('q') || '';
  const [academicDomain, setAcademicDomain] = useState(
    initialDomainParam || FALLBACK_OPTIONS.academic_domains[0]
  );
  const [academicLevel, setAcademicLevel] = useState<string>('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [showAllSkills, setShowAllSkills] = useState(false);

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedResearch, setSelectedResearch] = useState<string[]>([]);
  const [customResearchInput, setCustomResearchInput] = useState('');
  const [description, setDescription] = useState('');

  // Authenticated Discovery Engine State
  const [interestText, setInterestText] = useState(initialQueryParam);
  const [discLevel, setDiscLevel] = useState('');
  const [discSkillsText, setDiscSkillsText] = useState('');
  const [showDiscOptional, setShowDiscOptional] = useState(false);
  const [discoverResult, setDiscoverResult] = useState<PublicDiscoveryResponse | null>(null);

  // Results State
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<PublicTopicMatchResponse | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({ 0: true });

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  useEffect(() => {
    let active = true;
    const fetchOptions = async () => {
      try {
        const res = await api.get<PublicMatchingOptions>('/public/matching/options');
        if (!active) return;
        if (res.data.academic_domains?.length) {
          setOptions(res.data);
          setAcademicDomain((prev) =>
            res.data.academic_domains.includes(prev) ? prev : res.data.academic_domains[0]
          );
        }
      } catch {
        // Keep DB-aligned fallback options silently
      } finally {
        if (active) setOptionsLoading(false);
      }
    };
    void fetchOptions();
    return () => {
      active = false;
    };
  }, []);

  const runStructuredMatching = useCallback(
    async (payload: {
      domain: string;
      level: string;
      skills: string[];
      research: string[];
      desc: string;
    }) => {
      setErrorMsg(null);
      if (!payload.domain || payload.domain.trim().length < 2) {
        setErrorMsg('Veuillez sélectionner un domaine académique valide.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.post<PublicTopicMatchResponse>('/public/matching/topics', {
          skills: payload.skills,
          academic_domain: payload.domain,
          academic_level: payload.level || undefined,
          research_interests: payload.research,
          description: payload.desc.trim() || undefined,
          limit: 12,
        });
        setMatchResult(res.data);
        setExpandedCards({ 0: true });
        mergePublicContext({
          academicDomain: payload.domain,
          academicLevel: payload.level || undefined,
          skills: payload.skills,
          researchInterests: payload.research,
        });
        window.setTimeout(() => {
          resultsSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }, 100);
      } catch (err) {
        setErrorMsg(
          extractErrorMessage(
            err,
            'Impossible de calculer les recommandations pour le moment. Veuillez réessayer.'
          )
        );
      } finally {
        setSubmitting(false);
      }
    },
    []
  );

  const handleQuickProfile = useCallback(
    async (preset: QuickProfilePreset) => {
      const targetDomain = options.academic_domains.includes(preset.domain)
        ? preset.domain
        : preset.domain;
      setActivePresetId(preset.id);
      setAcademicDomain(targetDomain);
      setAcademicLevel(preset.level);
      setSelectedSkills(preset.skills);
      setSelectedResearch(preset.research_interests);
      setDescription(preset.description);
      await runStructuredMatching({
        domain: targetDomain,
        level: preset.level,
        skills: preset.skills,
        research: preset.research_interests,
        desc: preset.description,
      });
    },
    [options.academic_domains, runStructuredMatching]
  );

  // Auto-run preset when arriving from LandingPage with ?preset=<id>
  useEffect(() => {
    if (autoPresetTriggeredRef.current) return;
    const presetParam = searchParams.get('preset');
    if (!presetParam) return;
    const found = QUICK_PROFILES.find((p) => p.id === presetParam);
    if (found) {
      autoPresetTriggeredRef.current = true;
      void handleQuickProfile(found);
    }
  }, [handleQuickProfile, searchParams]);

  const toggleItem = (
    item: string,
    currentList: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    maxItems: number
  ) => {
    const exists = currentList.some((x) => x.toLowerCase() === item.toLowerCase());
    if (exists) {
      setter(currentList.filter((x) => x.toLowerCase() !== item.toLowerCase()));
    } else if (currentList.length < maxItems) {
      setter([...currentList, item]);
    }
  };

  const addCustomTag = (
    raw: string,
    clearInput: () => void,
    currentList: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    maxItems: number
  ) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (
      !currentList.some((x) => x.toLowerCase() === cleaned.toLowerCase()) &&
      currentList.length < maxItems
    ) {
      setter([...currentList, cleaned.slice(0, 80)]);
    }
    clearInput();
  };

  const handleSwitchMode = (nextMode: 'structured' | 'discover') => {
    setEngineMode(nextMode);
    setErrorMsg(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'discover') nextParams.set('mode', 'discover');
    else nextParams.delete('mode');
    setSearchParams(nextParams, { replace: true });
  };

  const handleReset = () => {
    setActivePresetId(null);
    setAcademicDomain(options.academic_domains[0] || FALLBACK_OPTIONS.academic_domains[0]);
    setAcademicLevel('');
    setSelectedSkills([]);
    setSelectedResearch([]);
    setCustomSkillInput('');
    setCustomResearchInput('');
    setDescription('');
    setMatchResult(null);
    setInterestText('');
    setDiscLevel('');
    setDiscSkillsText('');
    setDiscoverResult(null);
    setErrorMsg(null);
    setExpandedCards({ 0: true });
  };

  const handleGenerateRecommendations = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivePresetId(null);
    await runStructuredMatching({
      domain: academicDomain,
      level: academicLevel,
      skills: selectedSkills,
      research: selectedResearch,
      desc: description,
    });
  };

  const handleRunDiscovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (interestText.trim().length < 8) {
      setErrorMsg("Décrivez librement vos centres d'intérêt en au moins 8 caractères (FR, EN ou AR).");
      return;
    }
    const parsedSkills = discSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 25);

    setSubmitting(true);
    try {
      const res = await api.post<PublicDiscoveryResponse>('/public/matching/discover', {
        interest_text: interestText.trim(),
        academic_level: discLevel || undefined,
        current_skills: parsedSkills,
        limit: 8,
      });
      setDiscoverResult(res.data);
      mergePublicContext({
        academicLevel: discLevel || undefined,
        skills: parsedSkills,
        researchInterests: res.data.detected_concepts.slice(0, 5),
        academicDomain: res.data.related_domains[0]?.domain,
      });
      window.setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      setErrorMsg(
        extractErrorMessage(
          err,
          "Impossible d'analyser vos centres d'intérêt pour le moment. Veuillez réessayer."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const toggleCardDetails = (index: number) => {
    setExpandedCards((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const hasResults = Boolean(matchResult && matchResult.items.length > 0);
  const activePreset = QUICK_PROFILES.find((p) => p.id === activePresetId) || null;
  const visibleSkills = showAllSkills ? options.skills : options.skills.slice(0, INITIAL_VISIBLE_SKILLS);
  const extraSkillsCount = Math.max(0, options.skills.length - INITIAL_VISIBLE_SKILLS);
  const refinementCount = selectedResearch.length + (description.trim() ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Top Academic Portal Navbar */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <UniversityLogo size="md" variant="circle" />
            <div>
              <div className="text-sm font-bold tracking-wide text-white">{t.appName}</div>
              <div className="hidden text-[11px] text-slate-300 sm:block">{t.departmentDefault}</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 text-[13px] md:flex" aria-label="Navigation publique">
            <Link to="/" className="text-slate-100 hover:text-[#F5C518]">
              Accueil
            </Link>
            <Link to="/catalog" className="text-slate-100 hover:text-[#F5C518]">
              Sujets PFE
            </Link>
            <Link to="/matching" className="font-semibold text-[#F5C518]">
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
      </header>

      {/* Compact Focused Header Strip */}
      <section className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="univ-pill">
                {user ? 'Matching IA Personnalisé' : 'Démonstration Instantanée · Sans Compte'}
              </span>
              <span className="text-[11px] font-semibold text-[#2BA6E0]">IA Multilingue · FR / EN / AR</span>
            </div>
            <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[#374A67] sm:text-2xl">
              {user
                ? 'Trouvez le sujet PFE adapté à votre profil'
                : 'Testez le Matching IA en 1 clic'}
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {user
                ? 'Personnalisez votre domaine, vos compétences ou décrivez librement vos envies pour obtenir votre classement.'
                : 'Cliquez sur un profil type ci-dessous pour découvrir instantanément comment l’IA classe les sujets du département.'}
            </p>
          </div>
          <Link
            to="/catalog"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[4px] border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#2C4B7C] hover:border-[#0D6EFD] hover:bg-[#EFF6FF] hover:text-[#0D6EFD] sm:self-center"
          >
            <Compass className="h-3.5 w-3.5" />
            Voir tout le catalogue
          </Link>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 lg:px-6">
        <section ref={profileSectionRef} aria-labelledby="profile-form-heading" className="space-y-4">
          <h2 id="profile-form-heading" className="sr-only">
            Matching IA de sujets PFE
          </h2>

          {/* GUEST EXPERIENCE: Compact 1-Row Preset Bar + Active Compared Profile + Slim Login Gate */}
          {!user ? (
            <div className="space-y-4">
              {errorMsg && (
                <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
              )}

              <Card
                title="Tester en 1 clic selon un profil étudiant type"
                subtitle="Choisissez un profil ci-dessous pour comparer ses compétences avec les sujets du département."
                actions={
                  matchResult ? (
                    <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Effacer
                    </Button>
                  ) : undefined
                }
              >
                <div className="space-y-3.5">
                  {/* Single Compact Row of 5 1-Click Presets */}
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_PROFILES.map((preset) => {
                      const isActive = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleQuickProfile(preset)}
                          className={`inline-flex items-center gap-2 rounded-[5px] border px-3.5 py-2 text-xs font-semibold transition-all disabled:opacity-60 ${
                            isActive
                              ? 'border-[#0D6EFD] bg-[#0D6EFD] text-white shadow-sm'
                              : 'border-[#CBD5E1] bg-white text-[#2C4B7C] hover:border-[#0D6EFD] hover:bg-[#EFF6FF]'
                          }`}
                        >
                          <span className={isActive ? '[&>svg]:text-white' : ''}>
                            {renderPresetIcon(preset.icon)}
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Compared Multi-Criteria AI Profile Summary — Clean Divided Academic Table */}
                  {activePreset ? (
                    <div className="overflow-x-auto rounded-[6px] border border-slate-300 bg-white shadow-xs">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="univ-table-head text-white">
                            <th colSpan={2} className="px-4 py-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-wide text-white">
                                  Profil étudiant analysé par l&apos;IA
                                </span>
                                <Badge variant="teal">
                                  <Sparkles className="mr-1 h-3 w-3" />
                                  {matchResult?.semantic_backend?.startsWith('fastembed')
                                    ? 'IA FastEmbed · 4 critères'
                                    : 'Analyse IA · 4 critères'}
                                </Badge>
                              </div>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300">
                          <tr>
                            <th className="w-44 border-r border-slate-300 bg-[#F8FAFC] px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap align-middle">
                              Domaine &amp; Niveau
                            </th>
                            <td className="px-4 py-2.5 bg-white">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="navy">{activePreset.domain}</Badge>
                                <Badge variant="neutral">{activePreset.level}</Badge>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <th className="w-44 border-r border-slate-300 bg-[#F8FAFC] px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap align-top">
                              Intention / Projet visé
                            </th>
                            <td className="px-4 py-2.5 bg-white text-[13px] leading-relaxed text-slate-900">
                              « {activePreset.description} »
                            </td>
                          </tr>
                          <tr>
                            <th className="w-44 border-r border-slate-300 bg-[#F8FAFC] px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap align-middle">
                              Axes de recherche
                            </th>
                            <td className="px-4 py-2.5 bg-white">
                              <div className="flex flex-wrap gap-1.5">
                                {activePreset.research_interests.map((ri) => (
                                  <Badge key={ri} variant="green">
                                    {ri}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <th className="w-44 border-r border-slate-300 bg-[#F8FAFC] px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap align-middle">
                              Compétences
                            </th>
                            <td className="px-4 py-2.5 bg-white">
                              <div className="flex flex-wrap gap-1.5">
                                {activePreset.skills.map((sk) => (
                                  <Badge key={sk} variant="teal">
                                    {sk}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="rounded-[5px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-900">
                      <Zap className="mr-1.5 inline h-3.5 w-3.5 text-[#0D6EFD]" />
                      Cliquez sur l&apos;un des profils ci-dessus pour lancer une analyse sémantique multi-critères (intention de projet, axes de recherche, domaine, niveau et compétences).
                    </div>
                  )}
                </div>
              </Card>
            </div>
          ) : (
            /* AUTHENTICATED EXPERIENCE: Full Personalized Matching + Discovery Engine */
            <>
              <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Mode de recherche PFE">
                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'structured'}
                  onClick={() => handleSwitchMode('structured')}
                  className={`flex items-start gap-3 rounded-[5px] border p-3.5 text-left transition-all ${
                    engineMode === 'structured'
                      ? 'border-[#0D6EFD] bg-white ring-2 ring-[#0D6EFD]/15 shadow-sm'
                      : 'border-[#D8DEE6] bg-white/70 text-slate-600 hover:border-[#94A3B8] hover:bg-white'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                      engineMode === 'structured'
                        ? 'bg-[#0D6EFD] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">
                      Je connais mes compétences
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Matching guidé · Choisissez votre domaine et vos compétences
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'discover'}
                  onClick={() => handleSwitchMode('discover')}
                  className={`flex items-start gap-3 rounded-[5px] border p-3.5 text-left transition-all ${
                    engineMode === 'discover'
                      ? 'border-[#0D6EFD] bg-white ring-2 ring-[#0D6EFD]/15 shadow-sm'
                      : 'border-[#D8DEE6] bg-white/70 text-slate-600 hover:border-[#94A3B8] hover:bg-white'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                      engineMode === 'discover'
                        ? 'bg-[#0D6EFD] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Lightbulb className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">
                      Je ne sais pas quoi choisir
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Discovery Engine · Décrivez vos envies librement (FR / EN / العربية)
                    </div>
                  </div>
                </button>
              </div>

              {engineMode === 'discover' ? (
                <Card
                  title="Décrivez librement ce qui vous intéresse"
                  subtitle="Écrivez en français, anglais ou arabe — l'IA identifie vos domaines, sujets disponibles et compétences à acquérir."
                  actions={
                    <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Réinitialiser
                    </Button>
                  }
                >
                  <form onSubmit={handleRunDiscovery} className="space-y-4">
                    {errorMsg && (
                      <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
                    )}

                    <div>
                      <label htmlFor="discovery-interest-text" className="label-field">
                        Vos intérêts de recherche ou thèmes qui vous attirent *
                      </label>
                      <textarea
                        id="discovery-interest-text"
                        rows={3}
                        maxLength={2000}
                        required
                        value={interestText}
                        onChange={(e) => setInterestText(e.target.value)}
                        placeholder="Ex : J'aime l'intelligence artificielle appliquée à la santé, ou la cybersécurité des réseaux..."
                        className="input-field"
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#374A67]">
                          <Zap className="h-3 w-3 text-[#2BA6E0]" /> Essayer un exemple :
                        </span>
                        {DISCOVERY_EXAMPLES.map((ex) => (
                          <button
                            key={ex.label}
                            type="button"
                            onClick={() => setInterestText(ex.text)}
                            className="rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#2C4B7C] hover:border-[#0D6EFD] hover:bg-[#EFF6FF] hover:text-[#0D6EFD]"
                          >
                            {ex.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => setShowDiscOptional((v) => !v)}
                        className="flex w-full items-center justify-between text-xs font-semibold text-[#374A67]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#2BA6E0]" />
                          Préciser mon niveau et mes compétences actuelles (optionnel)
                        </span>
                        {showDiscOptional ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </button>
                      {showDiscOptional && (
                        <div className="mt-3 grid gap-3 border-t border-[#E2E8F0] pt-3 md:grid-cols-2">
                          <div>
                            <label htmlFor="disc-level" className="label-field">
                              Niveau d&apos;études
                            </label>
                            <select
                              id="disc-level"
                              value={discLevel}
                              onChange={(e) => setDiscLevel(e.target.value)}
                              className="input-field"
                            >
                              <option value="">Tous les niveaux (Licence 3 &amp; Master 2)</option>
                              {options.academic_levels.map((lvl) => (
                                <option key={lvl} value={lvl}>
                                  {lvl}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor="disc-skills" className="label-field">
                              Compétences déjà maîtrisées (virgules)
                            </label>
                            <input
                              id="disc-skills"
                              value={discSkillsText}
                              onChange={(e) => setDiscSkillsText(e.target.value)}
                              placeholder="Ex: Python, Scikit-learn, Docker"
                              className="input-field"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-slate-500">
                        Distinction claire entre sujets réels du département et pistes exploratoires.
                      </span>
                      <Button type="submit" disabled={submitting} className="w-full sm:w-auto px-6">
                        <Lightbulb className="h-4 w-4" />
                        {submitting ? 'Découverte en cours...' : 'Découvrir mes pistes & sujets'}
                      </Button>
                    </div>
                  </form>
                </Card>
              ) : (
                <Card
                  title="Votre profil personnalisé"
                  subtitle="Sélectionnez votre domaine et vos compétences clés pour classer automatiquement les sujets compatibles."
                  actions={
                    <div className="flex items-center gap-2">
                      {optionsLoading && <span className="text-[11px] text-slate-400">Chargement...</span>}
                      <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Réinitialiser
                      </Button>
                    </div>
                  }
                >
                  <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF]/70 px-3 py-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2C4B7C]">
                      <Zap className="h-3.5 w-3.5 text-[#0D6EFD]" />
                      Tester en 1 clic :
                    </span>
                    {QUICK_PROFILES.slice(0, 3).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleQuickProfile(preset)}
                        className="rounded-full border border-[#93C5FD] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#0D6EFD] hover:text-white disabled:opacity-50"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleGenerateRecommendations} className="space-y-4">
                    {errorMsg && (
                      <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
                    )}

                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label htmlFor="academic-domain" className="label-field">
                          1. Domaine académique *
                        </label>
                        <select
                          id="academic-domain"
                          ref={domainSelectRef}
                          value={academicDomain}
                          onChange={(e) => setAcademicDomain(e.target.value)}
                          className="input-field"
                          required
                        >
                          {options.academic_domains.map((dom) => (
                            <option key={dom} value={dom}>
                              {dom}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="academic-level" className="label-field">
                          Niveau d&apos;études (optionnel)
                        </label>
                        <select
                          id="academic-level"
                          value={academicLevel}
                          onChange={(e) => setAcademicLevel(e.target.value)}
                          className="input-field"
                        >
                          <option value="">Tous niveaux (Licence 3 &amp; Master 2)</option>
                          {options.academic_levels.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lvl}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="custom-skill-input" className="label-field mb-0">
                          2. Vos compétences principales ({selectedSkills.length} sélectionnée{selectedSkills.length > 1 ? 's' : ''})
                        </label>
                        {extraSkillsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAllSkills((v) => !v)}
                            className="text-[11px] font-semibold text-[#0D6EFD] hover:underline"
                          >
                            {showAllSkills ? 'Afficher moins' : `Voir +${extraSkillsCount} compétences`}
                          </button>
                        )}
                      </div>

                      {selectedSkills.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] p-2">
                          {selectedSkills.map((sk) => (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => toggleItem(sk, selectedSkills, setSelectedSkills, 25)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#0D6EFD] px-2.5 py-0.5 text-xs font-medium text-white hover:bg-[#0B5ED7]"
                              aria-label={`Retirer la compétence ${sk}`}
                            >
                              {sk}
                              <X className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {visibleSkills.map((sk) => {
                          const active = selectedSkills.some((x) => x.toLowerCase() === sk.toLowerCase());
                          return (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => toggleItem(sk, selectedSkills, setSelectedSkills, 25)}
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#0D6EFD] bg-[#0D6EFD] text-white'
                                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0D6EFD] hover:bg-[#EFF6FF]'
                              }`}
                              aria-pressed={active}
                            >
                              {active ? '✓ ' : '+ '}
                              {sk}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2">
                        <input
                          id="custom-skill-input"
                          type="text"
                          value={customSkillInput}
                          onChange={(e) => setCustomSkillInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomTag(
                                customSkillInput,
                                () => setCustomSkillInput(''),
                                selectedSkills,
                                setSelectedSkills,
                                25
                              );
                            }
                          }}
                          placeholder="Autre compétence (ex: Flutter, Solidity, Grad-CAM)..."
                          className="input-field text-xs"
                          maxLength={80}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            addCustomTag(
                              customSkillInput,
                              () => setCustomSkillInput(''),
                              selectedSkills,
                              setSelectedSkills,
                              25
                            )
                          }
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Ajouter
                        </Button>
                      </div>
                    </div>

                    <div className="rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedFilters((v) => !v)}
                        className="flex w-full items-center justify-between text-xs font-semibold text-[#374A67]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#2BA6E0]" />
                          Affiner ma recherche : axes de recherche &amp; description libre (optionnel)
                          {refinementCount > 0 && (
                            <Badge variant="teal">{refinementCount} actif{refinementCount > 1 ? 's' : ''}</Badge>
                          )}
                        </span>
                        {showAdvancedFilters ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </button>

                      {showAdvancedFilters && (
                        <div className="mt-3 space-y-4 border-t border-[#E2E8F0] pt-3">
                          <div>
                            <label htmlFor="custom-research-input" className="label-field">
                              Axes de recherche &amp; thématiques ({selectedResearch.length}/15)
                            </label>
                            {selectedResearch.length > 0 && (
                              <div className="mb-2 flex flex-wrap gap-1.5 rounded-[5px] border border-emerald-200 bg-emerald-50 p-2">
                                {selectedResearch.map((ri) => (
                                  <button
                                    key={ri}
                                    type="button"
                                    onClick={() => toggleItem(ri, selectedResearch, setSelectedResearch, 15)}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#1E6E43] px-2.5 py-0.5 text-xs font-medium text-white hover:bg-[#165533]"
                                    aria-label={`Retirer l'axe ${ri}`}
                                  >
                                    {ri}
                                    <X className="h-3 w-3" />
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="mb-2 flex flex-wrap gap-1.5">
                              {options.research_interests.map((ri) => {
                                const active = selectedResearch.some((x) => x.toLowerCase() === ri.toLowerCase());
                                return (
                                  <button
                                    key={ri}
                                    type="button"
                                    onClick={() => toggleItem(ri, selectedResearch, setSelectedResearch, 15)}
                                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                                      active
                                        ? 'border-[#1E6E43] bg-[#1E6E43] text-white'
                                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1E6E43] hover:bg-emerald-50'
                                    }`}
                                    aria-pressed={active}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {ri}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex gap-2">
                              <input
                                id="custom-research-input"
                                type="text"
                                value={customResearchInput}
                                onChange={(e) => setCustomResearchInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addCustomTag(
                                      customResearchInput,
                                      () => setCustomResearchInput(''),
                                      selectedResearch,
                                      setSelectedResearch,
                                      15
                                    );
                                  }
                                }}
                                placeholder="Ajouter un axe (ex: Diagnostic médical, Cryptographie)..."
                                className="input-field bg-white text-xs"
                                maxLength={80}
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  addCustomTag(
                                    customResearchInput,
                                    () => setCustomResearchInput(''),
                                    selectedResearch,
                                    setSelectedResearch,
                                    15
                                  )
                                }
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Ajouter
                              </Button>
                            </div>
                          </div>

                          <div>
                            <div className="mb-1 flex items-center justify-between">
                              <label htmlFor="project-description" className="label-field mb-0">
                                Idée ou description libre
                              </label>
                              <span className="text-[11px] text-slate-400">{description.length}/2000</span>
                            </div>
                            <textarea
                              id="project-description"
                              rows={2}
                              maxLength={2000}
                              value={description}
                              onChange={(e) => setDescription(e.target.value)}
                              placeholder="Décrivez brièvement le type de projet PFE qui vous intéresse..."
                              className="input-field bg-white text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-slate-500">
                        Résultats classés instantanément par compatibilité compétences + sémantique IA.
                      </span>
                      <Button type="submit" disabled={submitting} className="w-full sm:w-auto px-6 py-2.5">
                        <Sparkles className="h-4 w-4" />
                        {submitting ? 'Analyse en cours...' : 'Générer mes recommandations'}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}
            </>
          )}
        </section>

        {/* Results Section */}
        <section ref={resultsSectionRef} aria-live="polite" className="space-y-5">
          {submitting && (
            <Card>
              <Spinner label="Analyse sémantique multilingue et recherche dans le catalogue académique..." />
            </Card>
          )}

          {/* DISCOVERY MODE RESULTS (Authenticated) */}
          {!submitting && user && engineMode === 'discover' && discoverResult && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Lightbulb className="h-5 w-5 shrink-0 text-[#0D6EFD]" />
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">
                      {discoverResult.available_topics.length} sujet(s) réel(s) disponible(s) &amp;{' '}
                      {discoverResult.exploratory_directions.length} piste(s) exploratoire(s)
                    </div>
                    <div className="text-xs text-slate-600">
                      {discoverResult.total_evaluated} sujets analysés · distinction claire entre sujets déposés et idées à proposer.
                    </div>
                  </div>
                </div>
                <Badge variant="teal">{discoverResult.semantic_backend.split(':')[0]}</Badge>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <Card title="Concepts détectés & compétences à développer" className="lg:col-span-5">
                  <div className="flex flex-wrap gap-1.5">
                    {discoverResult.detected_concepts.map((concept) => (
                      <Badge key={concept} variant="navy">
                        {concept}
                      </Badge>
                    ))}
                  </div>
                  {discoverResult.skills_to_develop.length > 0 && (
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                      <div className="mb-1.5 text-[11px] font-bold text-[#2C4B7C]">
                        Compétences utiles à renforcer :
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {discoverResult.skills_to_develop.slice(0, 5).map((sk) => (
                          <span
                            key={sk.skill}
                            title={sk.reason}
                            className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                          >
                            + {sk.skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>

                <Card title="Domaines de recherche associés" className="lg:col-span-7">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {discoverResult.related_domains.map((dom) => (
                      <div key={dom.domain} className="rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs font-bold text-[#2C4B7C]">{dom.domain}</h3>
                          <Badge variant={dom.available_topics_count > 0 ? 'green' : 'neutral'}>
                            {dom.available_topics_count} sujet(s)
                          </Badge>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Pertinence : <strong>{dom.relevance_pct.toFixed(0)}%</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#374A67]">
                    Sujets réels disponibles dans le département ({discoverResult.available_topics.length})
                  </h3>
                  <Badge variant="green">Disponibles dans le département</Badge>
                </div>

                <div className="space-y-3">
                  {discoverResult.available_topics.map((item: PublicTopicRecommendation, idx: number) => {
                    const matchedLower = new Set((item.matched_skills || []).map((s) => s.toLowerCase()));
                    const allReq = Array.from(new Set([...item.required_skills, ...item.required_technologies]));
                    const verifiedSkills = allReq.filter((s) => matchedLower.has(s.toLowerCase()));
                    const missingSkills = allReq.filter((s) => !matchedLower.has(s.toLowerCase()));
                    return (
                      <div
                        key={`${item.code || item.title}-${idx}`}
                        className="rounded-md border border-slate-200 bg-white p-4 hover:border-[#2BA6E0] transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant={idx === 0 ? 'teal' : 'navy'}>#{idx + 1}</Badge>
                              {item.code && <Badge variant="navy">{item.code}</Badge>}
                              <h4 className="text-base font-bold text-[#2C4B7C]">{item.title}</h4>
                              <Badge variant="green">Disponible dans le département</Badge>
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-700">
                              {item.domain} · Encadrant : {item.supervisor_name || 'Enseignant du département'}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-2xl font-bold text-[#0D6EFD]">
                              {item.match_score.toFixed(0)}%
                            </div>
                            <div className="text-[11px] text-slate-500">Compatibilité globale</div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-slate-600">
                          {item.problem_statement || item.description}
                        </p>

                        <div className="mt-3 grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
                          <div>
                            <div className="text-xs font-semibold text-[#2C4B7C]">Pourquoi cette recommandation ?</div>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                              {(item.match_reasons?.length ? item.match_reasons : [`Alignement thématique avec ${item.domain}`]).map((r, ri) => (
                                <li key={ri}>{r}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-2">
                            {verifiedSkills.length > 0 && (
                              <div>
                                <span className="text-[11px] font-semibold text-emerald-800">Compétences vérifiées :</span>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {verifiedSkills.map((s) => <Badge key={s} variant="green">{s}</Badge>)}
                                </div>
                              </div>
                            )}
                            {missingSkills.length > 0 && (
                              <div>
                                <span className="text-[11px] font-semibold text-amber-800">Compétences requises / à développer :</span>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {missingSkills.slice(0, 6).map((s) => <Badge key={s} variant="amber">{s}</Badge>)}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <GraduationCap className="h-4 w-4 text-[#374A67]" />
                            <strong>{item.supervisor_name || 'Enseignant du département'}</strong>
                          </span>
                          <Link
                            to={
                              user.role === 'STUDENT'
                                ? `/student${buildTopicAuthQuery(item.code)}`
                                : dashboardPath
                            }
                            onClick={() =>
                              mergePublicContext({
                                academicDomain: item.domain,
                                academicLevel: discLevel || undefined,
                                researchInterests: discoverResult.detected_concepts.slice(0, 5),
                                pendingTopicCode: item.code || undefined,
                                pendingTopicTitle: item.title,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#0B5ED7]"
                          >
                            Ouvrir dans mon espace
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {discoverResult.exploratory_directions.length > 0 && (
                <div className="space-y-3 rounded-[5px] border border-dashed border-amber-300 bg-amber-50/40 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#374A67]">
                        Pistes exploratoires à proposer ({discoverResult.exploratory_directions.length})
                      </h3>
                      <p className="text-xs text-slate-600">
                        Idées générées à partir de vos intérêts — vous pouvez les soumettre comme projet personnel.
                      </p>
                    </div>
                    <Badge variant="amber">Non encore proposées par un encadrant</Badge>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    {discoverResult.exploratory_directions.map((dir, idx) => (
                      <div
                        key={`${dir.direction_title}-${idx}`}
                        className="flex flex-col justify-between rounded-[5px] border border-amber-200 bg-white p-3.5"
                      >
                        <div className="space-y-1.5">
                          <Badge variant="neutral">{dir.research_domain}</Badge>
                          <h4 className="text-xs font-bold text-[#2C4B7C]">{dir.direction_title}</h4>
                          <p className="text-[11px] leading-relaxed text-slate-600">{dir.rationale}</p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {dir.suggested_skills.map((sk) => (
                              <Badge key={sk} variant="teal">+ {sk}</Badge>
                            ))}
                          </div>
                        </div>
                        <div className="mt-3 border-t border-slate-100 pt-2">
                          <Link
                            to={dashboardPath}
                            onClick={() =>
                              mergePublicContext({
                                academicDomain: dir.research_domain,
                                academicLevel: discLevel || undefined,
                                researchInterests: dir.related_concepts,
                                skills: dir.suggested_skills,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D6EFD] hover:underline"
                          >
                            Proposer cette piste dans mon espace
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STRUCTURED / 1-CLICK MATCHING RESULTS — Styled like Sujets Proposés Catalog Cards */}
          {!submitting && (!user || engineMode === 'structured') && matchResult && (
            <div className="space-y-3">
              {!hasResults ? (
                <Card title={`Sujets recommandés — ${matchResult.academic_domain}`}>
                  <EmptyState
                    title="Aucun sujet correspondant trouvé"
                    description={
                      user
                        ? "Aucun sujet ouvert ne correspond actuellement à ces critères. Essayez un autre domaine ou utilisez le mode « Je ne sais pas quoi choisir »."
                        : "Aucun sujet ouvert n'est actuellement disponible pour ce profil de démonstration. Essayez un autre profil ou connectez-vous."
                    }
                    action={
                      <Button type="button" variant="secondary" size="sm" onClick={handleReset}>
                        Réinitialiser
                      </Button>
                    }
                  />
                </Card>
              ) : (
                <div className="overflow-hidden rounded-[6px] border border-slate-300 bg-white shadow-sm">
                  {/* Official Dark Table-Card Header Bar matching Sujets Proposés */}
                  <div className="univ-table-head flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
                    <div className="flex items-center gap-3">
                      <span className="hidden w-24 border-r border-white/20 pr-3 text-center text-xs font-bold uppercase tracking-wide sm:inline-block">
                        Match IA
                      </span>
                      <div>
                        <div className="text-sm font-bold">
                          Sujets PFE Recommandés — {matchResult.academic_domain}
                        </div>
                        <div className="text-[11px] text-slate-200">
                          Critères : Compétences · Sémantique (FR/EN/AR) · Domaine · Recherche &amp; Niveau
                        </div>
                      </div>
                    </div>
                    <Badge variant="teal">
                      <Sparkles className="mr-1 h-3 w-3" />
                      {matchResult.items.length} / {matchResult.total_evaluated} sujets
                    </Badge>
                  </div>

                  {/* Proposed-Projects-style Stacked Rows (responsive flex-col -> sm:flex-row) */}
                  <div className="divide-y divide-slate-300">
                    {matchResult.items.map((item, idx) => {
                      const isExpanded = Boolean(expandedCards[idx]);
                      const allReq = Array.from(
                        new Set([...item.required_skills, ...item.required_technologies])
                      );
                      const matchedLower = new Set(item.matched_skills.map((s) => s.toLowerCase()));
                      const matchedList = allReq.filter((s) => matchedLower.has(s.toLowerCase()));
                      const toLearnList = allReq.filter((s) => !matchedLower.has(s.toLowerCase()));
                      const extraDomains = (item.domains || []).filter(
                        (d) => d.toLowerCase() !== item.domain.toLowerCase()
                      );
                      const prefSkills = item.preferred_skills || [];
                      const deliverables = item.expected_deliverables || [];
                      const targetPills = extractTargetPills(item.preferred_student_profile);
                      const teamLabel =
                        item.min_team_size !== undefined && item.max_team_size !== undefined
                          ? item.min_team_size === item.max_team_size
                            ? `${item.min_team_size} étudiant${item.min_team_size > 1 ? 's' : ''}`
                            : `${item.min_team_size}–${item.max_team_size} étudiants`
                          : null;
                      const showProblem =
                        Boolean(item.problem_statement?.trim()) &&
                        item.problem_statement?.trim() !== item.description.trim();
                      const rowBg = idx % 2 === 0 ? 'bg-[#F8FAFC]' : 'bg-white';
                      const scoreColor =
                        item.match_score >= 70
                          ? 'text-emerald-700'
                          : item.match_score >= 50
                          ? 'text-[#0D6EFD]'
                          : 'text-slate-600';

                      return (
                        <div
                          key={`${item.code || item.title}-${idx}`}
                          className={`flex flex-col sm:flex-row transition-colors hover:bg-[#EFF6FF]/35 ${rowBg}`}
                        >
                          {/* Left Column: Match % + Rank + Code (exact Proposed Projects left gutter) */}
                          <div className="flex sm:w-28 shrink-0 flex-row sm:flex-col items-center justify-between sm:justify-start gap-2 border-b sm:border-b-0 sm:border-r border-slate-300 px-4 py-3 sm:py-4 text-center">
                            <div className="flex sm:flex-col items-center gap-2">
                              <div className={`text-2xl font-extrabold leading-none ${scoreColor}`}>
                                {item.match_score.toFixed(0)}%
                              </div>
                              <Badge variant={idx === 0 ? 'green' : item.match_score >= 50 ? 'teal' : 'neutral'}>
                                #{idx + 1}
                              </Badge>
                            </div>
                            {item.code && (
                              <span className="text-xs font-bold text-[#223247] whitespace-nowrap">
                                {item.code}
                              </span>
                            )}
                          </div>

                          {/* Right Column: Proposed Project Info + AI Breakdown */}
                          <div className="min-w-0 flex-1 px-4 py-4 sm:px-5">
                            <h4 className="text-[15px] font-bold leading-snug text-[#2C4B7C]">
                              {item.title}
                            </h4>

                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs italic text-slate-800">
                              <GraduationCap className="h-3.5 w-3.5 text-slate-900" />
                              <span>proposé par :</span>
                              <strong className="not-italic text-slate-950">
                                {item.supervisor_name || 'Enseignant du département'}
                              </strong>
                              {item.supervisor_specialization && (
                                <span className="hidden not-italic text-slate-700 sm:inline">
                                  · {item.supervisor_specialization}
                                </span>
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-900">
                              {targetPills.length > 0 && (
                                <>
                                  <span className="font-medium">Destiné à :</span>
                                  {targetPills.map((pl, pi) => (
                                    <span key={pi} className="univ-pill">
                                      {pl}
                                    </span>
                                  ))}
                                </>
                              )}
                              <Badge variant="navy">{item.domain}</Badge>
                              {extraDomains.map((d) => (
                                <Badge key={d} variant="neutral">
                                  {d}
                                </Badge>
                              ))}
                              {item.difficulty_level && (
                                <Badge variant="neutral">{item.difficulty_level}</Badge>
                              )}
                              {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                              <Badge variant={item.accepting_applications ? 'green' : 'amber'}>
                                {item.accepting_applications ? 'Ouvert' : 'Complet'}
                              </Badge>
                            </div>

                            <p className="mt-2.5 text-[13px] leading-relaxed text-slate-900">
                              {item.description}
                            </p>

                            {/* 4-Column ScoreBar Row */}
                            {item.score_breakdown ? (
                              <div className="mt-3.5 grid gap-3 rounded border border-slate-200/80 bg-white/90 p-3 sm:grid-cols-2 lg:grid-cols-4">
                                <ScoreBar
                                  label="Compétences techniques"
                                  value={item.score_breakdown.skills}
                                />
                                <ScoreBar
                                  label="Similarité sémantique"
                                  value={item.score_breakdown.semantic}
                                />
                                <ScoreBar
                                  label="Domaine académique"
                                  value={item.score_breakdown.domain}
                                />
                                <ScoreBar
                                  label="Recherche & Niveau"
                                  value={item.score_breakdown.research_and_fit}
                                />
                              </div>
                            ) : (
                              <div className="mt-3.5 rounded border border-slate-200/80 bg-white/90 p-3">
                                <ScoreBar
                                  label="Score de compatibilité"
                                  value={item.match_score}
                                  weightLabel={`Couverture compétences : ${item.skill_coverage_pct}%`}
                                />
                              </div>
                            )}

                            {/* 2-Column Explainability & Skill Verification */}
                            <div className="mt-3.5 grid gap-4 md:grid-cols-2">
                              <div className="space-y-2">
                                <div className="text-xs font-semibold text-[#2C4B7C]">
                                  Pourquoi cette recommandation ?
                                </div>
                                {item.match_reasons.length > 0 ? (
                                  <ul className="list-disc space-y-1 pl-4 text-xs text-slate-900">
                                    {item.match_reasons.map((reason, ri) => (
                                      <li key={ri}>{reason}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-slate-900">
                                    Alignement fort avec le domaine {item.domain}.
                                  </p>
                                )}

                                {(showProblem || deliverables.length > 0) && (
                                  <div className="pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleCardDetails(idx)}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D6EFD] hover:underline"
                                    >
                                      {isExpanded ? (
                                        <>
                                          <ChevronUp className="h-3.5 w-3.5" /> Masquer problématique &amp; livrables
                                        </>
                                      ) : (
                                        <>
                                          <ChevronDown className="h-3.5 w-3.5" /> Voir problématique &amp; livrables
                                        </>
                                      )}
                                    </button>

                                    {isExpanded && (
                                      <div className="mt-2 space-y-2 rounded border border-slate-200 bg-white p-2.5 text-[11px] text-slate-900">
                                        {showProblem && (
                                          <div>
                                            <strong className="text-slate-950">Problématique :</strong>{' '}
                                            {item.problem_statement}
                                          </div>
                                        )}
                                        {deliverables.length > 0 && (
                                          <div>
                                            <strong className="text-slate-950">Livrables attendus :</strong>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                              {deliverables.slice(0, 4).map((deliv) => (
                                                <span
                                                  key={deliv}
                                                  className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-medium text-slate-900"
                                                >
                                                  {deliv}
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="space-y-2">
                                {matchedList.length > 0 && (
                                  <div>
                                    <span className="text-[11px] font-semibold text-emerald-800">
                                      Compétences vérifiées :
                                    </span>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {matchedList.map((sk) => (
                                        <Badge key={`m-${sk}`} variant="green">
                                          ✓ {sk}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {toLearnList.length > 0 && (
                                  <div>
                                    <span className="text-[11px] font-semibold text-amber-800">
                                      Requises / à développer :
                                    </span>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {toLearnList.map((sk) => (
                                        <Badge key={`l-${sk}`} variant="amber">
                                          {sk}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {prefSkills.length > 0 && (
                                  <div>
                                    <span className="text-[11px] font-semibold text-[#374A67]">
                                      Compétences appréciées (bonus) :
                                    </span>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {prefSkills.map((sk) => (
                                        <Badge key={`p-${sk}`} variant="teal">
                                          + {sk}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Bottom Bar matching Sujets Proposés */}
                            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 pt-3">
                              <span className="text-[11px] font-medium text-slate-800">
                                Couverture compétences :{' '}
                                <strong className="text-slate-950">{item.skill_coverage_pct}%</strong>
                                {deliverables.length > 0 && (
                                  <> · {deliverables.length} livrables attendus</>
                                )}
                              </span>

                              {user ? (
                                <Link
                                  to={
                                    user.role === 'STUDENT'
                                      ? `/student${buildTopicAuthQuery(item.code)}`
                                      : dashboardPath
                                  }
                                  onClick={() =>
                                    mergePublicContext({
                                      pendingTopicCode: item.code || undefined,
                                      pendingTopicTitle: item.title,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0B5ED7]"
                                >
                                  Ouvrir dans mon espace
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              ) : (
                                <Link
                                  to={`/register${buildTopicAuthQuery(item.code)}`}
                                  onClick={() =>
                                    mergePublicContext({
                                      academicDomain,
                                      academicLevel: academicLevel || undefined,
                                      skills: selectedSkills,
                                      researchInterests: selectedResearch,
                                      pendingTopicCode: item.code || undefined,
                                      pendingTopicTitle: item.title,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0B5ED7]"
                                >
                                  Choisir ce sujet
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Bottom CTA Band */}
        <section
          aria-labelledby="next-step-heading"
          className="rounded-[5px] bg-[#374A67] px-5 py-5 text-white shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 id="next-step-heading" className="text-sm font-bold text-white sm:text-base">
              {user
                ? 'Prêt à déposer votre choix officiel ?'
                : 'Prêt pour votre matching personnalisé avec vos propres compétences ?'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-200">
              {user
                ? 'Retrouvez votre espace étudiant pour former votre équipe et envoyer votre demande d’encadrement.'
                : 'Créez votre compte ou connectez-vous pour personnaliser votre spécialité, vos intérêts et postuler aux sujets.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Mon espace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Créer un compte
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/30 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Se connecter
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8DEE6] bg-white py-4 text-center text-xs text-slate-500">
        {t.appName} — {t.departmentDefault} · Accès public de découverte des sujets PFE
      </footer>
    </div>
  );
};
