import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Lock } from 'lucide-react';
import { Button, Card } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { AdminAnalytics, CampaignPhasesState } from '../../../types';

const CHART_COLORS = ['#374A67', '#0D6EFD', '#2BA6E0', '#1E6E43', '#D97706', '#2C4B7C', '#64748B'];

interface Props {
  analytics: AdminAnalytics;
  campaignPhases: CampaignPhasesState;
  deptName: string;
  acadYear: string;
  onNavigate: (tab: string) => void;
}

export const AnalyticsTab: React.FC<Props> = ({
  analytics,
  campaignPhases,
  deptName,
  acadYear,
  onNavigate,
}) => {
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

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Étudiants inscrits', value: analytics.kpis.total_students, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]' },
          { label: 'Enseignants', value: analytics.kpis.total_professors, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]' },
          { label: 'Projets enregistrés', value: analytics.kpis.registered_projects, color: 'text-[#0D6EFD]', border: 'border-t-[#0D6EFD]' },
          {
            label: 'Capacité disponible',
            value: `${analytics.kpis.available_supervision_capacity} / ${analytics.kpis.total_supervision_capacity}`,
            color: 'text-emerald-700',
            border: 'border-t-emerald-600',
          },
          { label: 'Demandes en attente', value: analytics.kpis.pending_supervision_requests, color: 'text-amber-700', border: 'border-t-amber-500' },
          { label: 'Demandes acceptées', value: analytics.kpis.accepted_supervision_requests, color: 'text-emerald-700', border: 'border-t-emerald-600' },
          { label: 'Projets sans encadrant', value: analytics.kpis.projects_awaiting_supervisor, color: 'text-amber-700', border: 'border-t-amber-500' },
          { label: 'Prêts pour soutenance', value: analytics.kpis.projects_ready_for_defense, color: 'text-[#0D6EFD]', border: 'border-t-[#2BA6E0]' },
          { label: 'Soutenances planifiées', value: analytics.kpis.scheduled_defenses, color: 'text-emerald-700', border: 'border-t-emerald-600' },
          {
            label: 'Soutenances non planifiées',
            value: analytics.kpis.unscheduled_defenses,
            color: analytics.kpis.unscheduled_defenses > 0 ? 'text-red-700' : 'text-slate-500',
            border: analytics.kpis.unscheduled_defenses > 0 ? 'border-t-red-500' : 'border-t-slate-300',
          },
        ].map((k) => (
          <div
            key={k.label}
            className={`rounded-[6px] border border-[#D8DEE6] border-t-[3px] ${k.border} bg-white px-4 py-3.5 shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-shadow hover:shadow-md`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{k.label}</div>
            <div className={`mt-1.5 text-2xl font-extrabold tracking-tight ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Projets par domaine">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.charts.projects_by_domain} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis dataKey="domain" type="category" width={145} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Projets" fill="#0D7377" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Statuts des projets">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.charts.projects_by_status}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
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

        <Card title="Charge d'encadrement (Top 15)">
          <div className="h-72">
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

        <Card title="Compétences demandées (Top 12)">
          <div className="h-72">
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
  );
};
