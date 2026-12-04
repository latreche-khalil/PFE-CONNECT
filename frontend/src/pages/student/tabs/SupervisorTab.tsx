import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ExternalLink } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ScoreBar, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ProjectItem } from '../../../types';

interface Props {
  supervisedProject: ProjectItem | null;
  defenseSchedule: any | null;
  publishedGrade: any | null;
  onOpenMilestoneModal: (projectId: number, milestone: any) => void;
  onNavigate: (tab: string) => void;
}

export const SupervisorTab: React.FC<Props> = ({
  supervisedProject, defenseSchedule, publishedGrade, onOpenMilestoneModal, onNavigate,
}) => {
  const navigate = useNavigate();
  if (!supervisedProject) {
    return (
      <div className="space-y-5">
        <EmptyState
          title="Aucun encadrant confirmé pour le moment"
          description="Dès qu'un enseignant acceptera votre demande, ses coordonnées et vos jalons de suivi apparaîtront ici."
          action={<Button onClick={() => onNavigate('find-supervisor')}>Découvrir des encadrants</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Supervisor Info */}
      <Card title="Mon encadrant académique">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-lg font-bold text-[#2C4B7C]">{supervisedProject.supervisor_name}</div>
            <div className="text-sm text-slate-600">{supervisedProject.supervisor_specialization}</div>
            <div className="mt-1 font-mono text-xs text-[#0D6EFD]">{supervisedProject.supervisor_email}</div>
          </div>
          <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
            <div className="font-semibold text-[#2C4B7C]">Projet encadré</div>
            <div className="mt-1 text-slate-700">{supervisedProject.title}</div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <Badge variant={statusBadgeVariant(supervisedProject.status)}>
                {t.projectStatus[supervisedProject.status] || supervisedProject.status}
              </Badge>
              <Button size="sm" onClick={() => navigate(`/projects/${supervisedProject.id}`)}>
                <ExternalLink className="h-3.5 w-3.5" /> Ouvrir l&apos;espace projet
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Milestones */}
      <Card
        title="Avancement détaillé du PFE (7 étapes officielles)"
        subtitle={`Avancement global : ${supervisedProject.overall_progress_pct ?? 0}% · Jalons en retard : ${supervisedProject.delayed_milestones_count ?? 0}`}
        actions={
          <Badge variant={supervisedProject.health_status === 'DELAYED' ? 'red' : supervisedProject.health_status === 'AT_RISK' ? 'amber' : 'green'}>
            {supervisedProject.health_status === 'DELAYED' ? 'Retard détecté' : supervisedProject.health_status === 'AT_RISK' ? 'Révision demandée' : 'Dans les délais'}
          </Badge>
        }
      >
        <div className="mb-4 space-y-2.5 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
          <ScoreBar label="Avancement réel (évalué par l'encadrant)" value={supervisedProject.overall_progress_pct ?? 0} />
          <ScoreBar label="Avancement attendu à ce jour" value={(supervisedProject as any).expected_progress_pct ?? 0} />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-600">
            <span>
              Écart réel vs attendu :{' '}
              <strong className={((supervisedProject as any).progress_delta_pct ?? 0) < 0 ? 'text-red-700' : 'text-emerald-700'}>
                {((supervisedProject as any).progress_delta_pct ?? 0) >= 0 ? '+' : ''}{(supervisedProject as any).progress_delta_pct ?? 0}%
              </strong>
            </span>
            <Badge variant={(supervisedProject as any).schedule_pace === 'BEHIND' ? 'red' : (supervisedProject as any).schedule_pace === 'AHEAD' ? 'green' : 'teal'}>
              {(supervisedProject as any).schedule_pace === 'BEHIND' ? 'En retard sur le planning' : (supervisedProject as any).schedule_pace === 'AHEAD' ? 'En avance sur le planning' : 'Rythme conforme au planning'}
            </Badge>
          </div>
        </div>

        <div className="space-y-3">
          {supervisedProject.milestones.map((m) => (
            <div
              key={m.id}
              className={`rounded-[4px] border p-4 ${m.is_delayed ? 'border-red-300 bg-red-50/40' : m.status === 'REVISION_REQUESTED' ? 'border-amber-300 bg-amber-50/40' : 'border-[#D8DEE6] bg-[#F8FAFC]'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#2C4B7C]">{m.title}</span>
                    <Badge variant={statusBadgeVariant(m.status)}>{t.milestoneStatus[m.status] || m.status}</Badge>
                    <Badge variant="navy">{m.progress_pct}%</Badge>
                    {m.is_delayed && <Badge variant="red">En retard</Badge>}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {m.description} {m.due_date ? `· Échéance : ${m.due_date}` : ''}
                  </div>
                  <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full ${m.status === 'APPROVED' ? 'bg-emerald-600' : m.is_delayed ? 'bg-red-600' : 'bg-[#0D6EFD]'}`}
                      style={{ width: `${m.progress_pct}%` }}
                    />
                  </div>
                  {m.deliverable_link && (
                    <div className="mt-1.5 text-xs">
                      <strong>Livrable :</strong>{' '}
                      <a href={m.deliverable_link} target="_blank" rel="noreferrer" className="text-[#0D6EFD] underline">
                        {m.deliverable_link}
                      </a>
                    </div>
                  )}
                  {m.professor_feedback && (
                    <div className="mt-2 rounded border border-[#B6D4FE] bg-white px-3 py-2 text-xs text-[#223247]">
                      <strong>Remarque de l&apos;encadrant :</strong> {m.professor_feedback}
                    </div>
                  )}
                </div>
                {m.status !== 'APPROVED' && (
                  <Button size="sm" variant="secondary"
                    onClick={() => onOpenMilestoneModal(supervisedProject.id, m)}>
                    Soumettre livrable
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Defense Schedule */}
      <Card title="Soutenance & Commission de Jury">
        {defenseSchedule ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                <div className="flex items-center gap-1.5 font-bold uppercase text-[11px] text-[#374A67]">
                  <Calendar className="h-3.5 w-3.5 text-[#0D6EFD]" /> Date &amp; Horaire
                </div>
                <div className="mt-1 font-bold text-[#2C4B7C]">
                  {defenseSchedule.date} · {defenseSchedule.start_time}–{defenseSchedule.end_time}
                </div>
              </div>
              <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                <div className="font-bold uppercase text-[11px] text-[#374A67]">Salle</div>
                <div className="mt-1 font-bold text-[#2C4B7C]">{defenseSchedule.room_name} ({defenseSchedule.room_building})</div>
              </div>
              <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                <div className="font-bold uppercase text-[11px] text-[#374A67]">Jury</div>
                <div className="mt-1 font-bold text-emerald-700">{defenseSchedule.jury_members.length} membres affectés</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {defenseSchedule.jury_members.map((jm: any) => (
                <div key={jm.professor_id} className="inline-flex items-center gap-1.5 rounded border border-[#D8DEE6] bg-white px-2.5 py-1.5 text-xs">
                  <Badge variant={jm.role === 'PRESIDENT' ? 'navy' : jm.role === 'SUPERVISOR' ? 'green' : 'teal'}>
                    {t.juryRole[jm.role] || jm.role}
                  </Badge>
                  <span className="font-semibold text-[#2C4B7C]">{jm.professor_name}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            Votre soutenance n&apos;est pas encore planifiée. Votre date, salle et jury apparaîtront ici dès publication du planning.
          </p>
        )}
      </Card>

      {/* Grade */}
      <Card title="Note de soutenance & appréciation du jury">
        {publishedGrade?.is_published && publishedGrade.defense_result ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-emerald-300 bg-emerald-50/70 p-4">
              <div>
                <div className="text-xs font-semibold uppercase text-emerald-800">Note finale officielle validée</div>
                <div className="mt-1 text-3xl font-extrabold text-[#223247]">
                  {publishedGrade.defense_result.final_score.toFixed(2)} / 20
                </div>
              </div>
              <Badge variant="green" className="px-4 py-1.5 text-sm">
                Mention : {publishedGrade.defense_result.mention}
              </Badge>
            </div>
            {publishedGrade.defense_result.organized_feedback?.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-[#374A67]">Synthèse organisée des observations du jury</div>
                {publishedGrade.defense_result.organized_feedback.map((fb: any, i: number) => (
                  <div key={i} className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2C4B7C]">{t.juryRole[fb.role] || fb.role} — {fb.professor_name}</span>
                      <Badge variant="navy">{fb.score}/20</Badge>
                    </div>
                    <p className="mt-1 text-slate-700">{fb.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            {publishedGrade?.status_message || 'Les résultats officiels de soutenance apparaîtront ici dès validation par le département.'}
          </p>
        )}
      </Card>
    </div>
  );
};
