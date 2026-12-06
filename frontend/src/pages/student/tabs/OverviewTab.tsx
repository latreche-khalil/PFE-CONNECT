import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Compass, ExternalLink, Lock, Sparkles, UserPlus } from 'lucide-react';
import { Badge, Button } from '../../../components/ui';
import { CampaignCalendarCard, PfeCalendarData } from '../../../components/CampaignCalendarCard';
import { DepartmentDocumentsCard } from '../../../components/DepartmentDocumentsCard';
import { t } from '../../../i18n/fr';
import { CampaignPhasesState, ProjectItem } from '../../../types';

interface Props {
  projects: ProjectItem[];
  topicsCount: number;
  requests: any[];
  teamState: any;
  defenseSchedule: any | null;
  pfeCalendar: PfeCalendarData | null;
  campaignPhases: CampaignPhasesState | null;
  supervisedProject: ProjectItem | null;
  pendingTeamInvitesCount: number;
  onNavigate: (tab: string) => void;
}

export const OverviewTab: React.FC<Props> = ({
  projects,
  topicsCount,
  requests,
  teamState,
  defenseSchedule,
  pfeCalendar,
  campaignPhases,
  supervisedProject,
  pendingTeamInvitesCount,
  onNavigate,
}) => {
  const navigate = useNavigate();
  const activeProject = supervisedProject || projects[0] || null;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const teamPhaseClosed = campaignPhases ? !campaignPhases.team_formation_open : false;
  const topicPhaseClosed = campaignPhases ? !campaignPhases.topic_selection_open : false;

  return (
    <div className="space-y-5">
      {/* Contextual Notice (only when relevant) */}
      {(teamPhaseClosed || topicPhaseClosed) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-[#EBF6FC] px-4 py-2.5 text-xs text-[#1E2D44]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#3D4D6B] shrink-0" />
            <span>
              <strong>Phase active :</strong> groupes &amp; choix des sujets clôturés — poursuivez le suivi et la soutenance.
            </span>
          </div>
          <Button size="sm" onClick={() => onNavigate(supervisedProject ? 'supervisor' : 'find-supervisor')}>
            {supervisedProject ? 'Suivi & Soutenance' : 'Matching IA'}
          </Button>
        </div>
      )}

      {!teamPhaseClosed && pendingTeamInvitesCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFE4F7] border-l-4 border-l-[#34A4DF] bg-[#EBF6FC] px-4 py-2.5 text-xs text-[#1E2D44]">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#2896D3]" />
            <span>
              Vous avez <strong>{pendingTeamInvitesCount} invitation(s)</strong> de groupe en attente.
            </span>
          </div>
          <Button size="sm" onClick={() => onNavigate('team')}>
            Voir
          </Button>
        </div>
      )}

      {/* Single Clean 4-Card Summary Row (no duplicate "Parcours" cards) */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate(teamPhaseClosed ? 'projects' : 'team')}
          className="univ-card-hover rounded-[6px] border border-[#CFD9E6] border-t-[3px] border-t-[#3D4D6B] bg-white p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
              {teamPhaseClosed ? 'Mon Projet' : 'Mon Groupe'}
            </span>
            {(teamPhaseClosed ? Boolean(activeProject) : Boolean(teamState?.in_team)) && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div className="font-heading mt-1.5 text-base font-bold text-[#21385C] truncate">
            {teamPhaseClosed
              ? activeProject
                ? t.projectStatus[activeProject.status] || 'Déposé'
                : 'Aucun'
              : teamState?.in_team
              ? teamState.team.name
              : 'Individuel / Non formé'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#2E415B]">
            {teamPhaseClosed
              ? `${projects.length} projet enregistré`
              : teamState?.in_team
              ? `${teamState.team.current_size} / ${teamState.team.max_size} membre(s)`
              : 'Former un binôme →'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="univ-card-hover rounded-[6px] border border-[#CFD9E6] border-t-[3px] border-t-[#34A4DF] bg-white p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">Sujet PFE</span>
            {activeProject && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          </div>
          <div className="font-heading mt-1.5 text-base font-bold text-[#21385C] truncate">
            {activeProject ? t.projectStatus[activeProject.status] || 'Actif' : 'Non déposé'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#2E415B] truncate">
            {activeProject ? activeProject.domain : 'Choisir ou proposer →'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(supervisedProject ? 'supervisor' : pendingCount > 0 ? 'requests' : 'find-supervisor')}
          className="univ-card-hover rounded-[6px] border border-[#CFD9E6] border-t-[3px] border-t-amber-500 bg-white p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">Encadrant</span>
            {supervisedProject && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          </div>
          <div className="font-heading mt-1.5 text-base font-bold text-[#1E75AD] truncate">
            {supervisedProject?.supervisor_name || (pendingCount > 0 ? `${pendingCount} demande(s)` : 'En attente')}
          </div>
          <div className="mt-1 text-xs font-medium text-[#2E415B]">
            {supervisedProject
              ? `${supervisedProject.overall_progress_pct ?? 0}% d'avancement`
              : pendingCount > 0
              ? 'Voir mes demandes →'
              : 'Lancer Matching IA →'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(defenseSchedule ? 'supervisor' : topicPhaseClosed ? 'supervisor' : 'explore')}
          className="univ-card-hover rounded-[6px] border border-[#CFD9E6] border-t-[3px] border-t-emerald-600 bg-white p-4 text-left"
        >
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
            {defenseSchedule || topicPhaseClosed ? 'Soutenance' : 'Catalogue PFE'}
          </div>
          <div className="font-heading mt-1.5 text-base font-bold text-[#21385C] truncate">
            {defenseSchedule
              ? defenseSchedule.date
              : topicPhaseClosed
              ? 'En attente'
              : `${topicsCount} sujets`}
          </div>
          <div className="mt-1 text-xs font-medium text-[#2E415B] truncate">
            {defenseSchedule
              ? `${defenseSchedule.start_time} · ${defenseSchedule.room_name}`
              : topicPhaseClosed
              ? 'Planning à venir'
              : 'Explorer les sujets →'}
          </div>
        </button>
      </div>

      {/* Single Focused Primary Action Strip */}
      {activeProject ? (
        <div className="univ-card-hover flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#CFD9E6] bg-white px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
                Mon projet actif
              </span>
              <Badge variant="teal">{activeProject.domain}</Badge>
            </div>
            <div className="font-heading mt-1 text-sm font-bold text-[#21385C] truncate">
              {activeProject.title}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button size="sm" onClick={() => navigate(`/projects/${activeProject.id}`)}>
              <ExternalLink className="h-3.5 w-3.5" /> Espace projet
            </Button>
            {!supervisedProject && (
              <Button size="sm" variant="secondary" onClick={() => onNavigate('find-supervisor')}>
                <Sparkles className="h-3.5 w-3.5" /> Matching IA
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="univ-card-hover flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#CFD9E6] bg-white px-5 py-4">
          <div>
            <div className="font-heading text-sm font-bold text-[#21385C]">
              Commencez votre Projet de Fin d&apos;Études
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#2E415B]">
              Consultez les sujets proposés par les enseignants ou déposez votre propre idée.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onNavigate('explore')}>
              <Compass className="h-3.5 w-3.5" /> Sujets Proposés
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('projects')}>
              Déposer mon projet
            </Button>
          </div>
        </div>
      )}

      {/* Compact Side-by-Side Calendar & Official Documents */}
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {!(teamPhaseClosed && topicPhaseClosed) && <CampaignCalendarCard calendar={pfeCalendar} />}
        <DepartmentDocumentsCard />
      </div>
    </div>
  );
};
