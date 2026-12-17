import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, BarChart3, Calendar, FolderKanban, GraduationCap, Lock, Users } from 'lucide-react';
import { Button } from '../../../components/ui';
import {
  EditorialDonutChart,
  SortedBarsChart,
  StackedWorkloadChart,
} from '../../../components/charts';
import { AdminAnalytics, CampaignPhasesState } from '../../../types';

const STATUS_CHART_COLORS: Record<string, string> = {
  DRAFT: '#FBBF24',             // Ambre doux (Brouillon)
  SUBMITTED: '#60A5FA',         // Bleu clair (Soumis)
  SUPERVISED: '#38BDF8',        // Bleu ciel (Encadré)
  IN_PROGRESS: '#818CF8',       // Indigo doux (En cours)
  READY_FOR_DEFENSE: '#34D399', // Vert menthe (Prêt soutenance)
  SCHEDULED: '#2DD4BF',         // Turquoise clair (Planifié)
  DEFENDED: '#10B981',          // Vert franc (Soutenu)
  ARCHIVED: '#CBD5E1',          // Gris clair (Archivé)
};

const FALLBACK_CHART_COLORS = ['#60A5FA', '#34D399', '#FBBF24', '#38BDF8', '#818CF8', '#F87171'];

function getActionBadgeTone(count: number, totalBase?: number): string {
  if (count <= 0) {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  const highRatio = totalBase && totalBase > 0 ? count / totalBase >= 0.45 : false;
  if (count >= 10 || highRatio) {
    return 'border border-red-200 bg-red-50 text-red-700';
  }
  return 'border border-amber-200 bg-amber-50 text-amber-700';
}

interface Props {
  analytics: AdminAnalytics;
  campaignPhases: CampaignPhasesState;
  deptName: string;
  acadYear: string;
  pendingApprovalsCount?: number;
  studentsWithoutSupervisorCount?: number;
  onNavigate: (tab: string) => void;
}

export const AnalyticsTab: React.FC<Props> = ({
  analytics,
  campaignPhases,
  pendingApprovalsCount = 0,
  studentsWithoutSupervisorCount,
  onNavigate,
}) => {
  const [chartView, setChartView] = useState<'projects' | 'workload'>('projects');

  const awaitingSupCount = studentsWithoutSupervisorCount ?? analytics.kpis.projects_awaiting_supervisor;
  const notReadyCount = Math.max(0, analytics.kpis.registered_projects - analytics.kpis.projects_ready_for_defense);
  const totalCap = analytics.kpis.total_supervision_capacity;
  const freeCap = analytics.kpis.available_supervision_capacity;
  const freeCapRatio = totalCap > 0 ? freeCap / totalCap : 0;

  const quickActions = [
    {
      label: 'Sans encadrant',
      count: awaitingSupCount,
      totalBase: analytics.kpis.total_students,
      hint: 'Étudiants en attente',
      cta: 'Étudiants',
      target: 'students',
      icon: <GraduationCap className="h-4 w-4 text-[#3D4D6B]" />,
    },
    {
      label: 'Éligibilité soutenance',
      count: notReadyCount,
      totalBase: analytics.kpis.registered_projects,
      hint: `${analytics.kpis.projects_ready_for_defense} / ${analytics.kpis.registered_projects} prêt(s)`,
      cta: 'Projets',
      target: 'projects',
      icon: <FolderKanban className="h-4 w-4 text-[#3D4D6B]" />,
    },
    {
      label: 'Soutenances à planifier',
      count: analytics.kpis.unscheduled_defenses,
      totalBase: analytics.kpis.unscheduled_defenses + analytics.kpis.scheduled_defenses,
      hint: `${analytics.kpis.scheduled_defenses} planifiée(s)`,
      cta: 'Jurys',
      target: 'jury',
      icon: <Calendar className="h-4 w-4 text-[#3D4D6B]" />,
    },
    {
      label: 'Notes à approuver',
      count: pendingApprovalsCount,
      totalBase: Math.max(1, analytics.kpis.scheduled_defenses),
      hint: 'Validation & PV officiels',
      cta: 'Notes PV',
      target: 'evaluations',
      icon: <Award className="h-4 w-4 text-[#3D4D6B]" />,
    },
  ];

  const capacityTone =
    freeCap <= 0 || freeCap < analytics.kpis.projects_awaiting_supervisor
      ? 'text-red-600'
      : freeCapRatio < 0.25
      ? 'text-amber-600'
      : 'text-emerald-600';

  const pendingReqTone =
    analytics.kpis.pending_supervision_requests === 0
      ? 'text-emerald-600'
      : analytics.kpis.pending_supervision_requests <= 5
      ? 'text-amber-600'
      : 'text-red-600';

  const inlineMetrics = [
    {
      label: 'Étudiants',
      value: analytics.kpis.total_students,
      target: 'students',
      tone: analytics.kpis.total_students === 0 ? 'text-red-600' : 'text-[#21385C]',
    },
    {
      label: 'Enseignants',
      value: analytics.kpis.total_professors,
      target: 'professors',
      tone: analytics.kpis.total_professors === 0 ? 'text-red-600' : 'text-[#21385C]',
    },
    {
      label: 'Projets PFE',
      value: analytics.kpis.registered_projects,
      target: 'projects',
      tone: analytics.kpis.registered_projects === 0 ? 'text-red-600' : 'text-emerald-700',
    },
    {
      label: 'Capacité libre',
      value: `${freeCap} / ${totalCap}`,
      target: 'professors',
      tone: capacityTone,
    },
    {
      label: 'Demandes en attente',
      value: analytics.kpis.pending_supervision_requests,
      target: 'projects',
      tone: pendingReqTone,
    },
  ];

  const domainBarsData = useMemo(
    () =>
      (analytics.charts.projects_by_domain || []).map((d) => ({
        label: d.domain,
        value: d.count,
      })),
    [analytics.charts.projects_by_domain]
  );

  const statusDonutData = useMemo(
    () =>
      (analytics.charts.projects_by_status || []).map((entry, idx) => ({
        key: entry.status || String(idx),
        label: entry.label,
        value: entry.count,
        color:
          STATUS_CHART_COLORS[entry.status] ||
          FALLBACK_CHART_COLORS[idx % FALLBACK_CHART_COLORS.length],
      })),
    [analytics.charts.projects_by_status]
  );

  const skillBarsData = useMemo(
    () =>
      (analytics.charts.skill_demand || []).map((s) => ({
        label: s.skill,
        value: s.count,
      })),
    [analytics.charts.skill_demand]
  );

  return (
    <div className="space-y-4">
      {!campaignPhases.team_formation_open && !campaignPhases.topic_selection_open && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] px-4 py-2 text-xs text-[#1E2D44]">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#3D4D6B] shrink-0" />
            <span>
              <strong>Campagne active :</strong> groupes &amp; sujets clôturés · encadrement, soutenances et notes ouverts.
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => onNavigate('allocation')}>
              Affectation IA
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('jury')}>
              Jurys
            </Button>
            <Button size="sm" onClick={() => onNavigate('evaluations')}>
              Notes PV
            </Button>
          </div>
        </div>
      )}

      {/* 4 Priority Action Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={() => onNavigate(qa.target)}
            className="univ-card-hover group flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white px-3.5 py-3 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#21385C]">
                {qa.icon}
                {qa.label}
              </span>
              <span
                className={`font-heading rounded-full px-2.5 py-0.5 text-xs font-bold ${getActionBadgeTone(
                  Math.max(0, qa.count),
                  qa.totalBase
                )}`}
              >
                {Math.max(0, qa.count)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-[#2E415B]">{qa.hint}</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E75AD] group-hover:text-[#21385C]">
                {qa.cta} <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Slim Single-Line Core Metrics Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          {inlineMetrics.map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => onNavigate(m.target)}
              className="inline-flex items-center gap-1.5 text-[#2E415B] transition-colors hover:text-[#1E75AD]"
            >
              <strong className={`font-heading text-sm font-bold ${m.tone}`}>{m.value}</strong>
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Clean 2-View Chart Toggle */}
        <div className="inline-flex rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] p-0.5 text-xs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={chartView === 'projects'}
            onClick={() => setChartView('projects')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 font-semibold transition-colors ${
              chartView === 'projects'
                ? 'bg-[#2E8BC0] text-white'
                : 'text-[#21385C] hover:bg-white'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Projets &amp; Domaines
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={chartView === 'workload'}
            onClick={() => setChartView('workload')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 font-semibold transition-colors ${
              chartView === 'workload'
                ? 'bg-[#2E8BC0] text-white'
                : 'text-[#21385C] hover:bg-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Charge &amp; Compétences
          </button>
        </div>
      </div>

      {/* Focused 2-Chart Grid (Chartreuse-style editorial SVG charts with motion & PNG export) */}
      {chartView === 'projects' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <SortedBarsChart
              title="Projets par domaine"
              unitLabel="projets"
              data={domainBarsData}
              barColor="#60A5FA"
              highlightColor="#2E8BC0"
              maxItems={12}
              exportFilename="projets_par_domaine.png"
            />
          </div>

          <div className="min-w-0">
            <EditorialDonutChart
              title="Statuts des projets"
              unitLabel="projets"
              data={statusDonutData}
              exportFilename="statuts_des_projets.png"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <StackedWorkloadChart
              title="Charge d'encadrement (Top 15)"
              data={analytics.charts.supervision_workload || []}
              maxItems={15}
              exportFilename="charge_encadrement.png"
            />
          </div>

          <div className="min-w-0">
            <SortedBarsChart
              title="Compétences demandées (Top 12)"
              unitLabel="occurrences"
              data={skillBarsData}
              barColor="#38BDF8"
              highlightColor="#2E8BC0"
              maxItems={12}
              exportFilename="competences_demandees.png"
            />
          </div>
        </div>
      )}
    </div>
  );
};
