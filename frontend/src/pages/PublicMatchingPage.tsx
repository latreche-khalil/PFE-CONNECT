import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lightbulb,
  Lock,
  LogIn,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  UserPlus,
  X,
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

const DISCOVERY_EXAMPLES = [
  {
    label: 'EN · AI, Medicine & Neuroscience',
    text: "I'm interested in Artificial Intelligence, medicine, and neuroscience, but I don't know exactly what project I should work on.",
  },
  {
    label: 'AR · الأمن السيبراني وحماية الشبكات',
    text: 'أهتم بالأمن السيبراني وحماية الشبكات وكشف الاختراقات لكنني لا أعرف أي مشروع تخرج أختار.',
  },
  {
    label: 'FR · Systèmes intelligents, IoT & Cloud',
    text: "Je m'intéresse aux systèmes intelligents, à l'IoT et au Cloud Computing, et je cherche des pistes de PFE adaptées.",
  },
];

export const PublicMatchingPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [engineMode, setEngineMode] = useState<'structured' | 'discover'>(() =>
    searchParams.get('mode') === 'discover' ? 'discover' : 'structured'
  );

  const profileSectionRef = useRef<HTMLElement | null>(null);
  const domainSelectRef = useRef<HTMLSelectElement | null>(null);
  const resultsSectionRef = useRef<HTMLElement | null>(null);

  const [options, setOptions] = useState<PublicMatchingOptions>(FALLBACK_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Student Profile Form State (STEP 2 — Structured Mode)
  const [academicDomain, setAcademicDomain] = useState(FALLBACK_OPTIONS.academic_domains[0]);
  const [academicLevel, setAcademicLevel] = useState<string>('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [selectedResearch, setSelectedResearch] = useState<string[]>([]);
  const [customResearchInput, setCustomResearchInput] = useState('');
  const [description, setDescription] = useState('');

  // Discovery Engine State (Free-text Mode)
  const [interestText, setInterestText] = useState('');
  const [discLevel, setDiscLevel] = useState('');
  const [discSkillsText, setDiscSkillsText] = useState('');
  const [discoverResult, setDiscoverResult] = useState<PublicDiscoveryResponse | null>(null);

  // Recommendation API State (STEP 3 & STEP 4)
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<PublicTopicMatchResponse | null>(null);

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

  const handleStartMatching = () => {
    profileSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      domainSelectRef.current?.focus();
    }, 250);
  };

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

  const handleGenerateRecommendations = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!academicDomain || academicDomain.trim().length < 2) {
      setErrorMsg('Veuillez sélectionner un domaine académique valide.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<PublicTopicMatchResponse>('/public/matching/topics', {
        skills: selectedSkills,
        academic_domain: academicDomain,
        academic_level: academicLevel || undefined,
        research_interests: selectedResearch,
        description: description.trim() || undefined,
        limit: 12,
      });
      setMatchResult(res.data);
      mergePublicContext({
        academicDomain,
        academicLevel: academicLevel || undefined,
        skills: selectedSkills,
        researchInterests: selectedResearch,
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
  };

  const hasResults = Boolean(matchResult && matchResult.items.length > 0);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Top Academic Portal Navbar */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold shadow-sm">
              <span className="leading-none text-center">
                <span className="block text-[10px] text-[#374A67]">INFO</span>
                <span className="block text-[11px] text-[#1E6E43]">PFE</span>
              </span>
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">{t.appName}</div>
              <div className="text-[11px] text-slate-300">{t.departmentDefault}</div>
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
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* STEP 1 — Welcome Banner */}
      <section className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto max-w-5xl px-4 py-10 text-center lg:py-12">
          <span className="univ-pill mb-3">
            Accès Public Sans Inscription · Moteur IA Explicable (FR / EN)
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#374A67] sm:text-3xl">
            Découvrez les sujets de PFE adaptés à votre profil
          </h1>
          <div className="mx-auto mt-3 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Renseignez votre domaine académique, vos compétences techniques et vos centres
            d&apos;intérêt pour explorer instantanément les sujets de fin d&apos;études les plus
            pertinents du département, sans créer de compte.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" onClick={handleStartMatching} className="px-6 py-2.5 text-sm font-semibold">
              <Search className="h-4 w-4" />
              Find My Projects
            </Button>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#2C4B7C]/40 bg-white px-4 py-2 text-sm font-semibold text-[#2C4B7C] hover:bg-[#F0F4F8]"
            >
              <Compass className="h-4 w-4" />
              Parcourir tous les sujets PFE
            </Link>
            {!user && (
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#B8C4D4] bg-white px-4 py-2 text-sm font-medium text-[#374A67] hover:bg-[#F0F4F8]"
              >
                <UserPlus className="h-4 w-4" />
                Créer un compte étudiant
              </Link>
            )}
          </div>

          {/* 3-Step Visual Progress Guide */}
          <div className="mx-auto mt-8 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
            <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-4 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D6EFD]">
                Étape 1 · Profil
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#2C4B7C]">
                Domaine, compétences &amp; intérêts
              </div>
            </div>
            <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-4 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D6EFD]">
                Étape 2 · Matching IA
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#2C4B7C]">
                Classement sémantique &amp; Skill Gap
              </div>
            </div>
            <div className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-4 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D6EFD]">
                Étape 3 · Suite PFE
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#2C4B7C]">
                Créer un compte pour postuler
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 lg:px-6">
        {/* STEP 2 & STEP 3 — Mode Switcher & Forms */}
        <section ref={profileSectionRef} aria-labelledby="profile-form-heading" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Mode de recherche PFE">
            <button
              type="button"
              role="tab"
              aria-selected={engineMode === 'structured'}
              onClick={() => handleSwitchMode('structured')}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                engineMode === 'structured'
                  ? 'bg-[#1E3A5F] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Matching guidé (Profil structuré)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={engineMode === 'discover'}
              onClick={() => handleSwitchMode('discover')}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                engineMode === 'discover'
                  ? 'bg-[#1E3A5F] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Discovery Engine (Explorer librement)
            </button>
          </div>

          {engineMode === 'discover' ? (
            <Card
              title="Academic Project Discovery Engine — Explorer par centres d'intérêt"
              subtitle="Décrivez librement ce qui vous passionne (FR, EN ou العربية) : le moteur détecte les concepts, domaines associés, compétences à développer, sujets réels disponibles et pistes exploratoires."
              actions={
                <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </Button>
              }
            >
              <h2 id="profile-form-heading" className="sr-only">
                Moteur de découverte de sujets académiques
              </h2>
              <form onSubmit={handleRunDiscovery} className="space-y-4">
                {errorMsg && (
                  <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
                )}

                <div>
                  <label htmlFor="discovery-interest-text" className="label-field">
                    Vos intérêts de recherche ou domaines qui vous attirent *
                  </label>
                  <textarea
                    id="discovery-interest-text"
                    rows={3}
                    maxLength={2000}
                    required
                    value={interestText}
                    onChange={(e) => setInterestText(e.target.value)}
                    placeholder="Ex: I'm interested in Artificial Intelligence, medicine, and neuroscience, but I don't know exactly what project I should work on."
                    className="input-field"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500">Exemples :</span>
                    {DISCOVERY_EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => setInterestText(ex.text)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#1E3A5F]/40 hover:bg-blue-50"
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="disc-level" className="label-field">
                      Niveau d&apos;études (optionnel)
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
                      Compétences déjà maîtrisées (optionnel, séparées par virgules)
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

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                  <p className="text-xs text-slate-500">
                    Détection sémantique multilingue (AR/FR/EN) sans création de compte — distinction claire entre sujets réels et pistes exploratoires.
                  </p>
                  <Button type="submit" disabled={submitting} className="w-full sm:w-auto px-6">
                    <Lightbulb className="h-4 w-4" />
                    {submitting ? 'Découverte en cours...' : 'Découvrir mes pistes & sujets'}
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <Card
              title="Votre profil académique & compétences"
              subtitle="Sélectionnez des options issues du référentiel du département ou ajoutez vos propres mots-clés."
              actions={
                <div className="flex items-center gap-2">
                  {optionsLoading && <span className="text-[11px] text-slate-400">Chargement des options...</span>}
                  <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Réinitialiser
                  </Button>
                </div>
              }
            >
              <h2 id="profile-form-heading" className="sr-only">
                Formulaire de profil étudiant pour le matching public
              </h2>
              <form onSubmit={handleGenerateRecommendations} className="space-y-5">
              {errorMsg && (
                <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="academic-domain" className="label-field">
                    Domaine académique *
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

              {/* Technical Skills Selector */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="custom-skill-input" className="label-field mb-0">
                    Compétences techniques ({selectedSkills.length}/25)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Cliquez pour sélectionner ou ajoutez une compétence
                  </span>
                </div>

                {selectedSkills.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1.5 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] p-2.5">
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

                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {options.skills.map((sk) => {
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
                    placeholder="Ajouter une autre compétence (ex: Kubernetes, Solidity, Grad-CAM)..."
                    className="input-field"
                    maxLength={80}
                  />
                  <Button
                    type="button"
                    variant="secondary"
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
                    <Plus className="h-4 w-4" />
                    Ajouter
                  </Button>
                </div>
              </div>

              {/* Research Interests Selector */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="custom-research-input" className="label-field mb-0">
                    Axes de recherche &amp; thématiques ({selectedResearch.length}/15)
                  </label>
                </div>

                {selectedResearch.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1.5 rounded-[5px] border border-emerald-200 bg-emerald-50 p-2.5">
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

                <div className="mb-2.5 flex flex-wrap gap-1.5">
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
                    placeholder="Ajouter un autre axe de recherche (ex: Diagnostic médical, Cryptographie)..."
                    className="input-field"
                    maxLength={80}
                  />
                  <Button
                    type="button"
                    variant="secondary"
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
                    <Plus className="h-4 w-4" />
                    Ajouter
                  </Button>
                </div>
              </div>

              {/* Optional Free-Text Description */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="project-description" className="label-field mb-0">
                    Idée ou description libre (optionnel)
                  </label>
                  <span className="text-[11px] text-slate-400">{description.length}/2000</span>
                </div>
                <textarea
                  id="project-description"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Décrivez brièvement le type de projet PFE qui vous intéresse (ex: Détection d'anomalies médicales par Deep Learning et explicabilité)..."
                  className="input-field"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                <p className="text-xs text-slate-500">
                  Moteur hybride local : correspondance des compétences, sémantique FR/EN et alignement de filière.
                </p>
                <Button type="submit" disabled={submitting} className="w-full sm:w-auto px-6">
                  <Sparkles className="h-4 w-4" />
                  {submitting ? 'Analyse en cours...' : 'Générer mes recommandations'}
                </Button>
              </div>
            </form>
          </Card>
          )}
        </section>

        {/* STEP 3 & STEP 4 — Loading, Discovery Results, and Structured Matching Cards */}
        <section ref={resultsSectionRef} aria-live="polite" className="space-y-6">
          {submitting && (
            <Card>
              <Spinner label="Analyse sémantique multilingue et recherche dans le catalogue académique..." />
            </Card>
          )}

          {!submitting && engineMode === 'discover' && discoverResult && (
            <div className="space-y-6">
              {/* Discovery Summary Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Lightbulb className="h-5 w-5 shrink-0 text-[#0D6EFD]" />
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">
                      Exploration générée : {discoverResult.available_topics.length} sujet(s) disponible(s) &amp;{' '}
                      {discoverResult.exploratory_directions.length} piste(s) exploratoire(s)
                    </div>
                    <div className="text-xs text-slate-600">
                      {discoverResult.total_evaluated} sujets réels du département analysés avec distinction explicite des idées non proposées.
                    </div>
                  </div>
                </div>
                <Badge variant="teal">{discoverResult.semantic_backend.split(':')[0]}</Badge>
              </div>

              {/* 1. Detected Concepts & Related Academic Domains */}
              <div className="grid gap-4 lg:grid-cols-12">
                <Card
                  title="Concepts académiques détectés"
                  subtitle="Thèmes extraits à partir de votre texte"
                  className="lg:col-span-5"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {discoverResult.detected_concepts.map((concept) => (
                      <Badge key={concept} variant="navy">
                        {concept}
                      </Badge>
                    ))}
                  </div>
                  {discoverResult.skills_to_develop.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="mb-2 text-xs font-bold text-[#2C4B7C]">
                        Compétences recommandées à développer
                      </div>
                      <ul className="space-y-1.5 text-xs">
                        {discoverResult.skills_to_develop.slice(0, 5).map((sk) => (
                          <li key={sk.skill} className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                            <span className="font-semibold text-slate-800">{sk.skill}</span>
                            <span className="text-[11px] text-slate-500">{sk.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>

                <Card
                  title="Domaines de recherche associés"
                  subtitle="Correspondance sémantique et disponibilité réelle"
                  className="lg:col-span-7"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    {discoverResult.related_domains.map((dom) => (
                      <div key={dom.domain} className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs font-bold text-[#2C4B7C]">{dom.domain}</h3>
                          <Badge variant={dom.available_topics_count > 0 ? 'green' : 'neutral'}>
                            {dom.available_topics_count} sujet(s)
                          </Badge>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Pertinence : <strong>{dom.relevance_pct.toFixed(0)}%</strong>
                        </div>
                        {dom.sample_topic_titles.length > 0 && (
                          <ul className="mt-2 space-y-1 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                            {dom.sample_topic_titles.map((title) => (
                              <li key={title} className="line-clamp-1">• {title}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* 2. Real Available Department Topics */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#0F2942]">
                      Sujets réels disponibles dans le département ({discoverResult.available_topics.length})
                    </h3>
                    <p className="text-xs text-slate-600">
                      Sujets officiellement déposés par des encadrants — vous pouvez y postuler après connexion.
                    </p>
                  </div>
                  <Badge variant="green">Disponibles dans le département</Badge>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {discoverResult.available_topics.map((item: PublicTopicRecommendation, idx: number) => (
                    <Card
                      key={`${item.code || item.title}-${idx}`}
                      className="flex flex-col justify-between transition-shadow hover:shadow-md"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center gap-1.5">
                              {item.code && <Badge variant="navy">{item.code}</Badge>}
                              <Badge variant="teal">{item.domain}</Badge>
                              <Badge variant="green">Disponible dans le département</Badge>
                            </div>
                            <h4 className="text-sm font-bold text-[#2C4B7C]">{item.title}</h4>
                          </div>
                          <div className="shrink-0 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-center">
                            <div className="text-base font-extrabold leading-none text-[#0D6EFD]">
                              {item.match_score.toFixed(0)}%
                            </div>
                            <div className="mt-0.5 text-[9px] font-semibold uppercase text-slate-500">Match</div>
                          </div>
                        </div>
                        <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">
                          {item.problem_statement || item.description}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {[...item.required_skills, ...item.required_technologies].slice(0, 5).map((sk) => (
                            <Badge key={sk} variant="neutral">{sk}</Badge>
                          ))}
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
                        <span className="font-semibold text-[#223247]">
                          {item.supervisor_name || 'Enseignant du département'}
                        </span>
                        <Link
                          to={user ? (user.role === 'STUDENT' ? `/student${buildTopicAuthQuery(item.code)}` : dashboardPath) : `/register${buildTopicAuthQuery(item.code)}`}
                          onClick={() =>
                            mergePublicContext({
                              academicDomain: item.domain,
                              academicLevel: discLevel || undefined,
                              researchInterests: discoverResult.detected_concepts.slice(0, 5),
                              pendingTopicCode: item.code || undefined,
                              pendingTopicTitle: item.title,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-[#1E3A5F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#162D4B]"
                        >
                          {user ? 'Ouvrir dans mon espace' : 'Postuler à ce sujet'}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* 3. Exploratory Research Ideas (Strictly separated from proposed topics) */}
              {discoverResult.exploratory_directions.length > 0 && (
                <div className="space-y-3 rounded-lg border border-dashed border-amber-300 bg-amber-50/40 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#0F2942]">
                        Pistes de recherche exploratoires ({discoverResult.exploratory_directions.length})
                      </h3>
                      <p className="text-xs text-slate-600">
                        Ces pistes sont générées à partir de vos intérêts et ne sont pas encore proposées par un enseignant. Vous pouvez les proposer comme projet personnel après connexion.
                      </p>
                    </div>
                    <Badge variant="amber">Non encore proposées par un encadrant</Badge>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    {discoverResult.exploratory_directions.map((dir, idx) => (
                      <div
                        key={`${dir.direction_title}-${idx}`}
                        className="flex flex-col justify-between rounded-md border border-amber-200 bg-white p-4"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="amber">Piste exploratoire</Badge>
                            <Badge variant="neutral">{dir.research_domain}</Badge>
                          </div>
                          <h4 className="text-sm font-bold text-[#0F2942]">{dir.direction_title}</h4>
                          <p className="text-xs leading-relaxed text-slate-600">{dir.rationale}</p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {dir.suggested_skills.map((sk) => (
                              <Badge key={sk} variant="teal">+ {sk}</Badge>
                            ))}
                          </div>
                        </div>
                        <div className="mt-4 border-t border-slate-100 pt-2.5">
                          <Link
                            to={user ? dashboardPath : '/register'}
                            onClick={() =>
                              mergePublicContext({
                                academicDomain: dir.research_domain,
                                academicLevel: discLevel || undefined,
                                researchInterests: dir.related_concepts,
                                skills: dir.suggested_skills,
                              })
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline"
                          >
                            <Lock className="h-3 w-3" />
                            Proposer cette piste (compte requis)
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!submitting && engineMode === 'structured' && matchResult && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0D6EFD]" />
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">
                      {matchResult.items.length} sujet(s) recommandé(s) pour « {matchResult.academic_domain} »
                    </div>
                    <div className="text-xs text-slate-600">
                      {matchResult.total_evaluated} sujets ouverts analysés sans création de compte.
                    </div>
                  </div>
                </div>
                <Badge variant="teal">
                  <Compass className="mr-1 h-3 w-3" />
                  IA locale FR/EN
                </Badge>
              </div>

              {!hasResults ? (
                <Card>
                  <EmptyState
                    title="Aucun sujet correspondant trouvé"
                    description="Aucun sujet ouvert n'est actuellement disponible dans le catalogue pour ces critères. Essayez d'élargir votre domaine ou de réinitialiser les filtres."
                    action={
                      <Button type="button" variant="secondary" size="sm" onClick={handleReset}>
                        Réinitialiser la recherche
                      </Button>
                    }
                  />
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {matchResult.items.map((item, idx) => {
                    const allReq = Array.from(
                      new Set([...item.required_skills, ...item.required_technologies])
                    );
                    const matchedLower = new Set(item.matched_skills.map((s) => s.toLowerCase()));
                    const extraDomains = (item.domains || []).filter(
                      (d) => d.toLowerCase() !== item.domain.toLowerCase()
                    );
                    const prefSkills = item.preferred_skills || [];
                    const deliverables = item.expected_deliverables || [];
                    const teamLabel =
                      item.min_team_size !== undefined && item.max_team_size !== undefined
                        ? item.min_team_size === item.max_team_size
                          ? `${item.min_team_size} étudiant${item.min_team_size > 1 ? 's' : ''}`
                          : `${item.min_team_size}–${item.max_team_size} étudiants`
                        : null;
                    const showProblem =
                      Boolean(item.problem_statement?.trim()) &&
                      item.problem_statement?.trim() !== item.description.trim();
                    return (
                      <Card
                        key={`${item.code || item.title}-${idx}`}
                        className="flex flex-col justify-between transition-shadow hover:shadow-md"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                                {item.code && <Badge variant="navy">{item.code}</Badge>}
                                <Badge variant="teal">{item.domain}</Badge>
                                {extraDomains.map((d) => (
                                  <Badge key={d} variant="neutral">
                                    {d}
                                  </Badge>
                                ))}
                                <Badge variant="neutral">{item.difficulty_level}</Badge>
                                {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                                <Badge variant={item.accepting_applications ? 'green' : 'amber'}>
                                  {item.accepting_applications
                                    ? 'Candidatures ouvertes'
                                    : 'Encadrant complet'}
                                </Badge>
                              </div>
                              <h3 className="text-base font-bold leading-snug text-[#2C4B7C]">
                                {item.title}
                              </h3>
                            </div>

                            <div className="shrink-0 rounded-[5px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-center">
                              <div className="text-lg font-extrabold leading-none text-[#0D6EFD]">
                                {item.match_score.toFixed(0)}%
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold uppercase text-slate-500">
                                Match
                              </div>
                            </div>
                          </div>

                          <ScoreBar
                            label="Score de compatibilité"
                            value={item.match_score}
                            weightLabel={`Couverture compétences : ${item.skill_coverage_pct}%`}
                          />

                          {item.score_breakdown && (
                            <div className="grid grid-cols-2 gap-2 rounded-[4px] border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] sm:grid-cols-4">
                              <div>
                                <div className="text-slate-500">Compétences</div>
                                <div className="font-bold text-[#1E3A5F]">
                                  {Math.round(item.score_breakdown.skills)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Sémantique</div>
                                <div className="font-bold text-[#1E3A5F]">
                                  {Math.round(item.score_breakdown.semantic)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Domaine</div>
                                <div className="font-bold text-[#1E3A5F]">
                                  {Math.round(item.score_breakdown.domain)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Axes &amp; Profil</div>
                                <div className="font-bold text-[#1E3A5F]">
                                  {Math.round(item.score_breakdown.research_and_fit)}%
                                </div>
                              </div>
                            </div>
                          )}

                          {showProblem && (
                            <div className="rounded-[4px] border-l-2 border-[#2BA6E0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-slate-700">
                              <span className="font-semibold text-[#2C4B7C]">Problématique : </span>
                              {item.problem_statement}
                            </div>
                          )}

                          <p className="text-xs leading-relaxed text-slate-600">
                            {item.description}
                          </p>

                          {allReq.length > 0 && (
                            <div>
                              <div className="mb-1 text-[11px] font-semibold text-[#374A67]">
                                Compétences &amp; technologies requises :
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {allReq.map((sk) => {
                                  const isMatched = matchedLower.has(sk.toLowerCase());
                                  return (
                                    <Badge
                                      key={sk}
                                      variant={isMatched ? 'green' : 'neutral'}
                                    >
                                      {isMatched ? '✓ ' : ''}
                                      {sk}
                                    </Badge>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {prefSkills.length > 0 && (
                            <div>
                              <div className="mb-1 text-[11px] font-semibold text-[#374A67]">
                                Compétences appréciées (bonus) :
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {prefSkills.map((sk) => (
                                  <Badge key={sk} variant="teal">
                                    + {sk}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}

                          {deliverables.length > 0 && (
                            <div>
                              <div className="mb-1 text-[11px] font-semibold text-[#374A67]">
                                Livrables attendus :
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {deliverables.slice(0, 4).map((deliv) => (
                                  <span
                                    key={deliv}
                                    className="rounded border border-[#D8DEE6] bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600"
                                  >
                                    {deliv}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {item.match_reasons.length > 0 && (
                            <ul className="space-y-1 rounded-[4px] border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] text-slate-700">
                              {item.match_reasons.map((reason) => (
                                <li key={reason} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E6E43]" />
                                  <span>{reason}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <GraduationCap className="h-4 w-4 text-[#374A67]" />
                            <span className="font-semibold text-[#223247]">
                              {item.supervisor_name || 'Enseignant du département'}
                            </span>
                            {item.supervisor_specialization && (
                              <span className="hidden text-slate-400 sm:inline">
                                · {item.supervisor_specialization}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {item.preferred_student_profile && (
                              <span className="text-[11px] font-medium text-slate-500">
                                {item.preferred_student_profile}
                              </span>
                            )}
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
                                className="inline-flex items-center gap-1 rounded bg-[#0D6EFD] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B5ED7]"
                              >
                                Ouvrir dans mon espace
                                <ArrowRight className="h-3 w-3" />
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
                                className="inline-flex items-center gap-1 rounded bg-[#1E3A5F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#162D4B]"
                              >
                                Postuler à ce sujet
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* STEP 5 — Next Step CTA (Register or Login) */}
        <section aria-labelledby="next-step-heading">
          <Card headerVariant="dark" title="Prêt à démarrer votre Projet de Fin d'Études ?">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <h2 id="next-step-heading" className="text-base font-bold text-[#2C4B7C]">
                  Passez à l&apos;action sur la plateforme complète PFE CONNECT
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-slate-600">
                  Créez votre compte étudiant ou connectez-vous pour former votre équipe (1 à 4
                  étudiants), envoyer une demande d&apos;encadrement officielle, suivre vos 7 étapes
                  et préparer votre soutenance.
                </p>
              </div>
              <div className="flex w-full flex-wrap gap-2.5 md:w-auto md:shrink-0">
                {user ? (
                  <Link
                    to={dashboardPath}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B5ED7] md:flex-initial"
                  >
                    <BookOpen className="h-4 w-4" />
                    Accéder à mon espace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B5ED7] md:flex-initial"
                    >
                      <UserPlus className="h-4 w-4" />
                      Créer un compte
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[5px] border border-[#B8C4D4] bg-white px-5 py-2.5 text-sm font-semibold text-[#374A67] hover:bg-[#F0F4F8] md:flex-initial"
                    >
                      <LogIn className="h-4 w-4" />
                      Se connecter
                    </Link>
                  </>
                )}
              </div>
            </div>
          </Card>
        </section>
      </main>

      <footer className="border-t border-[#D8DEE6] bg-white py-5 text-center text-xs text-slate-500">
        {t.appName} — {t.departmentDefault} · Accès public de découverte des sujets PFE
      </footer>
    </div>
  );
};
