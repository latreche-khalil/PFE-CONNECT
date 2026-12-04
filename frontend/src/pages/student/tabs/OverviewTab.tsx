import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Lock, Sparkles, UserPlus } from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';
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
      {(teamPhaseClosed || topicPhaseClosed) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0D6EFD] shrink-0" />
            <span>
              <strong>Phase active :</strong> Formation des groupes &amp; choix des sujets{' '}
              <strong>clôturés</strong>. Passez directement à la sélection de votre{' '}
              <strong>encadrant (Matching IA)</strong> et au suivi des soutenances.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onNavigate('find-supervisor')}>
              <Sparkles className="h-3.5 w-3.5" /> Choisir mon encadrant
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('supervisor')}>
              Suivi &amp; Soutenance
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="text-xs font-medium uppercase text-slate-500">Mes Projets PFE</div>
          <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">{projects.length}</div>
          <div className="mt-1 text-xs text-slate-500">Déposés cette année</div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-slate-500">Demandes en attente</div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{pendingCount}</div>
          <div className="mt-1 text-xs text-slate-500">Sur {requests.length} au total</div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-slate-500">Encadrant Confirmé</div>
          <div className="mt-2 text-base font-bold text-[#0D6EFD] truncate">
            {supervisedProject?.supervisor_name || 'En attente'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {supervisedProject ? t.projectStatus[supervisedProject.status] : 'Lancez le matching IA'}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-slate-500">
            {topicPhaseClosed ? 'Soutenance PFE' : 'Sujets Proposés'}
          </div>
          <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">
            {topicPhaseClosed
              ? defenseSchedule
                ? `${defenseSchedule.date}`
                : 'En attente'
              : topicsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {topicPhaseClosed
              ? defenseSchedule
                ? `${defenseSchedule.start_time} · ${defenseSchedule.room_name}`
                : 'Planification à venir'
              : 'Ouverts dans le catalogue'}
          </div>
        </Card>
      </div>

      {activeProject && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#D8DEE6] bg-white px-4 py-3 text-xs">
          <div>
            <div className="font-semibold text-[#2C4B7C]">Espace collaboratif de mon projet PFE</div>
            <div className="text-slate-600">{activeProject.title} — tâches Kanban, livrables PDF/ZIP et discussions</div>
          </div>
          <Button size="sm" onClick={() => navigate(`/projects/${activeProject.id}`)}>
            <ExternalLink className="h-3.5 w-3.5" /> Ouvrir l&apos;espace projet
          </Button>
        </div>
      )}

      {!teamPhaseClosed && pendingTeamInvitesCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#0D6EFD]" />
            <span>
              Vous avez <strong>{pendingTeamInvitesCount} invitation(s)</strong> en attente pour rejoindre un groupe PFE.
            </span>
          </div>
          <Button size="sm" onClick={() => onNavigate('team')}>Voir les invitations</Button>
        </div>
      )}

      {!(teamPhaseClosed && topicPhaseClosed) ? (
        <>
          <Card title="Parcours PFE">
            <div className="grid gap-4 md:grid-cols-4">
              {[
                {
                  step: 'Étape 1',
                  title: 'Mon groupe',
                  done: Boolean(teamState?.in_team),
                  desc: teamState?.in_team
                    ? `${teamState.team.name} (${teamState.team.current_size}/${teamState.team.max_size})`
                    : 'Créez un binôme ou trinôme.',
                  btnLabel: teamState?.in_team ? 'Voir' : 'Créer / Rejoindre',
                  tab: 'team',
                },
                {
                  step: 'Étape 2',
                  title: 'Mon sujet PFE',
                  done: projects.length > 0,
                  desc: 'Choisissez un sujet ou proposez votre idée.',
                  btnLabel: projects.length > 0 ? 'Voir mon projet' : 'Déposer',
                  tab: 'projects',
                },
                {
                  step: 'Étape 3',
                  title: 'Encadrant IA',
                  done: requests.length > 0,
                  desc: 'Comparez les enseignants compatibles.',
                  btnLabel: 'Matching IA',
                  tab: 'find-supervisor',
                },
                {
                  step: 'Étape 4',
                  title: 'Suivi & Soutenance',
                  done: Boolean(supervisedProject),
                  desc: 'Suivez vos 7 étapes et votre note finale.',
                  btnLabel: 'Mon suivi',
                  tab: 'supervisor',
                },
              ].map(({ step, title, done, desc, btnLabel, tab }, i) => (
                <div key={i} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={done ? 'green' : 'teal'}>{step}</Badge>
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">{title}</h4>
                  <p className="mt-1 text-xs text-slate-600">{desc}</p>
                  <Button
                    size="sm"
                    variant={i === 1 ? 'primary' : 'secondary'}
                    className="mt-3"
                    onClick={() => onNavigate(tab)}
                  >
                    {btnLabel}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
          <CampaignCalendarCard calendar={pfeCalendar} />
        </>
      ) : (
        <Card title="Actions actives">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
              <Badge variant={projects.length > 0 ? 'green' : 'amber'}>1. Mon Projet</Badge>
              <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">
                {projects[0]?.title || 'Projet validé par le département'}
              </h4>
              <p className="mt-1 text-xs text-slate-600">
                {projects[0]?.team_member_names?.length
                  ? `Membres : ${projects[0].team_member_names.join(', ')}`
                  : 'Consultez les détails de votre sujet et groupe.'}
              </p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => onNavigate('projects')}>
                Voir mon projet
              </Button>
            </div>
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
              <Badge variant={supervisedProject ? 'green' : 'teal'}>2. Encadrant IA</Badge>
              <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Choisir mon encadrant</h4>
              <p className="mt-1 text-xs text-slate-600">
                Comparez les enseignants les plus compatibles avec votre sujet.
              </p>
              <Button size="sm" className="mt-3" onClick={() => onNavigate('find-supervisor')}>
                Matching IA
              </Button>
            </div>
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
              <Badge variant={defenseSchedule ? 'green' : 'neutral'}>3. Soutenance &amp; Note</Badge>
              <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Planning &amp; Résultat</h4>
              <p className="mt-1 text-xs text-slate-600">
                Consultez la date, la salle, le jury et votre note finale publiée.
              </p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => onNavigate('supervisor')}>
                Soutenance &amp; Suivi
              </Button>
            </div>
          </div>
        </Card>
      )}

      <DepartmentDocumentsCard />
    </div>
  );
};
