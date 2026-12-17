import React from 'react';
import { Check, X } from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';
import { CampaignCalendarCard, PfeCalendarData } from '../../../components/CampaignCalendarCard';
import { DepartmentDocumentsCard } from '../../../components/DepartmentDocumentsCard';
import { ProfessorProfile, SupervisionRequestItem } from '../../../types';

interface ProfessorOverviewTabProps {
  profile: ProfessorProfile;
  capPct: number;
  pendingRequests: SupervisionRequestItem[];
  topicSelectionClosed: boolean;
  juryAssignmentsCount: number;
  topicsCount: number;
  pfeCalendar: PfeCalendarData | null;
  onSelectTab: (tab: string) => void;
  onOpenDecision: (req: SupervisionRequestItem, action: 'accept' | 'reject', defaultNote: string) => void;
}

export const ProfessorOverviewTab: React.FC<ProfessorOverviewTabProps> = ({
  profile,
  capPct,
  pendingRequests,
  topicSelectionClosed,
  juryAssignmentsCount,
  topicsCount,
  pfeCalendar,
  onSelectTab,
  onOpenDecision,
}) => (
  <div className="space-y-5">
    {/* 4 Clean Clickable KPI Cards */}
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <button
        type="button"
        onClick={() => onSelectTab('supervised')}
        className="univ-card-hover rounded-[6px] border border-[#DCE3EC] bg-white p-4 text-left cursor-pointer"
      >
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
          Charge d&apos;encadrement
        </div>
        <div
          className={`font-heading mt-1.5 text-xl sm:text-2xl font-bold ${
            capPct >= 100 ? 'text-red-600' : capPct >= 80 ? 'text-amber-600' : 'text-emerald-700'
          }`}
        >
          {profile.current_supervision_count} / {profile.maximum_supervision_capacity}
        </div>
        <div className="mt-2 h-1.5 w-full rounded bg-slate-200">
          <div
            className={`h-full rounded ${
              capPct >= 100 ? 'bg-red-500' : capPct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, capPct)}%` }}
          />
        </div>
        <div className="mt-1 text-[11px] font-medium text-[#2E415B]">
          {profile.remaining_capacity} place(s) restante(s)
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('requests')}
        className="univ-card-hover rounded-[6px] border border-[#DCE3EC] bg-white p-4 text-left cursor-pointer"
      >
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
          Demandes en attente
        </div>
        <div
          className={`font-heading mt-1.5 text-xl sm:text-2xl font-bold ${
            pendingRequests.length === 0
              ? 'text-emerald-700'
              : pendingRequests.length <= 3
              ? 'text-amber-600'
              : 'text-red-600'
          }`}
        >
          {pendingRequests.length}
        </div>
        <div className="mt-1 text-[11px] font-medium text-[#2E415B]">À examiner →</div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab(topicSelectionClosed ? 'juries' : 'topics')}
        className="univ-card-hover rounded-[6px] border border-[#DCE3EC] bg-white p-4 text-left cursor-pointer"
      >
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
          {topicSelectionClosed ? 'Soutenances / Jurys' : 'Sujets publiés'}
        </div>
        <div className="font-heading mt-1.5 text-xl sm:text-2xl font-bold text-[#21385C]">
          {topicSelectionClosed ? juryAssignmentsCount : topicsCount}
        </div>
        <div className="mt-1 text-[11px] font-medium text-[#2E415B]">
          {topicSelectionClosed ? 'Jurys assignés →' : 'Dans le catalogue →'}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('profile')}
        className="univ-card-hover rounded-[6px] border border-[#DCE3EC] bg-white p-4 text-left cursor-pointer"
      >
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#2E415B]">
          Éligibilité Jurys
        </div>
        <div className="mt-1.5">
          <Badge variant={profile.is_jury_eligible ? 'green' : 'neutral'}>
            {profile.is_jury_eligible ? 'Éligible' : 'Non éligible'}
          </Badge>
        </div>
        <div className="mt-2 text-[11px] font-medium text-[#2E415B]">
          Max jury : {profile.maximum_jury_capacity} · Dispos →
        </div>
      </button>
    </div>

    {pendingRequests.length > 0 && (
      <Card
        title={`Demandes en attente (${pendingRequests.length})`}
        actions={
          <Button size="sm" variant="secondary" onClick={() => onSelectTab('requests')}>
            Tout voir
          </Button>
        }
      >
        <div className="space-y-2.5">
          {pendingRequests.slice(0, 3).map((r) => (
            <div
              key={r.id}
              className="univ-card-hover flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#CFD9E6] bg-[#F8FAFC] p-3.5 hover:bg-white"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-sm font-bold text-[#21385C]">{r.project_title}</span>
                  {r.compatibility_score !== null && (
                    <Badge variant="teal">Match {r.compatibility_score.toFixed(0)}%</Badge>
                  )}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#2E415B]">
                  Étudiant : <strong className="text-[#1E2D44]">{r.student_name}</strong> ({r.student_number}) · {r.project_domain}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={profile.remaining_capacity <= 0}
                  onClick={() =>
                    onOpenDecision(r, 'accept', 'Sujet validé et bien aligné avec mes thématiques.')
                  }
                >
                  <Check className="h-3.5 w-3.5" /> Accepter
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onOpenDecision(r, 'reject', '')}>
                  <X className="h-3.5 w-3.5" /> Refuser
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    )}

    {/* Side-by-Side Compact Calendar & Official Documents */}
    <div className="grid gap-4 lg:grid-cols-2 items-start">
      <CampaignCalendarCard calendar={pfeCalendar} />
      <DepartmentDocumentsCard />
    </div>
  </div>
);
