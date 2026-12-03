import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lock,
  LogIn,
  RotateCcw,
  Search,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { buildTopicAuthQuery, mergePublicContext } from '../utils/publicContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  ScoreBar,
  Spinner,
  UniversityLogo,
} from '../components/ui';
import {
  PublicCatalogResponse,
  PublicCatalogTopic,
  PublicMatchingOptions,
  PublicTopicMatchResponse,
  PublicTopicRecommendation,
} from '../types';

const PAGE_SIZE = 12;

const extractTargetPills = (profileText: string): string[] => {
  const cleaned = (profileText || '')
    .replace(/^Destiné à\s*:\s*/i, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  if (!cleaned) return ['tous les niveaux'];
  const parts = cleaned
    .split(/[,/\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
};

const formatTeamLabel = (tp: PublicCatalogTopic): string | null => {
  if (tp.min_team_size === undefined || tp.max_team_size === undefined) return null;
  if (tp.min_team_size === tp.max_team_size) {
    return `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`;
  }
  return `${tp.min_team_size}–${tp.max_team_size} étudiants`;
};

export const PublicExplorePage: React.FC = () => {
  const { user } = useAuth();
  
  // Catalog State
  const [domains, setDomains] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  
  // Catalog Filters
  const [domainFilter, setDomainFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  
  // Matching State
  const [options, setOptions] = useState<PublicMatchingOptions | null>(null);
  const [academicDomain, setAcademicDomain] = useState('Intelligence Artificielle');
  const [academicLevel, setAcademicLevel] = useState('Master 2');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [matchResult, setMatchResult] = useState<PublicTopicMatchResponse | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  
  // Modals
  const [detailTopic, setDetailTopic] = useState<PublicCatalogTopic | null>(null);
  const [authGateTopic, setAuthGateTopic] = useState<PublicCatalogTopic | null>(null);

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  // Load options and domains
  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const res = await api.get<PublicMatchingOptions>('/public/matching/options');
        if (active) {
          setOptions(res.data);
          if (res.data.academic_domains?.length) {
            setDomains(res.data.academic_domains);
            setAcademicDomain(res.data.academic_domains[0]);
          }
          if (res.data.academic_levels?.length) {
            setAcademicLevel(res.data.academic_levels[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load options:', err);
        // Set fallback domains
        setDomains([
          'Intelligence Artificielle',
          'Génie Logiciel',
          'Cybersécurité',
          'Réseaux',
          'Systèmes d\'Information'
        ]);
      }
    };
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  // Fetch catalog
  const fetchCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const params: Record<string, string | number> = {
        page,
        page_size: PAGE_SIZE,
      };
      if (domainFilter) params.domain = domainFilter;
      if (levelFilter) params.level = levelFilter;
      if (appliedQuery.trim()) params.q = appliedQuery.trim();
      const res = await api.get<PublicCatalogResponse>('/public/matching/catalog', { params });
      setCatalog(res.data);
    } catch (err) {
      setCatalogError(extractErrorMessage(err, 'Impossible de charger le catalogue.'));
    } finally {
      setCatalogLoading(false);
    }
  }, [page, domainFilter, levelFilter, appliedQuery]);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput);
  };

  const handleResetCatalog = () => {
    setDomainFilter('');
    setLevelFilter('');
    setSearchInput('');
    setAppliedQuery('');
    setPage(1);
  };

  // Matching submission
  const handleMatchingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMatchError(null);
    setMatchResult(null);

    try {
      const payload = {
        academic_domain: academicDomain,
        academic_level: academicLevel,
        technical_skills: selectedSkills,
        description: description.trim(),
      };
      const res = await api.post<PublicTopicMatchResponse>('/public/matching/recommend', payload);
      setMatchResult(res.data);
      
      // Scroll to results
      setTimeout(() => {
        document.getElementById('matching-results')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err) {
      setMatchError(extractErrorMessage(err, 'Erreur lors du matching.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetMatching = () => {
    if (options?.academic_domains?.[0]) setAcademicDomain(options.academic_domains[0]);
    if (options?.academic_levels?.[0]) setAcademicLevel(options.academic_levels[0]);
    setSelectedSkills([]);
    setCustomSkillInput('');
    setDescription('');
    setMatchResult(null);
    setMatchError(null);
  };

  const handleAddSkill = () => {
    const skill = customSkillInput.trim();
    if (skill && !selectedSkills.includes(skill)) {
      setSelectedSkills([...selectedSkills, skill]);
      setCustomSkillInput('');
    }
  };

  const totalPages = catalog?.total_pages || 1;

  // Don't show loading forever
  if (catalogLoading && !catalog) {
    return (
      <div className="min-h-screen bg-[#F4F7FA]">
        <header className="border-b border-[#D8DEE6] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-4">
            <Link to="/" className="flex items-center gap-3">
              <UniversityLogo size="nav" variant="rounded" />
              <div>
                <div className="text-base font-bold text-[#1E3A5F]">PFE CONNECT</div>
                <div className="text-xs text-gray-500">Exploration & Matching</div>
              </div>
            </Link>
          </div>
        </header>
        <div className="flex items-center justify-center py-20">
          <Spinner label="Chargement de la plateforme..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA]">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[#D8DEE6] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3">
              <UniversityLogo size="nav" variant="rounded" />
              <div>
                <div className="text-base font-bold text-[#1E3A5F]">PFE CONNECT</div>
                <div className="text-xs text-gray-500">Exploration & Matching</div>
              </div>
            </Link>

            <div className="flex items-center gap-3">
              {user ? (
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#162D4B]"
                >
                  Mon Espace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <UserPlus className="h-4 w-4" />
                    S'inscrire
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#162D4B]"
                  >
                    <LogIn className="h-4 w-4" />
                    Se connecter
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Page Title */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-[#1E3A5F] mb-2">
            Découverte de Sujets & Matching IA
          </h1>
          <p className="text-gray-600 mb-4">
            Explorez le catalogue ou utilisez notre moteur de recommandation intelligent
          </p>
          {!user && (
            <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 text-sm">
              <span className="text-blue-800">
                💡 Explorez gratuitement. Pour candidater, 
                <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-900 mx-1">
                  connectez-vous
                </Link>
                ou
                <Link to="/register" className="font-semibold text-blue-700 hover:text-blue-900 mx-1">
                  inscrivez-vous
                </Link>
              </span>
            </div>
          )}
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left Column: Catalog */}
          <div className="space-y-6">
            <Card>
              <div className="flex items-center gap-3 mb-6">
                <div className="rounded-lg bg-blue-50 p-2.5">
                  <BookOpen className="h-6 w-6 text-[#0D6EFD]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#223247]">Catalogue des Sujets</h2>
                  <p className="text-sm text-gray-600">Parcourir tous les sujets disponibles</p>
                </div>
              </div>

              {/* Catalog Filters */}
              <form onSubmit={handleSearchSubmit} className="space-y-4 mb-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Domaine</label>
                    <select
                      value={domainFilter}
                      onChange={(e) => setDomainFilter(e.target.value)}
                      className="input-field"
                    >
                      <option value="">Tous les domaines</option>
                      {domains.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Niveau</label>
                    <select
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                      className="input-field"
                    >
                      <option value="">Tous les niveaux</option>
                      <option value="L3">Licence 3</option>
                      <option value="M2">Master 2</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label-field">Recherche</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Mots-clés, technologies..."
                      className="input-field flex-1"
                    />
                    <Button type="submit" size="sm">
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={handleResetCatalog}>
                    <RotateCcw className="h-4 w-4" />
                    Réinitialiser
                  </Button>
                </div>
              </form>

              {catalogError && <AlertBanner variant="error" message={catalogError} />}

              {/* Catalog Results */}
              {catalogLoading ? (
                <div className="py-12 text-center">
                  <Spinner label="Chargement..." />
                </div>
              ) : catalog?.topics && catalog.topics.length > 0 ? (
                <div className="space-y-4">
                  <div className="text-sm text-gray-600 mb-4">
                    {catalog.total_topics} sujet{catalog.total_topics > 1 ? 's' : ''} trouvé{catalog.total_topics > 1 ? 's' : ''}
                  </div>
                  
                  {catalog.topics.map((topic) => (
                    <div
                      key={topic.id}
                      className="rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => setDetailTopic(topic)}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="font-semibold text-[#223247] leading-tight">
                          {topic.title}
                        </h3>
                        <Badge variant="navy" size="sm">
                          {topic.academic_level || 'M2'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                        {topic.description}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="blue" size="xs">{topic.academic_domain}</Badge>
                          {formatTeamLabel(topic) && (
                            <Badge variant="gray" size="xs">
                              <GraduationCap className="h-3 w-3" />
                              {formatTeamLabel(topic)}
                            </Badge>
                          )}
                        </div>
                        {!user && (
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Lock className="h-3 w-3" />
                            Connexion requise
                          </span>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex justify-center gap-2 pt-4">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                      >
                        Précédent
                      </Button>
                      <span className="px-4 py-2 text-sm text-gray-600">
                        Page {page} / {totalPages}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={page === totalPages}
                        onClick={() => setPage(page + 1)}
                      >
                        Suivant
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={BookOpen}
                  message="Aucun sujet trouvé"
                  description="Essayez de modifier les filtres"
                />
              )}
            </Card>
          </div>

          {/* Right Column: Matching */}
          <div className="space-y-6">
            <Card>
              <div className="flex items-center gap-3 mb-6">
                <div className="rounded-lg bg-purple-50 p-2.5">
                  <Sparkles className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#223247]">Matching IA</h2>
                  <p className="text-sm text-gray-600">Recommandations personnalisées</p>
                </div>
              </div>

              {matchError && <AlertBanner variant="error" message={matchError} className="mb-4" />}

              <form onSubmit={handleMatchingSubmit} className="space-y-4">
                <div>
                  <label className="label-field">Domaine académique</label>
                  <select
                    value={academicDomain}
                    onChange={(e) => setAcademicDomain(e.target.value)}
                    className="input-field"
                    required
                  >
                    {(options?.academic_domains || domains).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-field">Niveau académique</label>
                  <select
                    value={academicLevel}
                    onChange={(e) => setAcademicLevel(e.target.value)}
                    className="input-field"
                    required
                  >
                    {(options?.academic_levels || ['Licence 3', 'Master 2']).map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-field">Compétences techniques</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={customSkillInput}
                      onChange={(e) => setCustomSkillInput(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                      placeholder="Ex: Python, React..."
                      className="input-field flex-1"
                    />
                    <Button type="button" size="sm" onClick={handleAddSkill}>
                      Ajouter
                    </Button>
                  </div>
                  {selectedSkills.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedSkills.map((skill, idx) => (
                        <Badge
                          key={idx}
                          variant="blue"
                          size="sm"
                          className="cursor-pointer"
                          onClick={() => setSelectedSkills(selectedSkills.filter((_, i) => i !== idx))}
                        >
                          {skill} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="label-field">Description (optionnel)</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez vos centres d'intérêt..."
                    rows={3}
                    className="input-field resize-none"
                  />
                </div>

                <div className="flex gap-2">
                  <Button type="submit" disabled={submitting || selectedSkills.length === 0} className="flex-1">
                    {submitting ? (
                      <>
                        <Spinner className="h-4 w-4" />
                        Analyse en cours...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Lancer le Matching
                      </>
                    )}
                  </Button>
                  <Button type="button" variant="secondary" onClick={handleResetMatching}>
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                </div>
                
                {!user && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
                    <div className="flex items-start gap-2">
                      <Sparkles className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-800">
                        Le matching IA est <strong>gratuit et sans inscription</strong>. 
                        Pour candidater sur un sujet, vous devrez créer un compte.
                      </p>
                    </div>
                  </div>
                )}
              </form>
            </Card>

            {/* Matching Results */}
            {matchResult && matchResult.recommendations && matchResult.recommendations.length > 0 && (
              <Card id="matching-results">
                <div className="mb-4">
                  <h3 className="text-lg font-bold text-[#223247] mb-1">
                    🎯 Résultats du Matching ({matchResult.recommendations?.length || 0})
                  </h3>
                  <p className="text-sm text-gray-600">
                    Sujets recommandés selon votre profil
                  </p>
                </div>
                <div className="space-y-3">
                  {matchResult.recommendations?.map((rec, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => setDetailTopic(rec.topic)}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h4 className="font-semibold text-[#223247] text-sm leading-tight flex-1">
                          {rec.topic.title}
                        </h4>
                        <Badge variant={rec.total_score >= 70 ? 'green' : rec.total_score >= 50 ? 'amber' : 'gray'} size="sm">
                          {rec.total_score}%
                        </Badge>
                      </div>
                      <ScoreBar score={rec.total_score} className="mb-3" />
                      <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                        {rec.topic.description}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="blue" size="xs">{rec.topic.academic_domain}</Badge>
                          {rec.explanation && (
                            <span className="text-xs text-gray-500 italic">{rec.explanation}</span>
                          )}
                        </div>
                        {!user && (
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Lock className="h-3 w-3" />
                            Connexion requise
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                
                {!user && (
                  <div className="mt-4 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 p-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-blue-900 mb-2">
                          Prêt à candidater sur ces sujets ?
                        </p>
                        <p className="text-xs text-blue-700 mb-3">
                          Créez votre compte pour soumettre votre candidature, former une équipe et démarrer votre projet.
                        </p>
                        <div className="flex gap-2">
                          <Link
                            to="/register"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#0D6EFD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B5ED7]"
                          >
                            <UserPlus className="h-4 w-4" />
                            Créer un compte
                          </Link>
                          <Link
                            to="/login"
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            <LogIn className="h-4 w-4" />
                            Se connecter
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            )}
            {!user && (
              <div className="rounded-lg bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 border-2 border-blue-200 p-6 text-center">
                <div className="inline-flex items-center justify-center rounded-full bg-white p-3 mb-4">
                  <Lock className="h-6 w-6 text-blue-600" />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">
                  Connectez-vous pour candidater
                </h4>
                <p className="text-sm text-gray-600 mb-4">
                  Pour soumettre votre candidature sur un sujet et démarrer votre projet, 
                  vous devez créer un compte étudiant.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B5ED7] shadow-md"
                  >
                    <UserPlus className="h-4 w-4" />
                    Créer un compte gratuit
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <LogIn className="h-4 w-4" />
                    J'ai déjà un compte
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {detailTopic && (
        <Modal
          isOpen={!!detailTopic}
          onClose={() => setDetailTopic(null)}
          title={detailTopic.title}
          size="xl"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="navy">{detailTopic.academic_level || 'M2'}</Badge>
              <Badge variant="blue">{detailTopic.academic_domain}</Badge>
              {formatTeamLabel(detailTopic) && (
                <Badge variant="gray">
                  <GraduationCap className="h-3 w-3" />
                  {formatTeamLabel(detailTopic)}
                </Badge>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-sm text-gray-700 mb-2">Description</h4>
              <p className="text-sm text-gray-600 leading-relaxed">{detailTopic.description}</p>
            </div>

            {detailTopic.required_skills && (
              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">Compétences requises</h4>
                <div className="flex flex-wrap gap-2">
                  {detailTopic.required_skills.split(',').map((skill, idx) => (
                    <Badge key={idx} variant="blue" size="sm">{skill.trim()}</Badge>
                  ))}
                </div>
              </div>
            )}

            {detailTopic.required_technologies && (
              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">Technologies</h4>
                <div className="flex flex-wrap gap-2">
                  {detailTopic.required_technologies.split(',').map((tech, idx) => (
                    <Badge key={idx} variant="green" size="sm">{tech.trim()}</Badge>
                  ))}
                </div>
              </div>
            )}

            {!user ? (
              <div className="rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-300 p-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-blue-100 p-2">
                    <Lock className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-blue-900 mb-2">
                      🎓 Créez votre compte pour candidater
                    </p>
                    <p className="text-xs text-blue-700 mb-3">
                      L'exploration est gratuite et sans inscription. Pour soumettre votre candidature 
                      et rejoindre ce projet, vous devez créer un compte étudiant.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Link 
                        to="/register" 
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0D6EFD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B5ED7]"
                        onClick={() => setDetailTopic(null)}
                      >
                        <UserPlus className="h-4 w-4" />
                        S'inscrire maintenant
                      </Link>
                      <Link 
                        to="/login" 
                        className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        onClick={() => setDetailTopic(null)}
                      >
                        <LogIn className="h-4 w-4" />
                        Se connecter
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-green-50 border border-green-200 p-4">
                <div className="flex items-center gap-2 text-green-800">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="text-sm font-semibold">
                    Vous êtes connecté ! Utilisez votre tableau de bord pour candidater.
                  </span>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
