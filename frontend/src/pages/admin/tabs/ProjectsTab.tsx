import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, Pencil, Plus, Trash2, Upload } from 'lucide-react';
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
}

export const ProjectsTab: React.FC<Props> = ({
  projects,
  topics,
  requests,
  adminTeams,
  students,
  campaignPhases,
  showAllProjects,
  showAllTeams,
  showAllRequests,
  teamAddStudentByTeam,
  onShowAllProjects,
  onShowAllTeams,
  onShowAllRequests,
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
}) => {
  const navigate = useNavigate();
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [topicSearch, setTopicSearch] = useState('');
  const filteredTopics = topics.filter((tp) => {
    const q = topicSearch.trim().toLowerCase();
    return (
      !q ||
      tp.title.toLowerCase().includes(q) ||
      tp.domain.toLowerCase().includes(q) ||
      (tp.professor_name || '').toLowerCase().includes(q)
    );
  });
  const busyIds = new Set(
    adminTeams.flatMap((tm) => (tm.members || []).map((m: any) => m.student_id))
  );
  const freeStudents = students.filter(
    (s) => !busyIds.has(s.id) && (s.projects_count || 0) === 0
  );

  return (
    <div className="space-y-5">
      <Card
        title={`Projets PFE (${projects.length})`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={onOpenImport}>
              <Upload className="h-3.5 w-3.5" /> Importer Excel (Groupes &amp; Sujets)
            </Button>
            <Button size="sm" onClick={onShowProjectModal}>
              <Plus className="h-3.5 w-3.5" /> Ajouter Projet &amp; Groupe
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onDownloadCsv(
                  '/reporting/all-projects-complete.xlsx?level=ALL',
                  'etat_projets_pfe_complet_L3_M2.xlsx'
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Exporter Excel
            </Button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-2.5">Projet</th>
                <th className="p-2.5">Étudiant</th>
                <th className="p-2.5">Domaine</th>
                <th className="p-2.5">Encadrant</th>
                <th className="p-2.5">Statut</th>
                <th className="p-2.5">Soutenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(showAllProjects ? projects : projects.slice(0, 4)).map((p) => (
                <tr key={p.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-2.5 font-semibold text-[#2C4B7C] max-w-xs">{p.title}</td>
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
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEditProject(p)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Modifier
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/projects/${p.id}`)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Espace projet
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {projects.length > 4 && (
          <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
            <Button size="sm" variant="secondary" onClick={onShowAllProjects}>
              {showAllProjects ? 'Afficher moins (4 premiers)' : `Voir tout (${projects.length})`}
            </Button>
          </div>
        )}
      </Card>

      <Card
        title={`Catalogue des Sujets Proposés (${filteredTopics.length})`}
        actions={
          <input
            value={topicSearch}
            onChange={(e) => setTopicSearch(e.target.value)}
            placeholder="Filtrer sujets (titre, domaine, enseignant)..."
            className="input-field max-w-xs text-xs"
          />
        }
      >
        {filteredTopics.length === 0 ? (
          <EmptyState
            title="Aucun sujet trouvé"
            description="Aucun sujet proposé ne correspond au filtre actuel."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="p-2.5">Sujet</th>
                  <th className="p-2.5">Domaine</th>
                  <th className="p-2.5">Enseignant</th>
                  <th className="p-2.5">Statut</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(showAllTopics ? filteredTopics : filteredTopics.slice(0, 6)).map((tp) => (
                  <tr key={tp.id} className="hover:bg-[#F8FAFC]">
                    <td className="p-2.5 font-semibold text-[#2C4B7C] max-w-xs">
                      {tp.code ? <span className="mr-1.5 font-mono text-[10px] text-slate-500">[{tp.code}]</span> : null}
                      {tp.title}
                    </td>
                    <td className="p-2.5"><Badge variant="teal">{tp.domain}</Badge></td>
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
        )}
        {filteredTopics.length > 6 && (
          <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
            <Button size="sm" variant="secondary" onClick={() => setShowAllTopics((v) => !v)}>
              {showAllTopics ? 'Afficher moins (6 premiers)' : `Voir tout (${filteredTopics.length})`}
            </Button>
          </div>
        )}
      </Card>

      {(campaignPhases.team_formation_open || adminTeams.length > 0) && (
        <Card title={`Groupes PFE (${adminTeams.length})`}>
          {adminTeams.length === 0 ? (
            <EmptyState
              title="Aucun groupe formel créé pour le moment"
              description="Les binômes et trinômes créés par les étudiants apparaîtront ici pour suivi et validation."
            />
          ) : (
            <>
              <div className="space-y-3">
                {(showAllTeams ? adminTeams : adminTeams.slice(0, 4)).map((tm) => (
                  <div
                    key={tm.id}
                    className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-[#2C4B7C]">{tm.name}</span>
                        <span className="ml-2 text-slate-500">
                          ({tm.current_size}/{tm.max_size} membres)
                        </span>
                        {tm.shared_project_title && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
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
                          <span className="font-semibold text-[#223247]">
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
                          className="input-field w-auto text-xs max-w-xs"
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
                          <Plus className="h-3.5 w-3.5" /> Ajouter au groupe
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {adminTeams.length > 4 && (
                <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                  <Button size="sm" variant="secondary" onClick={onShowAllTeams}>
                    {showAllTeams ? 'Afficher moins (4 premiers)' : `Voir tout (${adminTeams.length})`}
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      <Card title={`Historique des demandes d'encadrement (${requests.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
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
              {(showAllRequests ? requests : requests.slice(0, 4)).map((r) => (
                <tr key={r.id}>
                  <td className="p-2.5 font-medium text-[#2C4B7C]">{r.project_title}</td>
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
        {requests.length > 4 && (
          <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
            <Button size="sm" variant="secondary" onClick={onShowAllRequests}>
              {showAllRequests ? 'Afficher moins (4 premiers)' : `Voir tout (${requests.length})`}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};
