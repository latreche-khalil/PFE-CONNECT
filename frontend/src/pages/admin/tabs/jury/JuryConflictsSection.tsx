import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { StackedWorkloadChart } from '../../../../components/charts';
import { Button, Card, EmptyState } from '../../../../components/ui';
import { ScheduleResponse } from '../../../../types';

interface Props {
  projects: any[];
  professors: any[];
  conflicts: any[];
  displayedSchedule: ScheduleResponse | null;
  isPreviewMode: boolean;
  conflictProjId: number;
  conflictProfId: number;
  conflictReason: string;
  onConflictProjIdChange: (v: number) => void;
  onConflictProfIdChange: (v: number) => void;
  onConflictReasonChange: (v: string) => void;
  onAddConflict: (e: React.FormEvent) => void;
  onDeleteConflict: (id: number) => void;
}

export const JuryConflictsSection: React.FC<Props> = ({
  projects,
  professors,
  conflicts,
  displayedSchedule,
  isPreviewMode,
  conflictProjId,
  conflictProfId,
  conflictReason,
  onConflictProjIdChange,
  onConflictProfIdChange,
  onConflictReasonChange,
  onAddConflict,
  onDeleteConflict,
}) => {
  const [showAddConflictForm, setShowAddConflictForm] = useState(false);

  const workloadStats = useMemo(() => {
    const dist = displayedSchedule?.workload_distribution || [];
    if (dist.length === 0) return null;
    const counts = dist.map((w) => w.assigned_jury_count);
    const total = counts.reduce((a, b) => a + b, 0);
    return {
      avg: (total / dist.length).toFixed(1),
      max: Math.max(...counts),
      min: Math.min(...counts),
    };
  }, [displayedSchedule]);

  const workloadChartData = useMemo(
    () =>
      (displayedSchedule?.workload_distribution || []).map((w) => ({
        name: w.full_name,
        current: w.assigned_jury_count,
        remaining: Math.max(0, w.maximum_jury_capacity - w.assigned_jury_count),
        capacity: w.maximum_jury_capacity,
      })),
    [displayedSchedule]
  );

  const canSubmitConflict =
    projects.length > 0 &&
    professors.length > 0 &&
    conflictProjId > 0 &&
    conflictProfId > 0 &&
    conflictReason.trim().length >= 3;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conflicts */}
        <div className="min-w-0 lg:col-span-5">
          <Card
            title={`Conflits d'intérêt (${conflicts.length})`}
            actions={
              <Button
                size="sm"
                variant={showAddConflictForm ? 'secondary' : 'primary'}
                onClick={() => setShowAddConflictForm((v) => !v)}
              >
                {showAddConflictForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Fermer
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Déclarer
                  </>
                )}
              </Button>
            }
          >
            <div className="space-y-3">
              {showAddConflictForm && (
                <form
                  onSubmit={onAddConflict}
                  className="space-y-2.5 rounded-[6px] border border-[#BFE4F7] bg-[#F8FAFC] p-3.5"
                >
                  <div>
                    <label className="label-field">
                      Projet concerné <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={conflictProjId}
                      disabled={projects.length === 0}
                      onChange={(e) => onConflictProjIdChange(Number(e.target.value))}
                      className="input-field bg-white text-xs"
                    >
                      {projects.length === 0 ? (
                        <option value={0}>Aucun projet disponible</option>
                      ) : (
                        projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            #{p.id} — {p.title.slice(0, 48)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="label-field">
                      Enseignant à exclure <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={conflictProfId}
                      disabled={professors.length === 0}
                      onChange={(e) => onConflictProfIdChange(Number(e.target.value))}
                      className="input-field bg-white text-xs"
                    >
                      {professors.length === 0 ? (
                        <option value={0}>Aucun enseignant disponible</option>
                      ) : (
                        professors.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="label-field">
                      Motif de la restriction <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      minLength={3}
                      value={conflictReason}
                      onChange={(e) => onConflictReasonChange(e.target.value)}
                      placeholder="Ex. Lien familial, co-encadrement externe..."
                      className="input-field bg-white text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setShowAddConflictForm(false)}>
                      Annuler
                    </Button>
                    <Button type="submit" size="sm" disabled={!canSubmitConflict}>
                      <Plus className="h-3.5 w-3.5" /> Enregistrer
                    </Button>
                  </div>
                </form>
              )}

              {conflicts.length === 0 ? (
                <EmptyState
                  title="Aucun conflit d'intérêt déclaré"
                  description="Cliquez sur « Déclarer » pour empêcher un enseignant de siéger dans un jury précis."
                />
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {conflicts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 rounded-[5px] border border-red-200 bg-red-50/40 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#21385C] truncate">{c.professor_name}</div>
                        <div className="text-[11px] text-slate-600 truncate">{c.project_title}</div>
                        <div className="text-[11px] text-red-700">{c.reason}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteConflict(c.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-700 shrink-0"
                        title="Supprimer"
                        aria-label={`Supprimer le conflit avec ${c.professor_name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Jury Workload Editorial SVG Chart */}
        <div className="min-w-0 lg:col-span-7">
          {workloadChartData.length > 0 ? (
            <StackedWorkloadChart
              title={
                isPreviewMode
                  ? 'Répartition de charge des jurys — Aperçu (Top 15)'
                  : 'Répartition de charge des jurys (Top 15)'
              }
              data={workloadChartData}
              maxItems={15}
              usedLabel="Jurys affectés"
              freeLabel="Capacité libre"
              exportFilename="charge-jurys-enseignants.png"
              subtitle="Répartition des jurys affectés par enseignant vs capacité maximale"
              headerExtra={
                workloadStats ? (
                  <span className="inline-flex items-center gap-1.5 text-[10.5px]">
                    <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-semibold text-[#21385C]">
                      Moy. {workloadStats.avg}
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                      Min {workloadStats.min}
                    </span>
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700">
                      Max {workloadStats.max}
                    </span>
                  </span>
                ) : undefined
              }
            />
          ) : (
            <Card title="Répartition de charge des jurys (Top 15)">
              <EmptyState
                title="Aucune charge de jury calculée"
                description="Lancez une simulation dans l'onglet « Planning » pour visualiser la répartition des jurys."
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
