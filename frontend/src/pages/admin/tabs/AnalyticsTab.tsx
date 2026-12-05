import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ArrowRight, Award, Calendar, FolderKanban, GraduationCap, Lock } from 'lucide-react';
import { Button, Card } from '../../../components/ui';
import { AdminAnalytics, CampaignPhasesState } from '../../../types';

const CHART_COLORS = ['#374A67', '#0D6EFD', '#2BA6E0', '#1E6E43', '#D97706', '#2C4B7C', '#64748B'];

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
      label: 'Étudiants sans encadrant',
      count: studentsWithoutSupervisorCount ?? analytics.kpis.projects_awaiting_supervisor,
      hint: 'Consulter & filtrer les étudiants en attente',
      cta: 'Voir les étudiants',
      target: 'students',
      icon: <GraduationCap className="h-4 w-4 text-[#0D6EFD]" />,
      accent: 'border-l-[#0D6EFD]',
    },
    {
      label: 'Projets & éligibilité soutenance',
      count: analytics.kpis.registered_projects - analytics.kpis.projects_ready_for_defense,
      hint: `${analytics.kpis.projects_ready_for_defense} prêt(s) sur ${analytics.kpis.registered_projects} projet(s)`,
      cta: 'Gérer les projets',
      target: 'projects',
      icon: <FolderKanban className="h-4 w-4 text-amber-600" />,
      accent: 'border-l-amber-500',
    },
    {
      label: 'Soutenances à planifier',
      count: analytics.kpis.unscheduled_defenses,
      hint: `${analytics.kpis.scheduled_defenses} soutenance(s) déjà planifiée(s)`,
      cta: 'Ouvrir Jurys',
      target: 'jury',
      icon: <Calendar className="h-4 w-4 text-teal-600" />,
      accent: 'border-l-teal-600',
    },
    {
      label: 'Notes à approuver',
      count: pendingApprovalsCount,
      hint: 'Validation officielle & publication des PV',
      cta: 'Voir Notes',
      target: 'evaluations',
      icon: <Award className="h-4 w-4 text-emerald-700" />,
      accent: 'border-l-emerald-600',
    },
  ];

  return (
    <div className="space-y-5">
      {!campaignPhases.team_formation_open && !campaignPhases.topic_selection_open && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0D6EFD] shrink-0" />
            <span>
              <strong>Mode Campagne Actif :</strong> Formation des groupes &amp; choix des sujets{' '}
              <strong>clôturés</strong> · <strong>Encadrement, Soutenances &amp; Notes actifs</strong>.
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => onNavigate('allocation')}>
              Affecter Encadrants
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('jury')}>
              Créneaux &amp; Jurys
            </Button>
            <Button size="sm" onClick={() => onNavigate('evaluations')}>
              Saisir Notes PV
            </Button>
          </div>
        </div>
      )}

      {/* Priority Quick Actions Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={() => onNavigate(qa.target)}
            className={`group flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-l-4 ${qa.accent} bg-white p-3.5 text-left transition-all hover:border-[#0D6EFD]/50 hover:shadow-md`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#2C4B7C]">
                {qa.icon}
                {qa.label}
              </span>
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-extrabold text-[#223247]">
                {Math.max(0, qa.count)}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">{qa.hint}</p>
            <div className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0D6EFD] group-hover:translate-x-0.5 transition-transform">
              {qa.cta} <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Étudiants inscrits', value: analytics.kpis.total_students, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]', target: 'students' },
          { label: 'Enseignants', value: analytics.kpis.total_professors, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]', target: 'professors' },
          { label: 'Projets enregistrés', value: analytics.kpis.registered_projects, color: 'text-[#0D6EFD]', border: 'border-t-[#0D6EFD]', target: 'projects' },
          {
            label: 'Capacité disponible',
            value: `${analytics.kpis.available_supervision_capacity} / ${analytics.kpis.total_supervision_capacity}`,
            color: 'text-emerald-700',
            border: 'border-t-emerald-600',
            target: 'professors',
          },
          { label: 'Demandes en attente', value: analytics.kpis.pending_supervision_requests, color: 'text-amber-700', border: 'border-t-amber-500', target: 'projects' },
          { label: 'Demandes acceptées', value: analytics.kpis.accepted_supervision_requests, color: 'text-emerald-700', border: 'border-t-emerald-600', target: 'projects' },
          { label: 'Projets sans encadrant', value: analytics.kpis.projects_awaiting_supervisor, color: 'text-amber-700', border: 'border-t-amber-500', target: 'allocation' },
          { label: 'Prêts pour soutenance', value: analytics.kpis.projects_ready_for_defense, color: 'text-[#0D6EFD]', border: 'border-t-[#2BA6E0]', target: 'jury' },
          { label: 'Soutenances planifiées', value: analytics.kpis.scheduled_defenses, color: 'text-emerald-700', border: 'border-t-emerald-600', target: 'jury' },
          {
            label: 'Soutenances non planifiées',
            value: analytics.kpis.unscheduled_defenses,
            color: analytics.kpis.unscheduled_defenses > 0 ? 'text-red-700' : 'text-slate-500',
            border: analytics.kpis.unscheduled_defenses > 0 ? 'border-t-red-500' : 'border-t-slate-300',
            target: 'jury',
          },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate(k.target)}
            className={`min-w-0 rounded-[6px] border border-[#D8DEE6] border-t-[3px] ${k.border} bg-white px-3 py-3 sm:px-4 sm:py-3.5 text-left shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer`}
          >
            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-slate-500 leading-tight">{k.label}</div>
            <div className={`mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight ${k.color}`}>{k.value}</div>
          </button>
        ))}
      </div>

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
                <Bar dataKey="count" name="Projets" fill="#0D7377" radius={[0, 3, 3, 0]} />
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
                <Bar dataKey="current" name="Encadrements actuels" fill="#374A67" radius={[3, 3, 0, 0]} />
                <Bar dataKey="remaining" name="Capacité libre" fill="#0D6EFD" radius={[3, 3, 0, 0]} />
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
                <Bar dataKey="count" name="Occurrences projets" fill="#2BA6E0" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
};
