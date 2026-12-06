import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ArrowRight, Award, Calendar, FolderKanban, GraduationCap, Lock } from 'lucide-react';
import { Button, Card } from '../../../components/ui';
import { AdminAnalytics, CampaignPhasesState } from '../../../types';

const CHART_COLORS = ['#3D4D6B', '#34A4DF', '#21385C', '#1E6E43', '#D97706', '#64748B'];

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
  const quickActions = [
    {
      label: 'Sans encadrant',
      count: studentsWithoutSupervisorCount ?? analytics.kpis.projects_awaiting_supervisor,
      hint: 'Étudiants en attente',
      cta: 'Voir les étudiants',
      target: 'students',
      icon: <GraduationCap className="h-4 w-4 text-[#2896D3]" />,
      accent: 'border-l-[#3D4D6B]',
    },
    {
      label: 'Éligibilité soutenance',
      count: analytics.kpis.registered_projects - analytics.kpis.projects_ready_for_defense,
      hint: `${analytics.kpis.projects_ready_for_defense} / ${analytics.kpis.registered_projects} prêt(s)`,
      cta: 'Gérer les projets',
      target: 'projects',
      icon: <FolderKanban className="h-4 w-4 text-amber-600" />,
      accent: 'border-l-amber-500',
    },
    {
      label: 'Soutenances à planifier',
      count: analytics.kpis.unscheduled_defenses,
      hint: `${analytics.kpis.scheduled_defenses} déjà planifiée(s)`,
      cta: 'Ouvrir Jurys',
      target: 'jury',
      icon: <Calendar className="h-4 w-4 text-[#34A4DF]" />,
      accent: 'border-l-[#34A4DF]',
    },
    {
      label: 'Notes à approuver',
      count: pendingApprovalsCount,
      hint: 'Validation & PV officiels',
      cta: 'Voir Notes',
      target: 'evaluations',
      icon: <Award className="h-4 w-4 text-emerald-700" />,
      accent: 'border-l-emerald-600',
    },
  ];

  const coreKpis = [
    {
      label: 'Étudiants',
      value: analytics.kpis.total_students,
      color: 'text-[#21385C]',
      border: 'border-t-[#3D4D6B]',
      target: 'students',
    },
    {
      label: 'Enseignants',
      value: analytics.kpis.total_professors,
      color: 'text-[#21385C]',
      border: 'border-t-[#3D4D6B]',
      target: 'professors',
    },
    {
      label: 'Projets PFE',
      value: analytics.kpis.registered_projects,
      color: 'text-[#1E75AD]',
      border: 'border-t-[#34A4DF]',
      target: 'projects',
    },
    {
      label: 'Capacité libre',
      value: `${analytics.kpis.available_supervision_capacity} / ${analytics.kpis.total_supervision_capacity}`,
      color: 'text-emerald-700',
      border: 'border-t-emerald-600',
      target: 'professors',
    },
    {
      label: 'Demandes en attente',
      value: analytics.kpis.pending_supervision_requests,
      color: 'text-amber-700',
      border: 'border-t-amber-500',
      target: 'projects',
    },
  ];

  return (
    <div className="space-y-5">
      {!campaignPhases.team_formation_open && !campaignPhases.topic_selection_open && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-[#EBF6FC] px-4 py-2.5 text-xs text-[#1E2D44]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#3D4D6B] shrink-0" />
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

      {/* Priority Quick Actions (4 Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={() => onNavigate(qa.target)}
            className={`univ-card-hover group flex flex-col justify-between rounded-[6px] border border-[#CFD9E6] border-l-4 ${qa.accent} bg-white p-3.5 text-left`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#21385C]">
                {qa.icon}
                {qa.label}
              </span>
              <span className="font-heading rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#21385C]">
                {Math.max(0, qa.count)}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-[#2E415B]">{qa.hint}</p>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1E75AD] group-hover:text-[#21385C]">
              {qa.cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        ))}
      </div>

      {/* Single Clean Core KPI Row (5 Non-Duplicate Metrics) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {coreKpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate(k.target)}
            className={`univ-card-hover min-w-0 rounded-[6px] border border-[#CFD9E6] border-t-[3px] ${k.border} bg-white px-3.5 py-3 text-left cursor-pointer`}
          >
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-[#2E415B] leading-tight">
              {k.label}
            </div>
            <div className={`font-heading mt-1 text-xl sm:text-2xl font-bold tracking-tight ${k.color}`}>
              {k.value}
            </div>
          </button>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <Card title="Projets par domaine">
            <div className="h-60 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.charts.projects_by_domain} layout="vertical" margin={{ left: 8, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis dataKey="domain" type="category" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Projets" fill="#3D4D6B" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="min-w-0">
          <Card title="Statuts des projets">
            <div className="h-60 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.charts.projects_by_status}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={78}
                    label
                  >
                    {analytics.charts.projects_by_status.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="min-w-0">
          <Card title="Charge d'encadrement (Top 15)">
            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...analytics.charts.supervision_workload]
                    .sort((a, b) => b.current - a.current)
                    .slice(0, 15)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={75} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="current" name="Encadrements actuels" fill="#3D4D6B" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="remaining" name="Capacité libre" fill="#34A4DF" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="min-w-0">
          <Card title="Compétences demandées (Top 12)">
            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.charts.skill_demand}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="skill" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Occurrences projets" fill="#34A4DF" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
