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
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <button
        type="button"
        onClick={() => onSelectTab('supervised')}
        className="rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-[#374A67] bg-white p-3.5 sm:p-4 text-left shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Charge d&apos;encadrement
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold text-[#2C4B7C]">
          {profile.current_supervision_count} / {profile.maximum_supervision_capacity}
        </div>
        <div className="mt-2 h-1.5 w-full rounded bg-slate-200">
          <div
            className={`h-full rounded ${capPct >= 100 ? 'bg-red-600' : 'bg-[#0D6EFD]'}`}
            style={{ width: `${Math.min(100, capPct)}%` }}
          />
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {profile.remaining_capacity} place(s) restante(s)
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('requests')}
        className="rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-amber-500 bg-white p-3.5 sm:p-4 text-left shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Demandes en attente
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold text-amber-700">{pendingRequests.length}</div>
        <div className="mt-1 text-[11px] text-slate-500">À examiner</div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab(topicSelectionClosed ? 'juries' : 'topics')}
        className="rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-[#0D6EFD] bg-white p-3.5 sm:p-4 text-left shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {topicSelectionClosed ? 'Soutenances / Jurys' : 'Sujets publiés'}
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold text-[#2C4B7C]">
          {topicSelectionClosed ? juryAssignmentsCount : topicsCount}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {topicSelectionClosed ? 'Jurys assignés à évaluer' : 'Dans le catalogue PFE'}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('profile')}
        className="rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-emerald-600 bg-white p-3.5 sm:p-4 text-left shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Éligibilité Jurys
        </div>
        <div className="mt-1.5">
          <Badge variant={profile.is_jury_eligible ? 'green' : 'neutral'}>
            {profile.is_jury_eligible ? 'Éligible' : 'Non éligible'}
          </Badge>
        </div>
        <div className="mt-2 text-[11px] text-slate-500">
          Max jury : {profile.maximum_jury_capacity} · Dispos →
        </div>
      </button>
    </div>

    {pendingRequests.length > 0 && (
      <Card
        title={`Demandes d'encadrement en attente (${pendingRequests.length})`}
        actions={
          <Button size="sm" variant="secondary" onClick={() => onSelectTab('requests')}>
            Tout voir
          </Button>
        }
      >
        <div className="space-y-3">
          {pendingRequests.slice(0, 3).map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-[#F8FAFC] p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#2C4B7C]">{r.project_title}</span>
                  {r.compatibility_score !== null && (
                    <Badge variant="teal">Compatibilité {r.compatibility_score.toFixed(0)}%</Badge>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  Étudiant : <strong>{r.student_name}</strong> ({r.student_number}) · {r.project_domain}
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

    <CampaignCalendarCard calendar={pfeCalendar} />
    <DepartmentDocumentsCard />
  </div>
);
