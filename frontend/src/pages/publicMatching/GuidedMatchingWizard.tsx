import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Globe,
  GraduationCap,
  Layers,
  LogIn,
  Plus,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { buildTopicAuthQuery, mergePublicContext } from '../../utils/publicContext';
import { AlertBanner, Badge, ScoreBar, Spinner } from '../../components/ui';
import { PublicTopicMatchResponse, PublicTopicRecommendation } from '../../types';
import {
  WIZARD_LEVELS,
  WIZARD_PROJECT_TYPES,
  WizardLevelId,
  WizardProjectTypeId,
  buildWizardMatchPayload,
  getOrderedDomainsForProjectType,
  getTechnologiesForChoice,
  getThemesForChoice,
} from './wizardConfig';

interface GuidedMatchingWizardProps {
  isAuthenticated: boolean;
  dashboardPath: string;
  onSwitchToAdvanced?: () => void;
}

const renderProjectTypeIcon = (id: WizardProjectTypeId) => {
  switch (id) {
    case 'mobile':
      return <Smartphone className="h-5 w-5 text-[#2896D3]" />;
    case 'web':
      return <Globe className="h-5 w-5 text-[#2896D3]" />;
    case 'ai':
      return <Sparkles className="h-5 w-5 text-[#2896D3]" />;
    case 'iot':
      return <Cpu className="h-5 w-5 text-[#2896D3]" />;
    case 'software':
      return <Layers className="h-5 w-5 text-[#2896D3]" />;
  }
};

export const GuidedMatchingWizard: React.FC<GuidedMatchingWizardProps> = ({
  isAuthenticated,
  dashboardPath,
  onSwitchToAdvanced,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedLevel, setSelectedLevel] = useState<WizardLevelId | null>(null);
  const [selectedProjectType, setSelectedProjectType] = useState<WizardProjectTypeId | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [selectedTechs, setSelectedTechs] = useState<string[]>([]);
  const [customIdea, setCustomIdea] = useState('');
  const [showAllDomains, setShowAllDomains] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicTopicMatchResponse | null>(null);
  const [expandedScores, setExpandedScores] = useState<Record<number, boolean>>({});

  const orderedDomains = useMemo(
    () => (selectedProjectType ? getOrderedDomainsForProjectType(selectedProjectType) : []),
    [selectedProjectType]
  );

  const visibleDomains = showAllDomains ? orderedDomains : orderedDomains.slice(0, 6);

  const suggestedThemes = useMemo(
    () => getThemesForChoice(selectedDomain),
    [selectedDomain]
  );

  const suggestedTechs = useMemo(
    () => getTechnologiesForChoice(selectedProjectType, selectedDomain),
    [selectedProjectType, selectedDomain]
  );

  const selectedProjectLabel =
    WIZARD_PROJECT_TYPES.find((p) => p.id === selectedProjectType)?.title || '';

  const handleSelectLevel = (level: WizardLevelId) => {
    setSelectedLevel(level);
    setErrorMsg(null);
    setStep(2);
  };

  const handleSelectProjectType = (typeId: WizardProjectTypeId) => {
    setSelectedProjectType(typeId);
    setShowAllDomains(false);
    setErrorMsg(null);
    setStep(3);
  };

  const handleSelectDomain = (domainId: string) => {
    setSelectedDomain(domainId);
    setSelectedThemes([]);
    setSelectedTechs([]);
    setErrorMsg(null);
    setStep(4);
  };

  const toggleTheme = (theme: string) => {
    setSelectedThemes((prev) =>
      prev.includes(theme) ? prev.filter((item) => item !== theme) : [...prev, theme]
    );
  };

  const toggleTech = (tech: string) => {
    setSelectedTechs((prev) =>
      prev.includes(tech) ? prev.filter((item) => item !== tech) : [...prev, tech]
    );
  };

  const handleRunMatching = async () => {
    if (!selectedLevel || !selectedProjectType || !selectedDomain) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = buildWizardMatchPayload({
        level: selectedLevel,
        projectTypeId: selectedProjectType,
        domainId: selectedDomain,
        themes: selectedThemes,
        skills: selectedTechs,
        customIdea,
      });
      const res = await api.post<PublicTopicMatchResponse>('/public/matching/topics', payload);
      setResult(res.data);
      setExpandedScores({});
      mergePublicContext({
        academicDomain: payload.academic_domain,
        academicLevel: payload.academic_level,
        skills: payload.skills,
        researchInterests: payload.research_interests,
      });
      setStep(5);
    } catch (err) {
      setErrorMsg(
        extractErrorMessage(
          err,
          'Impossible de calculer vos recommandations PFE pour le moment. Veuillez réessayer.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = () => {
    setStep(1);
    setSelectedLevel(null);
    setSelectedProjectType(null);
    setSelectedDomain(null);
    setSelectedThemes([]);
    setSelectedTechs([]);
    setCustomIdea('');
    setShowAllDomains(false);
    setResult(null);
    setErrorMsg(null);
    setExpandedScores({});
  };

  const progressPct = step === 5 ? 100 : (step / 4) * 100;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      {/* Clean Step Progress Bar (Steps 1–4) */}
      {step <= 4 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2E415B]">
            <span className="font-heading uppercase tracking-wide text-[#21385C]">
              Étape {step} sur 4
            </span>
            <div className="flex items-center gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((step - 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3D4D6B] hover:text-[#21385C]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Précédent
                </button>
              )}
              {step > 1 && (
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2E415B] hover:text-[#21385C]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Recommencer
                </button>
              )}
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE3EC]">
            <div
              className="h-full rounded-full bg-[#34A4DF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Crisp Breadcrumb Pills of Choices Made So Far */}
          {(selectedLevel || selectedProjectType || selectedDomain) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              {selectedLevel && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-full border border-[#BFE4F7] bg-[#EBF6FC] px-2.5 py-0.5 font-semibold text-[#21385C] hover:border-[#3D4D6B]"
                >
                  {selectedLevel}
                </button>
              )}
              {selectedProjectType && step >= 3 && (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-full border border-[#BFE4F7] bg-[#EBF6FC] px-2.5 py-0.5 font-semibold text-[#21385C] hover:border-[#3D4D6B]"
                >
                  {selectedProjectLabel}
                </button>
              )}
              {selectedDomain && step >= 4 && (
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-full border border-[#BFE4F7] bg-[#EBF6FC] px-2.5 py-0.5 font-semibold text-[#21385C] hover:border-[#3D4D6B]"
                >
                  {selectedDomain}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
      )}

      {/* STEP 1: Academic Level */}
      {step === 1 && (
        <section className="space-y-6 py-4 text-center">
          <div>
            <h1 className="font-heading text-[24px] font-bold uppercase tracking-[0.02em] text-[#21385C] sm:text-[28px]">
              En quelle année étudiez-vous ?
            </h1>
            <div className="mx-auto my-3.5 flex w-28 items-center justify-center">
              <span className="h-px flex-1 bg-[#B8C6D9]" />
              <span className="h-[3px] w-9 bg-[#34A4DF]" />
              <span className="h-px flex-1 bg-[#B8C6D9]" />
            </div>
            <p className="mx-auto max-w-lg text-[14px] font-medium text-[#2E415B]">
              Répondez à 4 questions rapides pour découvrir les sujets PFE du département les plus adaptés à votre profil.
            </p>
          </div>

          <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-2">
            {WIZARD_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectLevel(lvl.id)}
                className="univ-card-hover group flex flex-col items-start justify-between rounded-[6px] border border-[#CFD9E6] bg-white p-6 text-left"
              >
                <div className="w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[5px] bg-[#EBF6FC] text-[#2896D3]">
                      <GraduationCap className="h-5 w-5" />
                    </span>
                    <Badge variant="teal">{lvl.badge}</Badge>
                  </div>
                  <h2 className="font-heading mt-4 text-lg font-bold text-[#21385C]">
                    {lvl.title}
                  </h2>
                  <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[#2E415B]">
                    {lvl.subtitle}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#1E75AD] group-hover:text-[#21385C]">
                  Choisir ce niveau
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* STEP 2: Project Type */}
      {step === 2 && (
        <section className="space-y-6 py-2 text-center">
          <div>
            <h1 className="font-heading text-[22px] font-bold uppercase tracking-[0.02em] text-[#21385C] sm:text-[26px]">
              Quel type de projet souhaitez-vous créer ?
            </h1>
            <div className="mx-auto my-3 flex w-28 items-center justify-center">
              <span className="h-px flex-1 bg-[#B8C6D9]" />
              <span className="h-[3px] w-9 bg-[#34A4DF]" />
              <span className="h-px flex-1 bg-[#B8C6D9]" />
            </div>
            <p className="mx-auto max-w-lg text-[13.5px] font-medium text-[#2E415B]">
              Choisissez le format de réalisation qui vous motive le plus pour votre PFE.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {WIZARD_PROJECT_TYPES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectProjectType(item.id)}
                className={`univ-card-hover group flex items-start gap-3.5 rounded-[6px] border p-5 text-left bg-white ${
                  selectedProjectType === item.id
                    ? 'border-[#3D4D6B] ring-1 ring-[#3D4D6B]/15'
                    : 'border-[#DCE3EC]'
                }`}
              >
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9]">
                  {renderProjectTypeIcon(item.id)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-heading text-[15px] font-bold text-[#21385C]">
                    {item.title}
                  </div>
                  <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-[#2E415B]">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* STEP 3: Focus Domain */}
      {step === 3 && (
        <section className="space-y-6 py-2 text-center">
          <div>
            <h1 className="font-heading text-[22px] font-bold uppercase tracking-[0.02em] text-[#21385C] sm:text-[26px]">
              Sur quel domaine souhaitez-vous vous concentrer ?
            </h1>
            <div className="mx-auto my-3 flex w-28 items-center justify-center">
              <span className="h-px flex-1 bg-[#B8C6D9]" />
              <span className="h-[3px] w-9 bg-[#34A4DF]" />
              <span className="h-px flex-1 bg-[#B8C6D9]" />
            </div>
            <p className="mx-auto max-w-lg text-[13.5px] font-medium text-[#2E415B]">
              Sélectionnez votre spécialité principale (Cybersécurité, IA, Data, Web/Mobile, Réseaux...).
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {visibleDomains.map((dom) => (
              <button
                key={dom.id}
                type="button"
                onClick={() => handleSelectDomain(dom.id)}
                className={`univ-card-hover group flex flex-col justify-between rounded-[6px] border p-5 text-left bg-white ${
                  selectedDomain === dom.id
                    ? 'border-[#3D4D6B] ring-1 ring-[#3D4D6B]/15'
                    : 'border-[#DCE3EC]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-[15px] font-bold text-[#21385C]">
                      {dom.title}
                    </span>
                    {dom.id === 'Cybersécurité' && <Shield className="h-4 w-4 text-[#2896D3]" />}
                  </div>
                  <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-[#2E415B]">
                    {dom.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {orderedDomains.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllDomains((v) => !v)}
              className="text-xs font-semibold text-[#1E75AD] hover:text-[#21385C] hover:underline"
            >
              {showAllDomains
                ? 'Afficher moins de domaines'
                : `Voir les ${orderedDomains.length - 6} autres domaines du département`}
            </button>
          )}
        </section>
      )}

      {/* STEP 4: Domain-Adaptive Specialties + Technologies + Optional Idea */}
      {step === 4 && (
        <section className="space-y-5 py-2 text-center">
          <div>
            <h1 className="font-heading text-[22px] font-bold uppercase tracking-[0.02em] text-[#21385C] sm:text-[26px]">
              Précisez vos thématiques et technologies
            </h1>
            <div className="mx-auto my-3 flex w-28 items-center justify-center">
              <span className="h-px flex-1 bg-[#B8C6D9]" />
              <span className="h-[3px] w-9 bg-[#34A4DF]" />
              <span className="h-px flex-1 bg-[#B8C6D9]" />
            </div>
            <p className="mx-auto max-w-xl text-[13px] font-medium text-[#2E415B]">
              Propositions adaptées à <strong>{selectedDomain}</strong> · <strong>{selectedProjectLabel}</strong>. Plus vous sélectionnez de spécialités, plus le classement IA est précis.
            </p>
          </div>

          <div className="rounded-[6px] border border-[#CFD9E6] bg-white p-5 sm:p-6 text-left space-y-5">
            {/* 4A. Domain Specialties & Research Axes */}
            {suggestedThemes.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                    1. Thématiques &amp; axes ({selectedDomain})
                  </span>
                  {selectedThemes.length > 0 && (
                    <span className="text-[11px] font-semibold text-[#2E8BC0]">
                      {selectedThemes.length} sélectionnée(s)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestedThemes.map((theme) => {
                    const active = selectedThemes.includes(theme);
                    return (
                      <button
                        key={theme}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTheme(theme)}
                        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                          active
                            ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                            : 'border-[#DCE3EC] bg-[#F8FAFC] text-[#21385C] hover:border-[#2E8BC0] hover:bg-white'
                        }`}
                      >
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-white/95" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 text-[#2E8BC0]" />
                        )}
                        {theme}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4B. Languages & Technical Stack */}
            <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                  2. Langages &amp; technologies
                </span>
                {selectedTechs.length > 0 && (
                  <span className="text-[11px] font-semibold text-[#2E8BC0]">
                    {selectedTechs.length} sélectionné(s)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestedTechs.map((tech) => {
                  const active = selectedTechs.includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleTech(tech)}
                      className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                        active
                          ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                          : 'border-[#DCE3EC] bg-[#F8FAFC] text-[#21385C] hover:border-[#2E8BC0] hover:bg-white'
                      }`}
                    >
                      {active ? (
                        <Check className="h-3.5 w-3.5 text-white/95" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      {tech}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4C. Optional 1-line idea for Neural Semantic Matching */}
            <div className="space-y-1.5 border-t border-[#E2E8F0] pt-4">
              <label htmlFor="wizard-custom-idea" className="text-xs font-bold uppercase tracking-wide text-[#21385C] block">
                3. Une idée ou précision (optionnel — FR / EN / العربية)
              </label>
              <input
                id="wizard-custom-idea"
                type="text"
                maxLength={300}
                value={customIdea}
                onChange={(e) => setCustomIdea(e.target.value)}
                placeholder="Ex. diagnostic médical par imagerie, détection d'intrusions IoT, plateforme e-learning..."
                className="input-field text-xs bg-[#F8FAFC] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#E2E8F0] pt-5">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRunMatching()}
                className="inline-flex items-center gap-2 rounded-[5px] bg-[#2E8BC0] px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2374A3] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {loading
                  ? 'Analyse IA en cours...'
                  : 'Afficher mes sujets PFE recommandés'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="rounded-[6px] border border-[#CFD9E6] bg-white p-6">
          <Spinner label="Classement intelligent des sujets PFE du département..." />
        </div>
      )}

      {/* STEP 5: Clean Results + Account Creation CTA */}
      {step === 5 && result && !loading && (
        <section className="space-y-5">
          {/* Compact Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3.5">
            <div className="space-y-1">
              <div className="font-heading text-sm font-bold text-[#21385C]">
                {result.items.length} sujet{result.items.length > 1 ? 's' : ''} PFE recommandé{result.items.length > 1 ? 's' : ''} pour votre profil
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                <Badge variant="navy">{selectedLevel}</Badge>
                <Badge variant="teal">{selectedProjectLabel}</Badge>
                <Badge variant="teal">{selectedDomain}</Badge>
                {[...selectedThemes, ...selectedTechs].slice(0, 5).map((item) => (
                  <Badge key={item} variant="neutral">
                    {item}
                  </Badge>
                ))}
                {selectedThemes.length + selectedTechs.length > 5 && (
                  <Badge variant="neutral">+{selectedThemes.length + selectedTechs.length - 5}</Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1 rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#21385C] hover:border-[#3D4D6B] hover:bg-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Modifier
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1 rounded-[5px] border border-[#CFD9E6] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E415B] hover:border-[#3D4D6B] hover:text-[#21385C]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Recommencer
              </button>
            </div>
          </div>

          {/* Clean Uncluttered Topic Cards */}
          {result.items.length === 0 ? (
            <div className="rounded-[6px] border border-[#CFD9E6] bg-white p-8 text-center">
              <p className="font-heading text-base font-bold text-[#21385C]">
                Aucun sujet exact trouvé pour cette combinaison
              </p>
              <p className="mt-1.5 text-xs font-medium text-[#2E415B]">
                Essayez d&apos;élargir votre domaine ou de consulter le catalogue complet.
              </p>
              <div className="mt-4 flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-[5px] bg-[#2E8BC0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2374A3]"
                >
                  Changer de domaine
                </button>
                <Link
                  to="/catalog"
                  className="rounded-[5px] border border-[#CFD9E6] bg-white px-4 py-2 text-xs font-semibold text-[#21385C] hover:border-[#3D4D6B]"
                >
                  Voir le catalogue
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {result.items.map((item: PublicTopicRecommendation, idx: number) => {
                const isExpanded = Boolean(expandedScores[idx]);
                const scoreColor =
                  item.match_score >= 70
                    ? 'text-emerald-700'
                    : item.match_score >= 45
                    ? 'text-[#1E75AD]'
                    : 'text-[#21385C]';

                return (
                  <article
                    key={`${item.code || item.title}-${idx}`}
                    className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={idx === 0 ? 'navy' : 'teal'}>#{idx + 1}</Badge>
                          {item.code && <Badge variant="neutral">{item.code}</Badge>}
                          <Badge variant="neutral">{item.domain}</Badge>
                          <Badge variant={item.accepting_applications ? 'green' : 'amber'}>
                            {item.accepting_applications ? 'Ouvert' : 'Complet'}
                          </Badge>
                        </div>
                        <h3 className="font-heading mt-2 text-[15.5px] font-bold leading-snug text-[#21385C]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-[#2E415B]">
                          Encadrant : <strong className="text-[#1E2D44]">{item.supervisor_name || 'Enseignant du département'}</strong>
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className={`font-heading text-2xl font-bold leading-none ${scoreColor}`}>
                          {item.match_score.toFixed(0)}%
                        </div>
                        <div className="mt-1 text-[10.5px] font-semibold text-[#2E415B]">
                          Compatibilité
                        </div>
                      </div>
                    </div>

                    {item.description && (
                      <p className="mt-3 line-clamp-2 text-[13px] font-medium leading-relaxed text-[#2E415B]">
                        {item.description}
                      </p>
                    )}

                    {/* Matched & Required Skills */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(item.matched_skills || []).slice(0, 5).map((sk) => (
                        <Badge key={`m-${sk}`} variant="green">
                          ✓ {sk}
                        </Badge>
                      ))}
                      {[...(item.required_skills || []), ...(item.required_technologies || [])]
                        .filter(
                          (sk) =>
                            !(item.matched_skills || []).some(
                              (m) => m.toLowerCase() === sk.toLowerCase()
                            )
                        )
                        .slice(0, 4)
                        .map((sk) => (
                          <Badge key={`r-${sk}`} variant="neutral">
                            {sk}
                          </Badge>
                        ))}
                    </div>

                    {/* Optional Expandable Score Breakdown */}
                    {isExpanded && item.score_breakdown && (
                      <div className="mt-4 grid gap-3 rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-2">
                        <ScoreBar label="Domaine académique" value={item.score_breakdown.domain} />
                        <ScoreBar label="Compétences" value={item.score_breakdown.skills} />
                        <ScoreBar label="Similarité sémantique" value={item.score_breakdown.semantic} />
                        <ScoreBar label="Profil & Recherche" value={item.score_breakdown.research_and_fit} />
                      </div>
                    )}

                    {/* Clean Footer Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                      {item.score_breakdown ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedScores((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E415B] hover:text-[#21385C]"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              Masquer le détail
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              Détail du score IA
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-[#2E415B]">
                          {item.match_reasons?.[0] || ''}
                        </span>
                      )}

                      {isAuthenticated ? (
                        <Link
                          to={`${dashboardPath}${buildTopicAuthQuery(item.code)}`}
                          className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#2E8BC0] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2374A3]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Postuler dans mon espace
                        </Link>
                      ) : (
                        <Link
                          to={`/register${buildTopicAuthQuery(item.code)}`}
                          className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#2E8BC0] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2374A3]"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Créer un compte pour choisir
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Clear Personalization CTA at the End */}
          <div className="rounded-[6px] border border-[#3D4D6B] bg-[#3D4D6B] p-6 text-center text-white shadow-sm">
            <h3 className="font-heading text-base font-bold text-white sm:text-lg">
              {isAuthenticated
                ? 'Vous souhaitez personnaliser encore plus vos critères ?'
                : 'Vous souhaitez personnaliser librement vos choix ?'}
            </h3>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-200 sm:text-[13px]">
              {isAuthenticated
                ? 'Passez en mode personnalisé pour saisir vos propres compétences, décrire votre idée en français, anglais ou arabe et affiner votre recherche.'
                : 'Créez un compte étudiant pour personnaliser vos compétences, décrire librement votre idée PFE, former votre groupe et postuler directement aux sujets.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {isAuthenticated ? (
                <>
                  {onSwitchToAdvanced && (
                    <button
                      type="button"
                      onClick={onSwitchToAdvanced}
                      className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#34A4DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2896D3]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Mode personnalisation avancée
                    </button>
                  )}
                  <Link
                    to={dashboardPath}
                    className="inline-flex items-center gap-1.5 rounded-[5px] border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Accéder à mon espace
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#34A4DF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2896D3]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Créer un compte étudiant
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-[5px] border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Se connecter
                  </Link>
                </>
              )}
              <Link
                to="/catalog"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 underline-offset-4 hover:text-white hover:underline px-2 py-2"
              >
                Voir tout le catalogue
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
