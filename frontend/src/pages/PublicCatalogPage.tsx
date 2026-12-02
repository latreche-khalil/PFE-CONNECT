import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Eye,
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
import { t } from '../i18n/fr';
import { buildTopicAuthQuery, mergePublicContext } from '../utils/publicContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Spinner,
} from '../components/ui';
import {
  PublicCatalogResponse,
  PublicCatalogTopic,
  PublicMatchingOptions,
} from '../types';

const PAGE_SIZE = 20;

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

export const PublicCatalogPage: React.FC = () => {
  const { user } = useAuth();
  const [domains, setDomains] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [domainFilter, setDomainFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);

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

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const res = await api.get<PublicMatchingOptions>('/public/matching/options');
        if (active && res.data.academic_domains?.length) {
          setDomains(res.data.academic_domains);
        }
      } catch {
        // Silent fallback
      }
    };
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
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
      setErrorMsg(extractErrorMessage(err, 'Impossible de charger le catalogue des sujets PFE.'));
    } finally {
      setLoading(false);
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

  const handleReset = () => {
    setDomainFilter('');
    setLevelFilter('');
    setSearchInput('');
    setAppliedQuery('');
    setPage(1);
  };

  const totalPages = catalog?.total_pages || 1;
  const pageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Official University Portal Top Navbar */}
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
            <Link to="/catalog" className="font-semibold text-[#F5C518]">
              Sujets PFE
            </Link>
            <Link to="/matching" className="text-slate-100 hover:text-[#F5C518]">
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

      {/* Public Hero Banner */}
      <section className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 lg:px-6">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div>
              <span className="univ-pill">Accès Public Libre · Catalogue Officiel du Département</span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#374A67]">
                Sujets PFE Proposés ({catalog?.total ?? '...'})
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Consultez librement l&apos;ensemble des sujets de fin d&apos;études ouverts et testez le
                Matching IA sans inscription. La connexion est requise uniquement pour postuler à un
                sujet, former un groupe ou suivre votre projet.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/matching"
                className="inline-flex items-center gap-2 rounded-[4px] bg-[#1E6E43] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#165533]"
              >
                <Sparkles className="h-4 w-4" />
                Lancer le Matching IA
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#374A67]/40 bg-white px-4 py-2 text-xs font-semibold text-[#374A67] hover:bg-[#F0F4F8]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Se connecter pour postuler
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Public Catalog */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 lg:px-6">
        {errorMsg && (
          <AlertBanner type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />
        )}

        {/* Filter Bar */}
        <Card title="Rechercher et filtrer les sujets">
          <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="catalog-search" className="label-field">
                Mot-clé, compétence, code ou encadrant
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="catalog-search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Ex: projet-1, Python, Deep Learning, Odoo, Redjimi..."
                  className="input-field pl-9"
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="catalog-domain" className="label-field">
                Domaine académique
              </label>
              <select
                id="catalog-domain"
                value={domainFilter}
                onChange={(e) => {
                  setDomainFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="">Tous les domaines</option>
                {domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="catalog-level" className="label-field">
                Niveau LMD
              </label>
              <select
                id="catalog-level"
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="">Tous</option>
                <option value="L3">Licence 3</option>
                <option value="M2">Master 2</option>
              </select>
            </div>
            <div className="flex items-end gap-2 md:col-span-2">
              <Button type="submit" className="flex-1">
                Filtrer
              </Button>
              <Button type="button" variant="secondary" onClick={handleReset} aria-label="Réinitialiser">
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
        </Card>

        {/* Results Table */}
        {loading ? (
          <Card>
            <Spinner label="Chargement du catalogue officiel des sujets PFE..." />
          </Card>
        ) : !catalog || catalog.items.length === 0 ? (
          <Card>
            <EmptyState
              title="Aucun sujet trouvé pour ces critères"
              description="Essayez de modifier vos filtres ou de réinitialiser la recherche."
              action={
                <Button type="button" variant="secondary" size="sm" onClick={handleReset}>
                  Réinitialiser les filtres
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="univ-table-head text-white">
                    <th className="w-28 border-r border-white/20 px-4 py-3 text-center text-sm font-bold">
                      Code
                    </th>
                    <th className="px-5 py-3 text-center text-sm font-bold">
                      Informations du PFE
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {catalog.items.map((tp, idx) => {
                    const pills = extractTargetPills(tp.preferred_student_profile);
                    const extraDomains = (tp.domains || []).filter(
                      (d) => d.toLowerCase() !== tp.domain.toLowerCase()
                    );
                    const teamLabel = formatTeamLabel(tp);
                    const rowBg = idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white';
                    const allTags = Array.from(
                      new Set([...tp.required_skills, ...tp.required_technologies])
                    );
                    const shownTags = allTags.slice(0, 6);
                    const extraTags = allTags.length - shownTags.length;

                    return (
                      <tr key={`${tp.code || tp.title}-${idx}`} className={rowBg}>
                        <td className="border-r border-slate-300 px-3 py-4 align-top text-center text-sm font-bold text-[#223247] whitespace-nowrap">
                          {tp.code || `projet-${(page - 1) * PAGE_SIZE + idx + 1}`}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <h2 className="text-[15px] font-semibold leading-snug text-[#2C4B7C]">
                            {tp.title}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs italic text-slate-600">
                            <GraduationCap className="h-3.5 w-3.5 text-[#374A67]" />
                            <span>proposé par :</span>
                            <strong className="not-italic text-[#223247]">
                              {tp.supervisor_name || 'Enseignant du département'}
                            </strong>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                            <span>Destiné à :</span>
                            {pills.map((pl, pi) => (
                              <span key={pi} className="univ-pill">
                                {pl}
                              </span>
                            ))}
                            <Badge variant="navy">{tp.domain}</Badge>
                            {extraDomains.map((d) => (
                              <Badge key={d} variant="neutral">
                                {d}
                              </Badge>
                            ))}
                            {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                            <Badge variant={tp.accepting_applications ? 'green' : 'amber'}>
                              {tp.accepting_applications ? 'Ouvert' : 'Complet'}
                            </Badge>
                          </div>

                          <p className="mt-3 text-[13px] leading-relaxed text-slate-700">
                            {tp.description}
                          </p>

                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {shownTags.map((sk) => (
                              <Badge key={sk} variant="neutral">
                                {sk}
                              </Badge>
                            ))}
                            {extraTags > 0 && <Badge variant="neutral">+{extraTags} autres</Badge>}
                            {(tp.preferred_skills || []).slice(0, 2).map((ps) => (
                              <Badge key={`pref-${ps}`} variant="teal">
                                + {ps}
                              </Badge>
                            ))}
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 pt-3">
                            <span className="text-[11px] text-slate-500">
                              Difficulté : <strong>{tp.difficulty_level}</strong>
                              {(tp.expected_deliverables || []).length > 0 && (
                                <> · {(tp.expected_deliverables || []).length} livrables attendus</>
                              )}
                            </span>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setDetailTopic(tp)}
                              >
                                <Eye className="h-3.5 w-3.5" /> Détails
                              </Button>
                              {user ? (
                                <Link
                                  to={
                                    user.role === 'STUDENT'
                                      ? `/student${buildTopicAuthQuery(tp.code)}`
                                      : dashboardPath
                                  }
                                  onClick={() =>
                                    mergePublicContext({
                                      pendingTopicCode: tp.code || undefined,
                                      pendingTopicTitle: tp.title,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                  Ouvrir dans mon espace
                                </Link>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    mergePublicContext({
                                      academicDomain: domainFilter || tp.domain,
                                      academicLevel: levelFilter === 'L3' ? 'Licence 3' : levelFilter === 'M2' ? 'Master 2' : undefined,
                                      pendingTopicCode: tp.code || undefined,
                                      pendingTopicTitle: tp.title,
                                    });
                                    setAuthGateTopic(tp);
                                  }}
                                >
                                  <Lock className="h-3.5 w-3.5" /> Postuler (connexion requise)
                                </Button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#D8DEE6] bg-white px-4 py-3 text-xs">
                <span className="text-slate-600">
                  Page <strong>{catalog.page}</strong> sur <strong>{totalPages}</strong> ·{' '}
                  <strong>{catalog.total}</strong> sujets ouverts
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Précédent
                  </Button>
                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`rounded px-2.5 py-1 text-xs font-semibold ${
                        num === page
                          ? 'bg-[#0D6EFD] text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Suivant
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Public Topic Details Modal */}
      <Modal
        open={Boolean(detailTopic)}
        title="Fiche Détaillée du Sujet PFE"
        onClose={() => setDetailTopic(null)}
        maxWidth="max-w-3xl"
      >
        {detailTopic && (() => {
          const pills = extractTargetPills(detailTopic.preferred_student_profile);
          const extraDomains = (detailTopic.domains || []).filter(
            (d) => d.toLowerCase() !== detailTopic.domain.toLowerCase()
          );
          const teamLabel = formatTeamLabel(detailTopic);
          const prefSkills = detailTopic.preferred_skills || [];
          const keywords = detailTopic.keywords || [];
          const deliverables = detailTopic.expected_deliverables || [];
          const showProblem =
            Boolean(detailTopic.problem_statement?.trim()) &&
            detailTopic.problem_statement?.trim() !== detailTopic.description.trim();

          return (
            <div className="space-y-4 text-xs">
              <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  {detailTopic.code && <Badge variant="navy">{detailTopic.code}</Badge>}
                  <Badge variant="teal">{detailTopic.domain}</Badge>
                  {extraDomains.map((d) => (
                    <Badge key={d} variant="neutral">
                      {d}
                    </Badge>
                  ))}
                  {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                  {pills.map((pl, i) => (
                    <span key={i} className="univ-pill">
                      {pl}
                    </span>
                  ))}
                </div>
                <h3 className="text-base font-bold text-[#2C4B7C]">{detailTopic.title}</h3>
                <div className="mt-1.5 text-slate-600">
                  Encadrant : <strong>{detailTopic.supervisor_name}</strong>
                  {detailTopic.supervisor_specialization && (
                    <> · {detailTopic.supervisor_specialization}</>
                  )}
                </div>
              </div>

              {showProblem && (
                <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
                  <div className="mb-1 font-bold text-[#2C4B7C]">Problématique scientifique</div>
                  <p className="text-[13px] leading-relaxed text-slate-700">
                    {detailTopic.problem_statement}
                  </p>
                </div>
              )}

              <div className="rounded border border-[#D8DEE6] bg-white p-3.5">
                <div className="mb-1 font-bold text-[#374A67]">Description du PFE</div>
                <p className="text-[13px] leading-relaxed text-slate-700">{detailTopic.description}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="mb-1.5 font-bold text-[#374A67]">Compétences requises</div>
                  <div className="flex flex-wrap gap-1">
                    {detailTopic.required_skills.map((sk) => (
                      <Badge key={sk} variant="neutral">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="mb-1.5 font-bold text-[#374A67]">Technologies &amp; Outils</div>
                  <div className="flex flex-wrap gap-1">
                    {detailTopic.required_technologies.length > 0 ? (
                      detailTopic.required_technologies.map((tech) => (
                        <Badge key={tech} variant="teal">
                          {tech}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-slate-400">Libre selon la solution retenue</span>
                    )}
                  </div>
                </div>
              </div>

              {(prefSkills.length > 0 || keywords.length > 0) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {prefSkills.length > 0 && (
                    <div className="rounded border border-[#D8DEE6] bg-white p-3">
                      <div className="mb-1.5 font-bold text-[#374A67]">
                        Compétences appréciées (bonus)
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {prefSkills.map((sk) => (
                          <Badge key={sk} variant="teal">
                            + {sk}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {keywords.length > 0 && (
                    <div className="rounded border border-[#D8DEE6] bg-white p-3">
                      <div className="mb-1.5 font-bold text-[#374A67]">Mots-clés</div>
                      <div className="flex flex-wrap gap-1">
                        {keywords.map((kw) => (
                          <span
                            key={kw}
                            className="rounded border border-[#D8DEE6] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            #{kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {deliverables.length > 0 && (
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="mb-1.5 font-bold text-[#374A67]">Livrables attendus</div>
                  <ul className="grid gap-1 sm:grid-cols-2 text-slate-700">
                    {deliverables.map((deliv) => (
                      <li key={deliv} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2BA6E0]" />
                        <span>{deliv}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#D8DEE6] pt-3">
                <Button variant="secondary" onClick={() => setDetailTopic(null)}>
                  Fermer
                </Button>
                {user ? (
                  <Link
                    to={
                      user.role === 'STUDENT'
                        ? `/student${buildTopicAuthQuery(detailTopic.code)}`
                        : dashboardPath
                    }
                    onClick={() =>
                      mergePublicContext({
                        pendingTopicCode: detailTopic.code || undefined,
                        pendingTopicTitle: detailTopic.title,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                  >
                    Ouvrir dans mon espace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Button
                    onClick={() => {
                      const tp = detailTopic;
                      mergePublicContext({
                        academicDomain: domainFilter || tp.domain,
                        academicLevel: levelFilter === 'L3' ? 'Licence 3' : levelFilter === 'M2' ? 'Master 2' : undefined,
                        pendingTopicCode: tp.code || undefined,
                        pendingTopicTitle: tp.title,
                      });
                      setDetailTopic(null);
                      setAuthGateTopic(tp);
                    }}
                  >
                    <Lock className="h-3.5 w-3.5" /> Postuler à ce sujet
                  </Button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Auth Required Gate Modal */}
      <Modal
        open={Boolean(authGateTopic)}
        title="Connexion requise pour cette action"
        onClose={() => setAuthGateTopic(null)}
        maxWidth="max-w-lg"
      >
        {authGateTopic && (
          <div className="space-y-4 text-xs text-slate-700">
            <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
              <div className="mb-1 flex items-center gap-2 font-bold text-[#2C4B7C]">
                <Lock className="h-4 w-4 text-[#0D6EFD]" />
                Action réservée aux utilisateurs connectés
              </div>
              <p className="leading-relaxed text-slate-600">
                Vous pouvez consulter librement tous les sujets PFE et utiliser le Matching IA sans
                compte. Pour postuler au sujet{' '}
                <strong>
                  {authGateTopic.code ? `[${authGateTopic.code}] ` : ''}
                  {authGateTopic.title}
                </strong>
                , former votre groupe et suivre l&apos;encadrement, veuillez vous connecter ou créer
                votre compte universitaire.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setAuthGateTopic(null)}>
                Continuer la navigation
              </Button>
              <Link
                to={`/login${buildTopicAuthQuery(authGateTopic.code)}`}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#374A67]/40 bg-white px-4 py-2 text-xs font-semibold text-[#374A67] hover:bg-[#F0F4F8]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Se connecter
              </Link>
              <Link
                to={`/register${buildTopicAuthQuery(authGateTopic.code)}`}
                className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Créer un compte
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
