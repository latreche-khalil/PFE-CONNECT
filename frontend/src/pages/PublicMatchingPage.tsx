import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  GraduationCap,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n/fr';
import { PublicHeader } from '../components/PublicHeader';
import { buildTopicAuthQuery, mergePublicContext } from '../utils/publicContext';
import { AlertBanner, Badge, Button, Card, Spinner } from '../components/ui';
import {
  PublicDiscoveryResponse,
  PublicMatchingOptions,
  PublicTopicRecommendation,
} from '../types';
import { DISCOVERY_EXAMPLES, FALLBACK_OPTIONS } from './publicMatching/presets';
import { GuidedMatchingWizard } from './publicMatching/GuidedMatchingWizard';

export const PublicMatchingPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [engineMode, setEngineMode] = useState<'wizard' | 'discover'>(() =>
    user && searchParams.get('mode') === 'discover' ? 'discover' : 'wizard'
  );

  const resultsSectionRef = useRef<HTMLElement | null>(null);
  const [options, setOptions] = useState<PublicMatchingOptions>(FALLBACK_OPTIONS);

  // Authenticated Discovery Engine State
  const initialQueryParam = searchParams.get('q') || '';
  const [interestText, setInterestText] = useState(initialQueryParam);
  const [discLevel, setDiscLevel] = useState('');
  const [discSkillsText, setDiscSkillsText] = useState('');
  const [showDiscOptional, setShowDiscOptional] = useState(false);
  const [discoverResult, setDiscoverResult] = useState<PublicDiscoveryResponse | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  useEffect(() => {
    let active = true;
    api
      .get<PublicMatchingOptions>('/public/matching/options')
      .then((res) => {
        if (!active) return;
        const data = res.data;
        setOptions({
          academic_domains: data.academic_domains?.length
            ? data.academic_domains
            : FALLBACK_OPTIONS.academic_domains,
          academic_levels: data.academic_levels?.length
            ? data.academic_levels
            : FALLBACK_OPTIONS.academic_levels,
          skills: data.skills?.length ? data.skills : FALLBACK_OPTIONS.skills,
          research_interests: data.research_interests?.length
            ? data.research_interests
            : FALLBACK_OPTIONS.research_interests,
        });
      })
      .catch(() => {
        // Keep clean fallback options if API is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSwitchMode = (nextMode: 'wizard' | 'discover') => {
    setEngineMode(nextMode);
    setErrorMsg(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'discover') nextParams.set('mode', 'discover');
    else nextParams.delete('mode');
    setSearchParams(nextParams, { replace: true });
  };

  const handleResetDiscovery = () => {
    setInterestText('');
    setDiscLevel('');
    setDiscSkillsText('');
    setDiscoverResult(null);
    setErrorMsg(null);
  };

  const handleRunDiscovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = interestText.trim();
    if (cleaned.length < 3) {
      setErrorMsg('Décrivez brièvement vos centres d’intérêt (au moins 3 caractères).');
      return;
    }

    const parsedSkills = discSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await api.post<PublicDiscoveryResponse>('/public/matching/discover', {
        interest_text: cleaned,
        academic_level: discLevel || undefined,
        current_skills: parsedSkills,
        limit: 8,
      });
      setDiscoverResult(res.data);
      mergePublicContext({
        academicDomain: res.data.related_domains?.[0]?.domain,
        academicLevel: discLevel || undefined,
        skills: parsedSkills,
        researchInterests: res.data.detected_concepts.slice(0, 6),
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

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
      <PublicHeader active="matching" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:px-6">
        {!user ? (
          /* Guest Experience: Clean Centered 4-Step Wizard */
          <GuidedMatchingWizard isAuthenticated={false} dashboardPath={dashboardPath} />
        ) : (
          /* Authenticated Experience: Left Mode Sidebar + Clean Main Workspace */
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            {/* Left Sidebar Mode Selector */}
            <aside
              aria-label="Mode de recherche PFE"
              className="w-full shrink-0 space-y-3 lg:sticky lg:top-20 lg:w-72"
            >
              <div className="font-heading px-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#2E415B]">
                Mode de Matching IA
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'wizard'}
                  onClick={() => handleSwitchMode('wizard')}
                  className={`univ-card-hover flex items-start gap-3 rounded-[6px] border p-4 text-left ${
                    engineMode === 'wizard'
                      ? 'border-[#3D4D6B] bg-white shadow-[4px_4px_0px_0px_#3D4D6B]'
                      : 'border-[#CFD9E6] bg-white text-[#2E415B]'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                      engineMode === 'wizard'
                        ? 'bg-[#3D4D6B] text-white'
                        : 'bg-[#EBF6FC] text-[#2896D3]'
                    }`}
                  >
                    <Compass className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-[13.5px] font-bold text-[#21385C]">
                      Assistant guidé (4 étapes)
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium leading-snug text-[#2E415B]">
                      Niveau, type de projet, spécialité &amp; technologies
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'discover'}
                  onClick={() => handleSwitchMode('discover')}
                  className={`univ-card-hover flex items-start gap-3 rounded-[6px] border p-4 text-left ${
                    engineMode === 'discover'
                      ? 'border-[#3D4D6B] bg-white shadow-[4px_4px_0px_0px_#3D4D6B]'
                      : 'border-[#CFD9E6] bg-white text-[#2E415B]'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                      engineMode === 'discover'
                        ? 'bg-[#3D4D6B] text-white'
                        : 'bg-[#EBF6FC] text-[#2896D3]'
                    }`}
                  >
                    <Lightbulb className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-[13.5px] font-bold text-[#21385C]">
                      Je ne sais pas quoi choisir
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium leading-snug text-[#2E415B]">
                      Discovery Engine · Décrivez vos envies (FR / EN / العربية)
                    </div>
                  </div>
                </button>
              </div>
            </aside>

            {/* Right Main Content Area */}
            <div className="min-w-0 flex-1 space-y-6">
              {engineMode === 'wizard' ? (
                <GuidedMatchingWizard
                  isAuthenticated={true}
                  dashboardPath={dashboardPath}
                  onSwitchToAdvanced={() => handleSwitchMode('discover')}
                />
              ) : (
                <>
                  <Card
                    title="Décrivez librement ce qui vous intéresse"
                    subtitle="Écrivez en français, anglais ou arabe — l'IA identifie vos domaines, sujets disponibles et compétences à acquérir."
                    actions={
                      <Button type="button" variant="ghost" size="sm" onClick={handleResetDiscovery}>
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
                          Vos intérêts de recherche ou thèmes qui vous attirent <span className="text-red-600">*</span>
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
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3D4D6B]">
                            <Zap className="h-3 w-3 text-[#34A4DF]" /> Essayer un exemple :
                          </span>
                          {DISCOVERY_EXAMPLES.map((ex) => (
                            <button
                              key={ex.label}
                              type="button"
                              onClick={() => setInterestText(ex.text)}
                              className="rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#21385C] hover:border-[#3D4D6B] hover:bg-[#EBF6FC]"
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
                          className="flex w-full items-center justify-between text-xs font-semibold text-[#3D4D6B]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#34A4DF]" />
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
                                placeholder="Ex: Python, SQL, React"
                                className="input-field"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] font-medium text-[#2E415B]">
                          Distinction claire entre sujets réels du département et pistes exploratoires.
                        </span>
                        <Button type="submit" disabled={submitting} className="w-full sm:w-auto px-6">
                          <Lightbulb className="h-4 w-4" />
                          {submitting ? 'Découverte en cours...' : 'Découvrir mes pistes & sujets'}
                        </Button>
                      </div>
                    </form>
                  </Card>

                  {/* Discovery Engine Results */}
                  <section ref={resultsSectionRef} aria-live="polite" className="space-y-5">
                    {submitting && (
                      <Card>
                        <Spinner label="Analyse sémantique multilingue et recherche dans le catalogue académique..." />
                      </Card>
                    )}

                    {!submitting && discoverResult && (
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFE4F7] bg-[#EBF6FC] px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Lightbulb className="h-5 w-5 shrink-0 text-[#1E75AD]" />
                            <div>
                              <div className="font-heading text-sm font-bold text-[#21385C]">
                                {discoverResult.available_topics.length} sujet(s) réel(s) disponible(s) &amp;{' '}
                                {discoverResult.exploratory_directions.length} piste(s) exploratoire(s)
                              </div>
                              <div className="text-xs font-medium text-[#2E415B]">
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
                                <div className="mb-1.5 text-[11px] font-bold text-[#21385C]">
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
                                    <h3 className="text-xs font-bold text-[#21385C]">{dom.domain}</h3>
                                    <Badge variant={dom.available_topics_count > 0 ? 'green' : 'neutral'}>
                                      {dom.available_topics_count} sujet(s)
                                    </Badge>
                                  </div>
                                  <div className="mt-1 text-[11px] text-[#2E415B]">
                                    Pertinence : <strong>{dom.relevance_pct.toFixed(0)}%</strong>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </Card>
                        </div>

                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-heading text-base font-bold text-[#21385C]">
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
                                  className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-4"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-4">
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant={idx === 0 ? 'teal' : 'navy'}>#{idx + 1}</Badge>
                                        {item.code && <Badge variant="navy">{item.code}</Badge>}
                                        <h4 className="font-heading text-base font-bold text-[#21385C]">{item.title}</h4>
                                        <Badge variant="green">Disponible dans le département</Badge>
                                      </div>
                                      <p className="mt-1 text-xs font-medium text-[#2E415B]">
                                        {item.domain} · Encadrant : {item.supervisor_name || 'Enseignant du département'}
                                      </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className="font-heading text-2xl font-bold text-[#1E75AD]">
                                        {item.match_score.toFixed(0)}%
                                      </div>
                                      <div className="text-[11px] font-medium text-[#2E415B]">Compatibilité</div>
                                    </div>
                                  </div>

                                  <p className="mt-3 text-xs leading-relaxed text-[#2E415B]">
                                    {item.problem_statement || item.description}
                                  </p>

                                  <div className="mt-3 grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
                                    <div>
                                      <div className="text-xs font-semibold text-[#21385C]">Pourquoi cette recommandation ?</div>
                                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#2E415B]">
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
                                    <span className="inline-flex items-center gap-1.5 text-xs text-[#2E415B]">
                                      <GraduationCap className="h-4 w-4 text-[#3D4D6B]" />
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
                                      className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#3D4D6B] px-3.5 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#24344D]"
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
                          <div className="space-y-3 rounded-[6px] border border-dashed border-amber-300 bg-amber-50/40 p-4 sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="font-heading text-sm font-bold text-[#21385C]">
                                  Pistes exploratoires à proposer ({discoverResult.exploratory_directions.length})
                                </h3>
                                <p className="text-xs text-[#2E415B]">
                                  Idées générées à partir de vos intérêts — vous pouvez les soumettre comme projet personnel.
                                </p>
                              </div>
                              <Badge variant="amber">Non encore proposées par un encadrant</Badge>
                            </div>

                            <div className="grid gap-3 md:grid-cols-3">
                              {discoverResult.exploratory_directions.map((dir, idx) => (
                                <div
                                  key={`${dir.direction_title}-${idx}`}
                                  className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-amber-200 bg-white p-3.5"
                                >
                                  <div className="space-y-1.5">
                                    <Badge variant="neutral">{dir.research_domain}</Badge>
                                    <h4 className="font-heading text-xs font-bold text-[#21385C]">{dir.direction_title}</h4>
                                    <p className="text-[11px] leading-relaxed text-[#2E415B]">{dir.rationale}</p>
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
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E75AD] hover:underline"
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
                  </section>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="bg-[#3D4D6B] py-4 text-center text-xs text-slate-100">
        {t.appName} — {t.departmentDefault} · Université 20 Août 1955 Skikda
      </footer>
    </div>
  );
};
