import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, progressBarColor, statusBadgeVariant } from '../../../components/ui';
import { safeExternalHref } from '../../../utils/url';
import { t } from '../../../i18n/fr';

interface ProfessorSupervisedTabProps {
  supervised: any[];
  expandedMilestones: Record<number, boolean>;
  busyReorderId: number | null;
  onToggleExpandMilestones: (projectId: number) => void;
  onOpenWorkspace: (projectId: number) => void;
  onToggleDefenseEligible: (project: any) => void;
  onOpenStageModal: (projectId: number, milestone: any | null) => void;
  onMoveMilestone: (projectId: number, milestones: any[], index: number, delta: -1 | 1) => void;
  onDeleteMilestone: (projectId: number, milestone: any) => void;
  onOpenRevisionModal: (projectId: number, milestone: any) => void;
  onApproveMilestone: (projectId: number, milestoneId: number) => void;
}

export const ProfessorSupervisedTab: React.FC<ProfessorSupervisedTabProps> = ({
  supervised,
  expandedMilestones,
  busyReorderId,
  onToggleExpandMilestones,
  onOpenWorkspace,
  onToggleDefenseEligible,
  onOpenStageModal,
  onMoveMilestone,
  onDeleteMilestone,
  onOpenRevisionModal,
  onApproveMilestone,
}) => (
  <Card title={`Mes projets encadrés (${supervised.length})`}>
    {supervised.length === 0 ? (
      <EmptyState
        title="Aucun projet encadré actuellement"
        description="Acceptez une demande d'encadrement pour commencer le suivi d'un projet."
      />
    ) : (
      <div className="space-y-4">
        {supervised.map((p) => (
          <div key={p.id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-[#F8FAFC] p-4 hover:bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-[#21385C] leading-snug">{p.title}</h4>
                  <Badge variant={statusBadgeVariant(p.status)}>
                    {t.projectStatus[p.status] || p.status}
                  </Badge>
                </div>
                <div className="text-xs text-slate-600">
                  Étudiant : <strong>{p.student_name}</strong> ({p.student_number}) · {p.domain}
                  {p.team_member_names?.length > 0 && (
                    <span> · Groupe : {p.team_member_names.join(', ')}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span>
                    Avancement : <strong className="text-[#1E2D44]">{p.overall_progress_pct ?? 0}%</strong>
                    <span className="text-slate-400"> (attendu {p.expected_progress_pct ?? 0}%)</span>
                  </span>
                  {p.schedule_pace === 'BEHIND' && (
                    <span className="font-semibold text-red-700">· En retard sur planning</span>
                  )}
                  {p.schedule_pace === 'AHEAD' && (
                    <span className="font-semibold text-emerald-700">· En avance</span>
                  )}
                  {p.delayed_milestones_count > 0 && (
                    <span className="font-semibold text-red-700">
                      · {p.delayed_milestones_count} étape(s) en retard
                    </span>
                  )}
                  {p.defense_eligible && (
                    <span className="font-semibold text-emerald-700">· Autorisé soutenance ✓</span>
                  )}
                </div>
                <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${progressBarColor(
                      p.overall_progress_pct ?? 0
                    )}`}
                    style={{ width: `${Math.min(100, p.overall_progress_pct ?? 0)}%` }}
                  />
                </div>
              </div>

              <div className="flex w-full sm:w-auto flex-wrap gap-2">
                <Button size="sm" onClick={() => onOpenWorkspace(p.id)}>
                  <ExternalLink className="h-3.5 w-3.5" /> Ouvrir l&apos;espace projet
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onToggleDefenseEligible(p)}>
                  {p.defense_eligible ? 'Retirer autorisation' : 'Autoriser soutenance'}
                </Button>
              </div>
            </div>

            {p.milestones && p.milestones.length > 0 && (() => {
              const isExpanded = !!expandedMilestones[p.id];
              const approvedCount = p.milestones.filter((m: any) => m.status === 'APPROVED').length;
              return (
                <div className="mt-3 border-t border-[#D8DEE6] pt-3">
                  <button
                    type="button"
                    onClick={() => onToggleExpandMilestones(p.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between rounded-[4px] border border-[#D8DEE6] bg-white px-3 py-2 text-left text-xs font-bold text-[#3D4D6B] transition hover:bg-[#F0F4F8]"
                  >
                    <span className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-[#1E75AD]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-[#1E75AD]" />
                      )}
                      Suivi des étapes du mémoire
                      <span className="font-normal text-slate-500">
                        ({approvedCount}/{p.milestones.length} validées)
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#1E75AD]">
                      {isExpanded ? 'Masquer les détails' : 'Afficher les détails'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          Étapes initialisées par l&apos;administration — personnalisables (modifications tracées pour l&apos;administration).
                        </span>
                        <Button size="sm" variant="secondary" onClick={() => onOpenStageModal(p.id, null)}>
                          <Plus className="h-3.5 w-3.5" /> Ajouter une étape
                        </Button>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {p.milestones.map((m: any, mIdx: number) => (
                          <div
                            key={m.id}
                            className={`rounded-[4px] border bg-white p-3 text-xs ${
                              m.is_delayed ? 'border-red-300' : 'border-[#D8DEE6]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-[#1E2D44] leading-snug">{m.title}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className={`font-bold mr-1 ${
                                    (m.progress_pct ?? 0) <= 33
                                      ? 'text-red-600'
                                      : (m.progress_pct ?? 0) <= 66
                                      ? 'text-amber-600'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {m.progress_pct ?? 0}%
                                </span>
                                <button
                                  type="button"
                                  disabled={mIdx === 0 || busyReorderId !== null}
                                  onClick={() => onMoveMilestone(p.id, p.milestones, mIdx, -1)}
                                  title="Avancer cette étape"
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#21385C] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={mIdx === p.milestones.length - 1 || busyReorderId !== null}
                                  onClick={() => onMoveMilestone(p.id, p.milestones, mIdx, 1)}
                                  title="Reculer cette étape"
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#21385C] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenStageModal(p.id, m)}
                                  title="Modifier le titre / la date"
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#1E75AD]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                {p.milestones.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteMilestone(p.id, m)}
                                    title="Supprimer cette étape"
                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full transition-all duration-300 ${progressBarColor(
                                  m.progress_pct ?? 0
                                )}`}
                                style={{ width: `${m.progress_pct ?? 0}%` }}
                              />
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1">
                                <Badge variant={statusBadgeVariant(m.status)}>
                                  {t.milestoneStatus[m.status] || m.status}
                                </Badge>
                                {m.is_delayed && <Badge variant="red">En retard</Badge>}
                              </div>
                              <div className="flex gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => onOpenRevisionModal(p.id, m)}
                                >
                                  Évaluer (%)
                                </Button>
                                {m.status !== 'APPROVED' && (
                                  <Button size="sm" onClick={() => onApproveMilestone(p.id, m.id)}>
                                    Valider
                                  </Button>
                                )}
                              </div>
                            </div>
                            {m.deliverable_link && safeExternalHref(m.deliverable_link) && (
                              <div className="mt-1.5 truncate text-[11px]">
                                Livrable :{' '}
                                <a
                                  href={safeExternalHref(m.deliverable_link)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#1E75AD] underline"
                                >
                                  {m.deliverable_link}
                                </a>
                              </div>
                            )}
                            {m.professor_feedback && (
                              <div className="mt-1 text-[11px] italic text-slate-600">
                                Remarque : {m.professor_feedback}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ))}
      </div>
    )}
  </Card>
);
