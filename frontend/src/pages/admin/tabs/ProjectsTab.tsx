import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderKanban,
  Inbox,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { cleanDisplayName } from '../../../utils/format';
import { CampaignPhasesState, ProjectItem, ProjectTopicItem } from '../../../types';

interface Props {
  projects: ProjectItem[];
  topics: ProjectTopicItem[];
  requests: any[];
  adminTeams: any[];
  students: any[];
  campaignPhases: CampaignPhasesState;
  showAllProjects: boolean;
  showAllTeams: boolean;
  showAllRequests: boolean;
  teamAddStudentByTeam: Record<number, number>;
  onShowAllProjects: () => void;
  onShowAllTeams: () => void;
  onShowAllRequests: () => void;
  onToggleDefense: (p: ProjectItem) => void;
  onArchiveProject: (p: ProjectItem) => void;
  onEditProject: (p: ProjectItem) => void;
  onEditTopic: (tp: ProjectTopicItem) => void;
  onDeleteTopic: (tp: ProjectTopicItem) => void;
  onRemoveMember: (teamId: number, studentId: number) => void;
  onAddMember: (teamId: number) => void;
  onTeamStudentSelect: (teamId: number, studentId: number) => void;
  onOpenImport: () => void;
  onShowProjectModal: () => void;
  onDownloadCsv: (path: string, filename: string) => void;
  mode?: 'all' | 'projects_groups' | 'topics';
}

type ProjectsSection = 'projects' | 'topics' | 'teams' | 'requests';

const PAGE_SIZE = 20;
const TEAM_PAGE_SIZE = 12;

export const ProjectsTab: React.FC<Props> = ({
  projects,
  topics,
  requests,
  adminTeams,
  students,
  campaignPhases,
  teamAddStudentByTeam,
  onToggleDefense,
  onArchiveProject,
  onEditProject,
  onEditTopic,
  onDeleteTopic,
  onRemoveMember,
  onAddMember,
  onTeamStudentSelect,
  onOpenImport,
  onShowProjectModal,
  onDownloadCsv,
  mode = 'all',
}) => {
  const navigate = useNavigate();
  const showTeamsTab = campaignPhases.team_formation_open || adminTeams.length > 0;

  const [activeSection, setActiveSection] = useState<ProjectsSection>(
    mode === 'topics' ? 'topics' : 'projects'
  );
  const effectiveSection: ProjectsSection =
    mode === 'topics'
      ? 'topics'
      : mode === 'projects_groups' && activeSection === 'topics'
      ? 'projects'
      : activeSection;

  // Section-specific search & filter controls
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('ALL');
  const [projectEligibilityFilter, setProjectEligibilityFilter] = useState<'ALL' | 'ELIGIBLE' | 'NOT_ELIGIBLE'>('ALL');
  const [projectPage, setProjectPage] = useState(1);

  const [topicSearch, setTopicSearch] = useState('');
  const [topicStatusFilter, setTopicStatusFilter] = useState<'ALL' | 'OPEN' | 'FILLED' | 'CLOSED'>('ALL');
  const [topicDomainFilter, setTopicDomainFilter] = useState('ALL');
  const [topicPage, setTopicPage] = useState(1);

  const [teamSearch, setTeamSearch] = useState('');
  const [teamStatusFilter, setTeamStatusFilter] = useState<'ALL' | 'FULL' | 'OPEN'>('ALL');
  const [teamPage, setTeamPage] = useState(1);

  const [requestSearch, setRequestSearch] = useState('');
  const [requestStatusFilter, setRequestStatusFilter] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED'>('ALL');
  const [requestPage, setRequestPage] = useState(1);

  useEffect(() => {
    setProjectPage(1);
  }, [projectSearch, projectStatusFilter, projectEligibilityFilter]);

  useEffect(() => {
    setTopicPage(1);
  }, [topicSearch, topicStatusFilter, topicDomainFilter]);

  useEffect(() => {
    setTeamPage(1);
  }, [teamSearch, teamStatusFilter]);

  useEffect(() => {
    setRequestPage(1);
  }, [requestSearch, requestStatusFilter]);

  const projectStatusOptions = useMemo(
    () => Array.from(new Set(projects.map((p) => p.status).filter(Boolean))),
    [projects]
  );

  const topicDomainOptions = useMemo(
    () =>
      Array.from(new Set(topics.map((tp) => (tp.domain || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      ),
    [topics]
  );

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesSearch =
        !q ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.student_name || '').toLowerCase().includes(q) ||
        (p.supervisor_name || '').toLowerCase().includes(q) ||
        (p.domain || '').toLowerCase().includes(q);
      const matchesStatus = projectStatusFilter === 'ALL' || p.status === projectStatusFilter;
      const matchesElig =
        projectEligibilityFilter === 'ALL' ||
        (projectEligibilityFilter === 'ELIGIBLE' ? Boolean(p.defense_eligible) : !p.defense_eligible);
      return matchesSearch && matchesStatus && matchesElig;
    });
  }, [projects, projectSearch, projectStatusFilter, projectEligibilityFilter]);

  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return topics.filter((tp) => {
      const matchesSearch =
        !q ||
        (tp.code || '').toLowerCase().includes(q) ||
        tp.title.toLowerCase().includes(q) ||
        tp.domain.toLowerCase().includes(q) ||
        (tp.professor_name || '').toLowerCase().includes(q);
      const matchesStatus = topicStatusFilter === 'ALL' || tp.status === topicStatusFilter;
      const matchesDomain = topicDomainFilter === 'ALL' || tp.domain === topicDomainFilter;
      return matchesSearch && matchesStatus && matchesDomain;
    });
  }, [topics, topicSearch, topicStatusFilter, topicDomainFilter]);

  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return adminTeams.filter((tm) => {
      const memberNames = (tm.members || []).map((m: any) => (m.full_name || '').toLowerCase()).join(' ');
      const matchesSearch =
        !q ||
        (tm.name || '').toLowerCase().includes(q) ||
        (tm.shared_project_title || '').toLowerCase().includes(q) ||
        memberNames.includes(q);
      const matchesStatus =
        teamStatusFilter === 'ALL' ||
        (teamStatusFilter === 'FULL' ? Boolean(tm.is_full) : !tm.is_full);
      return matchesSearch && matchesStatus;
    });
  }, [adminTeams, teamSearch, teamStatusFilter]);

  const filteredRequests = useMemo(() => {
    const q = requestSearch.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesSearch =
        !q ||
        (r.project_title || '').toLowerCase().includes(q) ||
        (r.student_name || '').toLowerCase().includes(q) ||
        (r.professor_name || '').toLowerCase().includes(q);
      const matchesStatus = requestStatusFilter === 'ALL' || r.status === requestStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, requestSearch, requestStatusFilter]);

  const busyIds = useMemo(
    () => new Set(adminTeams.flatMap((tm) => (tm.members || []).map((m: any) => m.student_id))),
    [adminTeams]
  );
  const freeStudents = useMemo(
    () => students.filter((s) => !busyIds.has(s.id) && (s.projects_count || 0) === 0),
    [students, busyIds]
  );

  // Pagination slices
  const projectTotalPages = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE));
  const safeProjectPage = Math.min(projectPage, projectTotalPages);
  const pagedProjects = filteredProjects.slice((safeProjectPage - 1) * PAGE_SIZE, safeProjectPage * PAGE_SIZE);

  const topicTotalPages = Math.max(1, Math.ceil(filteredTopics.length / PAGE_SIZE));
  const safeTopicPage = Math.min(topicPage, topicTotalPages);
  const pagedTopics = filteredTopics.slice((safeTopicPage - 1) * PAGE_SIZE, safeTopicPage * PAGE_SIZE);

  const teamTotalPages = Math.max(1, Math.ceil(filteredTeams.length / TEAM_PAGE_SIZE));
  const safeTeamPage = Math.min(teamPage, teamTotalPages);
  const pagedTeams = filteredTeams.slice((safeTeamPage - 1) * TEAM_PAGE_SIZE, safeTeamPage * TEAM_PAGE_SIZE);

  const requestTotalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));
  const safeRequestPage = Math.min(requestPage, requestTotalPages);
  const pagedRequests = filteredRequests.slice((safeRequestPage - 1) * PAGE_SIZE, safeRequestPage * PAGE_SIZE);

  const renderPagination = (
    safePage: number,
    totalPages: number,
    totalCount: number,
    pageSize: number,
    onChange: (nextPage: number) => void
  ) => {
    if (totalPages <= 1) return null;
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <span>
          Affichage {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, totalCount)} sur {totalCount}
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={safePage <= 1}
            onClick={() => onChange(Math.max(1, safePage - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Précédent
          </Button>
          <span className="font-medium text-[#21385C]">
            Page {safePage} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={safePage >= totalPages}
            onClick={() => onChange(Math.min(totalPages, safePage + 1))}
          >
            Suivant <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  const sectionTabs: {
    id: ProjectsSection;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'projects',
      label: 'Projets PFE',
      count: filteredProjects.length,
      icon: <FolderKanban className="h-4 w-4" />,
    },
    ...(mode === 'all'
      ? [
          {
            id: 'topics' as const,
            label: 'Sujets proposés',
            count: filteredTopics.length,
            icon: <BookOpen className="h-4 w-4" />,
          },
        ]
      : []),
    ...(showTeamsTab
      ? [
          {
            id: 'teams' as const,
            label: 'Groupes PFE',
            count: filteredTeams.length,
            icon: <Users className="h-4 w-4" />,
          },
        ]
      : []),
    {
      id: 'requests',
      label: 'Demandes',
      count: filteredRequests.length,
      icon: <Inbox className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Category Switcher & Global Actions (hidden in standalone topics mode) */}
      {mode !== 'topics' && (
        <div className="flex flex-col gap-2.5 rounded-[6px] border border-[#D8DEE6] bg-white p-2.5 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="admin-subtabs"
            role="tablist"
            aria-label="Sections groupes et projets"
          >
            {sectionTabs.map((tab) => {
              const isActive = effectiveSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSection(tab.id)}
                  className={`admin-subtab-btn ${
                    isActive
                      ? 'bg-[#3D4D6B] text-white shadow-sm'
                      : 'bg-[#F1F5F9] text-[#3D4D6B] hover:bg-[#E2E8F0]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="shrink-0">{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center lg:border-0 lg:pt-0">
            <Button size="sm" variant="secondary" className="w-full justify-center sm:w-auto" onClick={onOpenImport}>
              <Upload className="h-3.5 w-3.5" /> Importer Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="w-full justify-center sm:w-auto"
              onClick={() =>
                onDownloadCsv(
                  '/reporting/all-projects-complete.xlsx?level=ALL',
                  'etat_projets_pfe_complet_L3_M2.xlsx'
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Exporter Excel
            </Button>
            <Button size="sm" className="col-span-2 w-full justify-center sm:w-auto" onClick={onShowProjectModal}>
              <Plus className="h-3.5 w-3.5" /> Ajouter Projet &amp; Groupe
            </Button>
          </div>
        </div>
      )}

      {/* Section 1: Projets PFE */}
      {effectiveSection === 'projects' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <input
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
              placeholder="Rechercher un projet (titre, étudiant, encadrant, domaine)..."
              className="input-field w-full sm:max-w-md text-xs"
            />
            <select
              aria-label="Filtrer par statut de projet"
              value={projectStatusFilter}
              onChange={(e) => setProjectStatusFilter(e.target.value)}
              className="input-field w-full sm:w-auto sm:min-w-[160px] text-xs"
            >
              <option value="ALL">Tous les statuts ({projects.length})</option>
              {projectStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {t.projectStatus[st] || st}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par éligibilité soutenance"
              value={projectEligibilityFilter}
              onChange={(e) =>
                setProjectEligibilityFilter(e.target.value as 'ALL' | 'ELIGIBLE' | 'NOT_ELIGIBLE')
              }
              className="input-field w-full sm:w-auto sm:min-w-[180px] text-xs"
            >
              <option value="ALL">Éligibilité : Toutes</option>
              <option value="ELIGIBLE">Éligibles soutenance</option>
              <option value="NOT_ELIGIBLE">Non encore éligibles</option>
            </select>
          </div>

          <Card title={`Projets PFE (${filteredProjects.length})`}>
            {pagedProjects.length === 0 ? (
              <EmptyState
                title="Aucun projet trouvé"
                description="Aucun projet PFE ne correspond aux filtres actuels."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {pagedProjects.map((p) => (
                    <div
                      key={p.id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-[#21385C] leading-snug">{p.title}</div>
                        <Badge variant={statusBadgeVariant(p.status)}>
                          {t.projectStatus[p.status] || p.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] border-t border-slate-100 pt-2">
                        <div>
                          <span className="text-slate-400 block">Étudiant</span>
                          <span className="font-medium text-[#1E2D44]">{p.student_name}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Encadrant</span>
                          <span className="font-medium text-[#1E2D44]">{p.supervisor_name || '—'}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-400 block">Domaine</span>
                          <span className="text-[#1E2D44]">{p.domain}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                        {p.supervisor_id && p.status !== 'ARCHIVED' ? (
                          <Button
                            size="sm"
                            variant={p.defense_eligible ? 'secondary' : 'ghost'}
                            onClick={() => onToggleDefense(p)}
                          >
                            {p.defense_eligible ? 'Éligible ✓' : 'Rendre éligible'}
                          </Button>
                        ) : p.status === 'ARCHIVED' ? (
                          <Badge variant="navy">Archivé</Badge>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Encadrant requis</span>
                        )}
                        {p.status === 'DEFENDED' && (
                          <Button size="sm" variant="secondary" onClick={() => onArchiveProject(p)}>
                            Archiver
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => onEditProject(p)}>
                          <Pencil className="h-3.5 w-3.5" /> Modifier
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => navigate(`/projects/${p.id}`)}>
                          <ExternalLink className="h-3.5 w-3.5" /> Espace
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Projet</th>
                        <th className="p-2.5">Étudiant</th>
                        <th className="p-2.5">Domaine</th>
                        <th className="p-2.5">Encadrant</th>
                        <th className="p-2.5">Statut</th>
                        <th className="p-2.5">Soutenance &amp; Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pagedProjects.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]">
                          <td className="p-2.5 font-semibold text-[#21385C] max-w-xs">{p.title}</td>
                          <td className="p-2.5">{p.student_name}</td>
                          <td className="p-2.5">
                            <Badge variant="teal">{p.domain}</Badge>
                          </td>
                          <td className="p-2.5">{p.supervisor_name || '—'}</td>
                          <td className="p-2.5">
                            <Badge variant={statusBadgeVariant(p.status)}>
                              {t.projectStatus[p.status] || p.status}
                            </Badge>
                          </td>
                          <td className="p-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {p.supervisor_id && p.status !== 'ARCHIVED' ? (
                                <Button
                                  size="sm"
                                  variant={p.defense_eligible ? 'secondary' : 'ghost'}
                                  onClick={() => onToggleDefense(p)}
                                >
                                  {p.defense_eligible ? 'Éligible ✓' : 'Rendre éligible'}
                                </Button>
                              ) : p.status === 'ARCHIVED' ? (
                                <Badge variant="navy">Archivé</Badge>
                              ) : (
                                <span className="text-slate-400">Encadrant requis</span>
                              )}
                              {p.status === 'DEFENDED' && (
                                <Button size="sm" variant="secondary" onClick={() => onArchiveProject(p)}>
                                  Archiver
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => onEditProject(p)}>
                                <Pencil className="h-3.5 w-3.5" /> Modifier
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => navigate(`/projects/${p.id}`)}>
                                <ExternalLink className="h-3.5 w-3.5" /> Espace projet
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {renderPagination(safeProjectPage, projectTotalPages, filteredProjects.length, PAGE_SIZE, setProjectPage)}
          </Card>
        </div>
      )}

      {/* Section 2: Sujets proposés */}
      {effectiveSection === 'topics' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
              <input
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Filtrer sujets (code, titre, domaine, enseignant)..."
                className="input-field w-full sm:max-w-md text-xs"
              />
              <select
                aria-label="Filtrer par domaine"
                value={topicDomainFilter}
                onChange={(e) => setTopicDomainFilter(e.target.value)}
                className="input-field w-full sm:w-auto sm:min-w-[200px] text-xs"
              >
                <option value="ALL">Tous les domaines ({topics.length})</option>
                {topicDomainOptions.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrer par disponibilité du sujet"
                value={topicStatusFilter}
                onChange={(e) =>
                  setTopicStatusFilter(e.target.value as 'ALL' | 'OPEN' | 'FILLED' | 'CLOSED')
                }
                className="input-field w-full sm:w-auto sm:min-w-[150px] text-xs"
              >
                <option value="ALL">Tous les états</option>
                <option value="OPEN">Ouverts</option>
                <option value="FILLED">Pourvus</option>
                <option value="CLOSED">Clôturés</option>
              </select>
            </div>
            {mode === 'topics' && (
              <div className="flex w-full sm:w-auto flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onDownloadCsv('/reporting/topics.xlsx', 'catalogue_sujets_pfe.xlsx')}
                >
                  <Download className="h-3.5 w-3.5" /> Exporter les sujets (Excel)
                </Button>
                <Button size="sm" variant="secondary" onClick={onOpenImport}>
                  <Upload className="h-3.5 w-3.5" /> Importer des sujets (Excel)
                </Button>
              </div>
            )}
          </div>

          <Card title={`Catalogue des Sujets Proposés (${filteredTopics.length})`}>
            {pagedTopics.length === 0 ? (
              <EmptyState
                title="Aucun sujet trouvé"
                description="Aucun sujet proposé ne correspond au filtre actuel."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {pagedTopics.map((tp) => (
                    <div
                      key={tp.id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block rounded bg-[#EBF6FC] border border-[#BFE4F7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#21385C]">
                          {tp.code || `projet-${tp.id}`}
                        </span>
                        <Badge variant={tp.status === 'OPEN' ? 'green' : tp.status === 'FILLED' ? 'amber' : 'neutral'}>
                          {tp.status === 'OPEN' ? 'Ouvert' : tp.status === 'FILLED' ? 'Pourvu' : 'Clôturé'}
                        </Badge>
                      </div>
                      <div className="font-semibold text-[#1E2D44] leading-snug">{tp.title}</div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 border-t border-slate-100 pt-2">
                        <div>
                          <span className="text-slate-400 block">Enseignant</span>
                          <span className="font-medium text-[#1E2D44]">{cleanDisplayName(tp.professor_name || '')}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Domaine</span>
                          <span className="text-[#1E2D44]">{tp.domain}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
                        <Button size="sm" variant="secondary" onClick={() => onEditTopic(tp)}>
                          <Pencil className="h-3 w-3" /> Modifier
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onDeleteTopic(tp)}>
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-28 whitespace-nowrap">Code</th>
                        <th className="p-2.5">Sujet</th>
                        <th className="p-2.5">Domaine</th>
                        <th className="p-2.5">Enseignant</th>
                        <th className="p-2.5">Statut</th>
                        <th className="p-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pagedTopics.map((tp) => (
                        <tr key={tp.id} className="hover:bg-[#F8FAFC]">
                          <td className="p-2.5 whitespace-nowrap">
                            <span className="inline-block rounded bg-[#EBF6FC] border border-[#BFE4F7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#21385C]">
                              {tp.code || `projet-${tp.id}`}
                            </span>
                          </td>
                          <td className="p-2.5 font-semibold text-[#21385C] max-w-md">
                            {tp.title}
                          </td>
                          <td className="p-2.5">
                            <Badge variant="teal">{tp.domain}</Badge>
                          </td>
                          <td className="p-2.5">{cleanDisplayName(tp.professor_name || '')}</td>
                          <td className="p-2.5">
                            <Badge variant={tp.status === 'OPEN' ? 'green' : tp.status === 'FILLED' ? 'amber' : 'neutral'}>
                              {tp.status === 'OPEN' ? 'Ouvert' : tp.status === 'FILLED' ? 'Pourvu' : 'Clôturé'}
                            </Badge>
                          </td>
                          <td className="p-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button size="sm" variant="secondary" onClick={() => onEditTopic(tp)}>
                                <Pencil className="h-3 w-3" /> Modifier
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => onDeleteTopic(tp)}>
                                <Trash2 className="h-3 w-3 text-red-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {renderPagination(safeTopicPage, topicTotalPages, filteredTopics.length, PAGE_SIZE, setTopicPage)}
          </Card>
        </div>
      )}

      {/* Section 3: Groupes PFE */}
      {effectiveSection === 'teams' && showTeamsTab && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <input
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Rechercher un groupe (nom du groupe, membre, titre du projet)..."
              className="input-field w-full sm:max-w-md text-xs"
            />
            <select
              aria-label="Filtrer par capacité du groupe"
              value={teamStatusFilter}
              onChange={(e) => setTeamStatusFilter(e.target.value as 'ALL' | 'FULL' | 'OPEN')}
              className="input-field w-full sm:w-auto sm:min-w-[170px] text-xs"
            >
              <option value="ALL">Tous les groupes ({adminTeams.length})</option>
              <option value="FULL">Groupes complets</option>
              <option value="OPEN">Place disponible</option>
            </select>
          </div>

          <Card title={`Groupes PFE (${filteredTeams.length})`}>
            {pagedTeams.length === 0 ? (
              <EmptyState
                title={
                  adminTeams.length === 0
                    ? 'Aucun groupe formel créé pour le moment'
                    : 'Aucun groupe trouvé'
                }
                description={
                  adminTeams.length === 0
                    ? 'Les binômes et trinômes créés par les étudiants apparaîtront ici pour suivi et validation.'
                    : 'Aucun groupe ne correspond aux critères actuels.'
                }
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {pagedTeams.map((tm) => (
                  <div
                    key={tm.id}
                    className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-[#21385C]">{tm.name}</span>
                        <span className="ml-2 text-slate-500">
                          ({tm.current_size}/{tm.max_size} membres)
                        </span>
                        {tm.shared_project_title && (
                          <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                            Projet partagé : <strong>{tm.shared_project_title}</strong>
                          </div>
                        )}
                      </div>
                      <Badge variant={tm.is_full ? 'green' : 'teal'}>
                        {tm.is_full ? 'Complet' : 'Place disponible'}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(tm.members || []).map((m: any) => (
                        <div
                          key={m.student_id}
                          className="inline-flex items-center gap-2 rounded border border-[#D8DEE6] bg-white px-2.5 py-1.5"
                        >
                          <Badge variant={m.role === 'LEADER' ? 'navy' : 'neutral'}>
                            {m.role === 'LEADER' ? 'Chef' : 'Membre'}
                          </Badge>
                          <span className="font-semibold text-[#1E2D44]">
                            {cleanDisplayName(m.full_name)}
                          </span>
                          {tm.members.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveMember(tm.id, m.student_id)}
                              className="text-[11px] font-semibold text-red-600 hover:underline ml-1"
                            >
                              Retirer
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {!tm.is_full && freeStudents.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
                        <select
                          value={teamAddStudentByTeam[tm.id] || ''}
                          onChange={(e) => onTeamStudentSelect(tm.id, Number(e.target.value))}
                          className="input-field w-full sm:flex-1 sm:min-w-[180px] text-xs"
                        >
                          <option value="">Ajouter un étudiant disponible...</option>
                          {freeStudents.map((fs) => (
                            <option key={fs.id} value={fs.id}>
                              {cleanDisplayName(fs.full_name)} ({fs.student_number} · {fs.specialization})
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!teamAddStudentByTeam[tm.id]}
                          onClick={() => onAddMember(tm.id)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Ajouter
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {renderPagination(safeTeamPage, teamTotalPages, filteredTeams.length, TEAM_PAGE_SIZE, setTeamPage)}
          </Card>
        </div>
      )}

      {/* Section 4: Historique des demandes */}
      {effectiveSection === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <input
              value={requestSearch}
              onChange={(e) => setRequestSearch(e.target.value)}
              placeholder="Rechercher une demande (projet, étudiant, enseignant)..."
              className="input-field w-full sm:max-w-md text-xs"
            />
            <select
              aria-label="Filtrer par statut de demande"
              value={requestStatusFilter}
              onChange={(e) =>
                setRequestStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED')
              }
              className="input-field w-full sm:w-auto sm:min-w-[160px] text-xs"
            >
              <option value="ALL">Tous les statuts ({requests.length})</option>
              <option value="PENDING">En attente</option>
              <option value="ACCEPTED">Acceptées</option>
              <option value="REJECTED">Refusées</option>
            </select>
          </div>

          <Card title={`Historique des demandes d'encadrement (${filteredRequests.length})`}>
            {pagedRequests.length === 0 ? (
              <EmptyState
                title="Aucune demande trouvée"
                description="Aucune demande d'encadrement ne correspond aux filtres sélectionnés."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {pagedRequests.map((r) => (
                    <div
                      key={r.id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-[#21385C] leading-snug">{r.project_title}</div>
                        <Badge variant={statusBadgeVariant(r.status)}>
                          {t.requestStatus[r.status] || r.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-[11px]">
                        <div>
                          <span className="text-slate-400 block">Étudiant</span>
                          <span className="font-medium text-[#1E2D44]">{r.student_name}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Enseignant</span>
                          <span className="font-medium text-[#1E2D44]">{r.professor_name}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Score IA</span>
                          <span className="font-mono font-semibold text-[#21385C]">
                            {r.compatibility_score !== null ? `${r.compatibility_score.toFixed(0)}%` : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Projet</th>
                        <th className="p-2.5">Étudiant</th>
                        <th className="p-2.5">Enseignant</th>
                        <th className="p-2.5">Score IA</th>
                        <th className="p-2.5">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pagedRequests.map((r) => (
                        <tr key={r.id} className="hover:bg-[#F8FAFC]">
                          <td className="p-2.5 font-medium text-[#21385C] max-w-xs">{r.project_title}</td>
                          <td className="p-2.5">{r.student_name}</td>
                          <td className="p-2.5">{r.professor_name}</td>
                          <td className="p-2.5">
                            {r.compatibility_score !== null ? `${r.compatibility_score.toFixed(0)}%` : '—'}
                          </td>
                          <td className="p-2.5">
                            <Badge variant={statusBadgeVariant(r.status)}>
                              {t.requestStatus[r.status] || r.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {renderPagination(safeRequestPage, requestTotalPages, filteredRequests.length, PAGE_SIZE, setRequestPage)}
          </Card>
        </div>
      )}
    </div>
  );
};
