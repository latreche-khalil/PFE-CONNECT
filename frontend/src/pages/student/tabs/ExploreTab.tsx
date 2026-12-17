import React from 'react';
import { BookOpen, Eye, Lock, Send, Sparkles } from 'lucide-react';
import { Badge, Button, EmptyState } from '../../../components/ui';
import { PfeCalendarData, PhaseDeadlineBanner } from '../../../components/CampaignCalendarCard';
import { ProjectItem, ProjectTopicItem, ProfessorProfile } from '../../../types';

interface Props {
  topics: ProjectTopicItem[];
  professors: ProfessorProfile[];
  pfeCalendar: PfeCalendarData | null;
  topicPhaseClosed: boolean;
  hasActiveProject: boolean;
  supervisedProject: ProjectItem | null;
  recommendedOnly: boolean;
  recommendedTopics: ProjectTopicItem[];
  loadingRecTopics: boolean;
  topicDomainFilter: string;
  topicSkillFilter: string;
  topicLevelFilter: string;
  topicPage: number;
  TOPICS_PER_PAGE: number;
  teamState: any;
  onToggleRecommended: () => void;
  onDomainFilterChange: (v: string) => void;
  onSkillFilterChange: (v: string) => void;
  onLevelFilterChange: (v: string) => void;
  onPageChange: (p: number) => void;
  onResetFilters: () => void;
  onViewDetails: (tp: ProjectTopicItem) => void;
  onUseAsBasis: (tp: ProjectTopicItem) => void;
  onApplyTopic: (tp: ProjectTopicItem) => void;
  onSelectProfProfile: (prof: ProfessorProfile) => void;
  onNavigate: (tab: string) => void;
}

const extractCodeAndTitle = (tp: ProjectTopicItem) => {
  const m = tp.title.match(/^\[(projet-\d+)\]\s*(.*)$/i);
  if (m) return { code: (tp.code || m[1]).toLowerCase(), cleanTitle: m[2] };
  return { code: tp.code || `projet-${tp.id}`, cleanTitle: tp.title };
};

const extractTargetPills = (profileText: string): string[] => {
  const cleaned = profileText.replace(/^Destiné à\s*:\s*/i, '').replace(/\(.*?\)/g, '').trim();
  if (!cleaned) return ['tous les niveaux'];
  const parts = cleaned.split(/[,/]+/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
};

const formatTopicTeamLabel = (tp: ProjectTopicItem): string | null => {
  if (tp.min_team_size === undefined || tp.max_team_size === undefined) return null;
  if (tp.min_team_size === tp.max_team_size) return `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`;
  return `${tp.min_team_size}–${tp.max_team_size} étudiants`;
};

const getTopicSortOrder = (tp: ProjectTopicItem): number => {
  const codeStr = (tp.code || '').trim();
  const m = codeStr.match(/(\d+)$/) || tp.title.match(/^\[projet-(\d+)\]/i);
  return m ? Number(m[1]) : tp.id;
};

export const ExploreTab: React.FC<Props> = ({
  topics, professors, pfeCalendar, topicPhaseClosed, hasActiveProject, supervisedProject,
  recommendedOnly, recommendedTopics, loadingRecTopics,
  topicDomainFilter, topicSkillFilter, topicLevelFilter, topicPage, TOPICS_PER_PAGE,
  teamState, onToggleRecommended, onDomainFilterChange, onSkillFilterChange,
  onLevelFilterChange, onPageChange, onResetFilters, onViewDetails, onUseAsBasis,
  onApplyTopic, onSelectProfProfile, onNavigate,
}) => {
  const activeTopicsSource = recommendedOnly
    ? recommendedTopics
    : [...topics].sort((a, b) => getTopicSortOrder(a) - getTopicSortOrder(b) || a.id - b.id);

  const topicDomains = Array.from(new Set(topics.map((tp) => tp.domain))).sort();

  const filteredTopics = activeTopicsSource.filter((tp) => {
    if (topicDomainFilter) {
      const allDomains = tp.domains && tp.domains.length > 0 ? tp.domains : [tp.domain];
      if (!allDomains.includes(topicDomainFilter)) return false;
    }
    if (topicLevelFilter) {
      const profText = tp.preferred_student_profile.toLowerCase();
      if (topicLevelFilter === 'L3' && !profText.includes('licence')) return false;
      if (topicLevelFilter === 'M2' && !profText.includes('master')) return false;
    }
    if (topicSkillFilter) {
      const q = topicSkillFilter.toLowerCase().trim();
      const hay = [tp.code || '', tp.title, tp.description, tp.problem_statement || '', tp.professor_name, tp.preferred_student_profile,
        ...(tp.domains || [tp.domain]), ...tp.required_skills, ...(tp.preferred_skills || []),
        ...tp.required_technologies, ...(tp.keywords || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalTopicPages = Math.max(1, Math.ceil(filteredTopics.length / TOPICS_PER_PAGE));
  const safeTopicPage = Math.min(topicPage, totalTopicPages);
  const paginatedTopics = filteredTopics.slice((safeTopicPage - 1) * TOPICS_PER_PAGE, safeTopicPage * TOPICS_PER_PAGE);

  const pageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, safeTopicPage - 2);
    const end = Math.min(totalTopicPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  const Pagination = () => (
    <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white shadow-sm text-sm">
      <button disabled={safeTopicPage <= 1} onClick={() => onPageChange(Math.max(1, safeTopicPage - 1))}
        className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40">‹</button>
      {pageNumbers.map((num) => (
        <button key={num} onClick={() => onPageChange(num)}
          className={`border-l border-slate-200 px-3.5 py-1.5 font-medium transition-colors ${num === safeTopicPage ? 'bg-[#2E8BC0] text-white' : 'text-[#21385C] hover:bg-[#EBF5FB]'}`}>
          {num}
        </button>
      ))}
      <button disabled={safeTopicPage >= totalTopicPages} onClick={() => onPageChange(Math.min(totalTopicPages, safeTopicPage + 1))}
        className="border-l border-slate-200 px-3 py-1.5 text-[#21385C] hover:bg-[#EBF6FC] disabled:opacity-40">›</button>
    </div>
  );

  return (
    <div className="space-y-5">
      <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="project_selection" />

      {(supervisedProject || hasActiveProject || topicPhaseClosed) && (
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              {supervisedProject ? (
                <>
                  Vous disposez déjà d&apos;un projet PFE (<strong>« {supervisedProject.title} »</strong>) encadré par{' '}
                  <strong>{supervisedProject.supervisor_name}</strong> : le catalogue est en consultation uniquement.
                </>
              ) : topicPhaseClosed ? (
                'Phase de choix de sujet clôturée : le catalogue est en consultation uniquement.'
              ) : (
                <>
                  Vous avez déjà un projet PFE actif (<strong>« {teamState?.active_project_title || ''} »</strong>) : le catalogue est en consultation uniquement.
                </>
              )}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onNavigate(supervisedProject ? 'supervisor' : 'find-supervisor')}
          >
            {supervisedProject ? 'Mon suivi & soutenance' : 'Matching Encadrant IA'}
          </Button>
        </div>
      )}

      {/* Filters */}
      <div className="mx-auto max-w-5xl rounded-[6px] border border-[#D8DEE6] bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button size="sm" variant={recommendedOnly ? 'primary' : 'secondary'} disabled={loadingRecTopics}
            onClick={onToggleRecommended} className="w-full sm:w-auto">
            <Sparkles className="h-3.5 w-3.5" />
            {loadingRecTopics ? 'Calcul IA...' : recommendedOnly ? `Afficher tous les sujets (${topics.length})` : 'Recommandés IA pour mon profil'}
          </Button>
          <select aria-label="Filtrer par niveau" value={topicLevelFilter}
            onChange={(e) => { onLevelFilterChange(e.target.value); onPageChange(1); }}
            className="w-full sm:w-auto rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-[#34A4DF] focus:outline-none min-w-[180px]">
            <option value="">Tous les niveaux</option>
            <option value="L3">Licence 3 (SI / ISIL)</option>
            <option value="M2">Master 2 (toutes spécialités)</option>
          </select>
          <select aria-label="Filtrer par domaine" value={topicDomainFilter}
            onChange={(e) => { onDomainFilterChange(e.target.value); onPageChange(1); }}
            className="w-full sm:w-auto rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-[#34A4DF] focus:outline-none min-w-[200px]">
            <option value="">Tous les domaines ({topicDomains.length})</option>
            {topicDomains.map((dom) => <option key={dom} value={dom}>{dom}</option>)}
          </select>
          <input value={topicSkillFilter}
            onChange={(e) => { onSkillFilterChange(e.target.value); onPageChange(1); }}
            placeholder="Rechercher (mot-clé, compétence, enseignant)..."
            className="w-full sm:w-auto sm:flex-1 rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-[#34A4DF] focus:outline-none min-w-[220px]" />
          {(topicDomainFilter || topicSkillFilter || topicLevelFilter) && (
            <button type="button" onClick={onResetFilters}
              className="text-xs font-semibold text-[#1E75AD] hover:underline px-2">
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {totalTopicPages > 1 && <div className="flex justify-center"><Pagination /></div>}

      {filteredTopics.length === 0 ? (
        <EmptyState title="Aucun sujet ne correspond à vos filtres" description="Essayez de réinitialiser les critères de recherche." />
      ) : (
        <>
          {/* Mobile Card View (< md) */}
          <div className="space-y-3 md:hidden">
            {paginatedTopics.map((tp) => {
              const { code, cleanTitle } = extractCodeAndTitle(tp);
              const pills = extractTargetPills(tp.preferred_student_profile);
              const teamLabel = formatTopicTeamLabel(tp);
              const allTags = Array.from(new Set([...tp.required_skills, ...tp.required_technologies]));
              return (
                <div key={tp.id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block rounded bg-[#EBF6FC] border border-[#BFE4F7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#21385C]">
                      {code}
                    </span>
                    {tp.match_score !== undefined ? (
                      <Badge variant="green">Match {tp.match_score.toFixed(0)}%</Badge>
                    ) : (
                      <span className="text-[11px] font-medium text-[#21385C]">{tp.domain}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold leading-snug text-[#1E2D44]">{cleanTitle}</h4>
                  <div className="text-[11px] text-slate-600">
                    Proposé par :{' '}
                    <button
                      type="button"
                      onClick={() => {
                        const found = professors.find((p) => p.id === tp.professor_id);
                        if (found) onSelectProfProfile(found);
                      }}
                      className="font-semibold text-[#1E75AD] hover:underline"
                    >
                      {tp.professor_name}
                    </button>
                    {' · '}{pills.join(', ')}{teamLabel ? ` · Équipe ${teamLabel}` : ''}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 line-clamp-3">{tp.description}</p>
                  {allTags.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      <strong>Compétences :</strong> {allTags.slice(0, 6).join(' · ')}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] text-slate-500">
                      Places encadrant : <strong>{tp.professor_remaining_capacity}</strong>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => onViewDetails(tp)}>
                        <Eye className="h-3.5 w-3.5" /> Détails
                      </Button>
                      <Button
                        size="sm"
                        disabled={Boolean(supervisedProject) || hasActiveProject || topicPhaseClosed || tp.professor_remaining_capacity <= 0}
                        onClick={() => onApplyTopic(tp)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        {supervisedProject
                          ? 'Déjà encadré'
                          : topicPhaseClosed
                          ? 'Clôturé'
                          : hasActiveProject
                          ? 'Projet actif'
                          : tp.professor_remaining_capacity > 0
                          ? 'Demander'
                          : 'Plein'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block mx-auto max-w-5xl overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="w-28 border-r border-white/20 px-4 py-3 text-center text-sm font-bold">Code</th>
                  <th className="px-5 py-3 text-center text-sm font-bold">Informations du PFE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {paginatedTopics.map((tp, idx) => {
                  const { code, cleanTitle } = extractCodeAndTitle(tp);
                  const pills = extractTargetPills(tp.preferred_student_profile);
                  const extraDomains = (tp.domains || []).filter((d) => d.toLowerCase() !== tp.domain.toLowerCase());
                  const teamLabel = formatTopicTeamLabel(tp);
                  return (
                    <tr key={tp.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                      <td className="border-r border-slate-300 px-3 py-4 align-top text-center text-sm font-bold text-[#1E2D44] whitespace-nowrap">
                        {code}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <h4 className="text-[15px] font-semibold leading-snug text-[#21385C]">{cleanTitle}</h4>
                        <div className="mt-1 text-xs italic text-slate-600">
                          proposé par :{' '}
                          <button type="button"
                            onClick={() => { const found = professors.find((p) => p.id === tp.professor_id); if (found) onSelectProfProfile(found); }}
                            className="font-semibold text-[#1E75AD] hover:underline">
                            {tp.professor_name}
                          </button>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                          <span>
                            <span className="text-slate-400">Destiné à :</span>{' '}
                            <strong className="font-medium text-[#1E2D44]">{pills.join(', ')}</strong>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-semibold text-[#21385C]">{tp.domain}</span>
                          {extraDomains.length > 0 && (
                            <span className="text-slate-500">({extraDomains.join(', ')})</span>
                          )}
                          {teamLabel && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span>Équipe : {teamLabel}</span>
                            </>
                          )}
                          {tp.match_score !== undefined && (
                            <Badge variant="green">Match {tp.match_score.toFixed(0)}%</Badge>
                          )}
                        </div>
                        {(tp.match_reasons?.length || 0) > 0 && (
                          <div className="mt-1.5 space-y-1 rounded border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] text-emerald-950">
                            <div>{(tp.match_reasons || []).join(' · ')}</div>
                            {(tp.missing_skills?.length || 0) > 0 && (
                              <div className="text-amber-900">
                                <strong>À développer :</strong> {(tp.missing_skills || []).slice(0, 5).join(', ')}
                              </div>
                            )}
                          </div>
                        )}
                        <p className="mt-2.5 text-[13px] leading-relaxed text-slate-700">{tp.description}</p>
                        {(() => {
                          const allTags = Array.from(new Set([...tp.required_skills, ...tp.required_technologies]));
                          if (allTags.length === 0) return null;
                          return (
                            <div className="mt-2 text-xs text-slate-500">
                              <strong className="text-slate-600">Compétences :</strong>{' '}
                              {allTags.slice(0, 8).join(' · ')}
                              {allTags.length > 8 ? ` (+${allTags.length - 8})` : ''}
                            </div>
                          );
                        })()}
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 pt-3">
                          <span className="text-[11px] text-slate-500">
                            Capacité sujet : {tp.available_capacity} · Places libres encadrant :{' '}
                            <strong>{tp.professor_remaining_capacity}</strong>
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="secondary" onClick={() => onViewDetails(tp)}>
                              <Eye className="h-3.5 w-3.5" /> Détails
                            </Button>
                            <Button size="sm" variant="secondary"
                              disabled={Boolean(supervisedProject) || hasActiveProject || topicPhaseClosed}
                              onClick={() => onUseAsBasis(tp)}>
                              <BookOpen className="h-3.5 w-3.5" /> Utiliser comme base
                            </Button>
                            <Button size="sm"
                              disabled={Boolean(supervisedProject) || hasActiveProject || topicPhaseClosed || tp.professor_remaining_capacity <= 0}
                              onClick={() => onApplyTopic(tp)}>
                              <Send className="h-3.5 w-3.5" />
                              {supervisedProject
                                ? 'Déjà encadré'
                                : topicPhaseClosed
                                ? 'Phase clôturée'
                                : hasActiveProject
                                ? 'Projet déjà actif'
                                : tp.professor_remaining_capacity > 0
                                ? 'Demander ce sujet'
                                : 'Capacité pleine'}
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {totalTopicPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-1">
          <Pagination />
          <span className="text-xs text-slate-500">Page {safeTopicPage} / {totalTopicPages}</span>
        </div>
      )}
    </div>
  );
};
