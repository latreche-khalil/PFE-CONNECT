import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, Calendar, CheckCircle2, Download,
  Pencil, Play, Plus, ShieldAlert, Upload,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ScheduleResponse } from '../../../types';

interface Props {
  projects: any[];
  professors: any[];
  rooms: any[];
  slots: any[];
  conflicts: any[];
  schedule: ScheduleResponse | null;
  jobs: any[];
  solving: boolean;
  lastSolveResult: any;
  rolesInput: string;
  licenceEvalCount: number;
  masterEvalCount: number;
  excludeSup: boolean;
  timeLimitSec: number;
  newRoomName: string;
  newRoomCap: number;
  newRoomLoc: string;
  newSlotDate: string;
  newSlotStart: string;
  newSlotEnd: string;
  newSlotLabel: string;
  conflictProjId: number;
  conflictProfId: number;
  conflictReason: string;
  batchStartDate: string;
  batchEndDate: string;
  batchDailyStart: string;
  batchDailyEnd: string;
  batchDuration: number;
  batchBreak: number;
  generatingSlots: boolean;
  onRolesInputChange: (v: string) => void;
  onLicenceEvalChange: (v: number) => void;
  onMasterEvalChange: (v: number) => void;
  onExcludeSupChange: (v: boolean) => void;
  onTimeLimitChange: (v: number) => void;
  onSaveJuryConfig: () => void;
  onRunSolver: () => void;
  onPublishSchedule: () => void;
  onEditDefenseSchedule: (defense: any) => void;
  onAddRoom: (e: React.FormEvent) => void;
  onToggleRoom: (id: number) => void;
  onDeleteRoom: (id: number) => void;
  onAddSlot: (e: React.FormEvent) => void;
  onDeleteSlot: (id: number) => void;
  onBatchGenerateSlots: (e: React.FormEvent) => void;
  onAddConflict: (e: React.FormEvent) => void;
  onDeleteConflict: (id: number) => void;
  onMarkAllEligible: () => void;
  onOpenImport: () => void;
  onDownloadCsv: (path: string, filename: string) => void;
  onNewRoomNameChange: (v: string) => void;
  onNewRoomCapChange: (v: number) => void;
  onNewRoomLocChange: (v: string) => void;
  onNewSlotDateChange: (v: string) => void;
  onNewSlotStartChange: (v: string) => void;
  onNewSlotEndChange: (v: string) => void;
  onNewSlotLabelChange: (v: string) => void;
  onConflictProjIdChange: (v: number) => void;
  onConflictProfIdChange: (v: number) => void;
  onConflictReasonChange: (v: string) => void;
  onBatchStartDateChange: (v: string) => void;
  onBatchEndDateChange: (v: string) => void;
  onBatchDailyStartChange: (v: string) => void;
  onBatchDailyEndChange: (v: string) => void;
  onBatchDurationChange: (v: number) => void;
  onBatchBreakChange: (v: number) => void;
}

export const JuryTab: React.FC<Props> = ({
  projects, professors, rooms, slots, conflicts, schedule, jobs,
  solving, lastSolveResult, licenceEvalCount, masterEvalCount,
  excludeSup, timeLimitSec, newRoomName, newRoomCap, newRoomLoc,
  newSlotDate, newSlotStart, newSlotEnd, newSlotLabel,
  conflictProjId, conflictProfId, conflictReason,
  batchStartDate, batchEndDate, batchDailyStart, batchDailyEnd,
  batchDuration, batchBreak, generatingSlots,
  onLicenceEvalChange, onMasterEvalChange,
  onExcludeSupChange, onTimeLimitChange, onSaveJuryConfig, onRunSolver, onPublishSchedule, onEditDefenseSchedule,
  onAddRoom, onToggleRoom, onDeleteRoom, onAddSlot, onDeleteSlot, onBatchGenerateSlots, onAddConflict, onDeleteConflict,
  onMarkAllEligible, onOpenImport, onDownloadCsv,
  onNewRoomNameChange, onNewRoomCapChange, onNewRoomLocChange,
  onNewSlotDateChange, onNewSlotStartChange, onNewSlotEndChange, onNewSlotLabelChange,
  onConflictProjIdChange, onConflictProfIdChange, onConflictReasonChange,
  onBatchStartDateChange, onBatchEndDateChange, onBatchDailyStartChange,
  onBatchDailyEndChange, onBatchDurationChange, onBatchBreakChange,
}) => {
  const eligibleCount = projects.filter((p) => p.defense_eligible).length;
  const supervisedNotEligible = projects.filter(
    (p) => Boolean(p.supervisor_id) && !p.defense_eligible && p.status !== 'ARCHIVED'
  );

  return (
    <div className="space-y-5">
      {/* Configuration & Solver Trigger */}
      <Card
        title="Planification des soutenances"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onOpenImport}>
              <Upload className="h-3.5 w-3.5" /> Importer CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={onSaveJuryConfig}>
              Enregistrer config
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}
            >
              <Download className="h-3.5 w-3.5" /> Exporter planning
            </Button>
            <Button disabled={solving} variant="secondary" onClick={onRunSolver}>
              <Play className="h-4 w-4" />
              {solving ? 'Calcul...' : 'Simuler le planning'}
            </Button>
            {lastSolveResult?.is_preview &&
              (lastSolveResult.solver_status === 'OPTIMAL' || lastSolveResult.solver_status === 'FEASIBLE') &&
              lastSolveResult.validation_report?.is_valid && (
                <Button disabled={solving} onClick={onPublishSchedule}>
                  <CheckCircle2 className="h-4 w-4" />
                  Publier le planning ({lastSolveResult.scheduled_count})
                </Button>
              )}
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#B6D4FE] bg-[#EFF6FF]/70 px-3.5 py-2.5 text-xs text-[#1E3A5F]">
          <span>
            <strong>{eligibleCount}</strong> projet(s) prêt(s) ·{' '}
            <strong>{professors.length}</strong> enseignants ·{' '}
            <strong>{slots.length}</strong> créneau(x) · <strong>{rooms.length}</strong> salle(s)
          </span>
          <div className="flex flex-wrap gap-2">
            {supervisedNotEligible.length > 0 && (
              <Button size="sm" variant="secondary" onClick={onMarkAllEligible}>
                Rendre tous éligibles ({supervisedNotEligible.length})
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-field">Évaluateurs Licence 3</label>
            <input
              type="number" min={1} max={4}
              value={licenceEvalCount}
              onChange={(e) => onLicenceEvalChange(Number(e.target.value))}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Évaluateurs Master 2</label>
            <input
              type="number" min={1} max={4}
              value={masterEvalCount}
              onChange={(e) => onMasterEvalChange(Number(e.target.value))}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Temps limite (s)</label>
            <input
              type="number" min={1} max={60}
              value={timeLimitSec}
              onChange={(e) => onTimeLimitChange(Number(e.target.value))}
              className="input-field"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[#2C4B7C] cursor-pointer">
              <input
                type="checkbox"
                checked={excludeSup}
                onChange={(e) => onExcludeSupChange(e.target.checked)}
                className="h-4 w-4 accent-[#0D6EFD]"
              />
              Exclure l&apos;encadrant du jury
            </label>
          </div>
        </div>

        {lastSolveResult && (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <Badge variant={statusBadgeVariant(lastSolveResult.solver_status)}>
                Statut : {lastSolveResult.solver_status}
              </Badge>
              <Badge variant="navy">Temps : {lastSolveResult.execution_time_seconds}s</Badge>
              <Badge variant="teal">
                Planifiés : {lastSolveResult.scheduled_count} · Non planifiés : {lastSolveResult.unscheduled_count}
              </Badge>
              {lastSolveResult.objective_breakdown?.average_jury_compatibility_pct !== undefined && (
                <Badge variant="green">
                  Compatibilité moy. : {lastSolveResult.objective_breakdown.average_jury_compatibility_pct}%
                </Badge>
              )}
            </div>

            {lastSolveResult.diagnostics?.length > 0 && (
              <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4" /> Diagnostics d&apos;infaisabilité :
                </div>
                <ul className="mt-1 list-disc pl-5 space-y-1">
                  {lastSolveResult.diagnostics.map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {lastSolveResult.schedule_diff?.had_previous_schedule && (
              <div className="rounded border border-slate-200 bg-[#F1F5F9] p-3 text-xs text-slate-700">
                <strong>Comparaison avec le planning précédent :</strong>{' '}
                {lastSolveResult.schedule_diff.modified_count} modifié(s),{' '}
                {lastSolveResult.schedule_diff.added_count} ajouté(s),{' '}
                {lastSolveResult.schedule_diff.unchanged_count} inchangé(s).
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Validation Report */}
      {schedule && schedule.scheduled_count > 0 && (
        <Card
          title="Validation des contraintes"
          actions={
            <Badge variant={schedule.validation_report.is_valid ? 'green' : 'red'}>
              {schedule.validation_report.is_valid ? 'Conforme' : 'Conflits détectés'}
            </Badge>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {schedule.validation_report.checks.map((c) => (
              <div
                key={c.rule_code}
                className={`rounded border p-3 text-xs ${
                  c.passed
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {c.passed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 text-red-700 shrink-0" />
                  )}
                  <span>{c.passed ? 'Validé' : 'Échec'}</span>
                </div>
                <div className="mt-1 text-[11px]">{c.rule_name}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Defense Schedule */}
      <Card title={`Planning des soutenances (${schedule?.scheduled_count || 0})`}>
        {!schedule || schedule.scheduled_defenses.length === 0 ? (
          <EmptyState
            title="Aucun planning généré pour le moment"
            description="Cliquez sur « Lancer la planification automatique » pour affecter jurys, salles et créneaux."
            action={<Button onClick={onRunSolver}>Générer le planning maintenant</Button>}
          />
        ) : (
          <div className="space-y-3">
            {schedule.scheduled_defenses.map((d) => (
              <div key={d.project_id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy">{d.date} · {d.start_time}–{d.end_time}</Badge>
                      <Badge variant={(d as any).academic_level === 'L3' ? 'amber' : 'teal'}>
                        {(d as any).academic_level === 'L3' ? 'Licence 3' : 'Master 2'} · {d.jury_members.length} évaluateur(s)
                      </Badge>
                      <Badge variant="teal">{d.room_name}</Badge>
                      <Badge variant="neutral">{d.domain}</Badge>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-[#2C4B7C]">{d.project_title}</h4>
                    <div className="mt-0.5 text-xs text-slate-600">
                      Étudiant : <strong>{d.student_name}</strong> · Encadrant :{' '}
                      <strong>{d.supervisor_name || '—'}</strong>
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => onEditDefenseSchedule(d)}>
                    <Pencil className="h-3.5 w-3.5" /> Modifier jury / créneau
                  </Button>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {d.jury_members.map((m) => (
                    <div
                      key={`${d.project_id}-${m.professor_id}`}
                      className="rounded border border-slate-200 bg-white p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <Badge variant={m.role === 'PRESIDENT' ? 'navy' : 'teal'}>
                            {t.juryRole[m.role] || m.role}
                          </Badge>
                          <span className="ml-2 font-bold text-[#2C4B7C]">{m.professor_name}</span>
                        </div>
                        <span className="font-semibold text-[#0D6EFD]">{m.compatibility_score.toFixed(0)}%</span>
                      </div>
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                        {m.explanation.map((ex, i) => <li key={i}>{ex}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Jury Workload Chart */}
      {schedule && schedule.workload_distribution.length > 0 && (
        <Card title="Charge de jurys (Top 15)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...schedule.workload_distribution]
                  .sort((a, b) => b.assigned_jury_count - a.assigned_jury_count)
                  .slice(0, 15)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="full_name"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v: string) => v.replace(' [Fictif]', '')}
                  angle={-25}
                  textAnchor="end"
                  height={75}
                />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="assigned_jury_count" name="Jurys affectés" fill="#0D7377" radius={[3, 3, 0, 0]} />
                <Bar dataKey="maximum_jury_capacity" name="Capacité maximale" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Resources: Rooms, Slots, Conflicts */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Rooms */}
        <Card title={`Salles (${rooms.length})`}>
          <div className="space-y-2 mb-3">
            {rooms.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#2C4B7C] truncate">{r.name}</div>
                  <div className="text-[11px] text-slate-500">{r.location} · {r.capacity} places</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleRoom(r.id)}
                    title={r.is_active ? 'Désactiver la salle' : 'Activer la salle'}
                    className="cursor-pointer"
                  >
                    <Badge variant={r.is_active ? 'green' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRoom(r.id)}
                    className="text-slate-400 hover:text-red-700 px-1"
                    title="Supprimer la salle"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={onAddRoom} className="space-y-2 border-t border-slate-200 pt-3">
            <input
              required value={newRoomName}
              onChange={(e) => onNewRoomNameChange(e.target.value)}
              placeholder="Nom de la salle (ex. Salle C4)"
              className="input-field text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={5} value={newRoomCap}
                onChange={(e) => onNewRoomCapChange(Number(e.target.value))}
                className="input-field text-xs" />
              <input value={newRoomLoc}
                onChange={(e) => onNewRoomLocChange(e.target.value)}
                className="input-field text-xs" />
            </div>
            <Button type="submit" size="sm" variant="secondary" className="w-full">
              <Plus className="h-3.5 w-3.5" /> Ajouter une salle
            </Button>
          </form>
        </Card>

        {/* Slots */}
        <Card title={`Créneaux (${slots.length})`}>
          <div className="space-y-2 mb-3 max-h-52 overflow-y-auto">
            {slots.map((s) => (
              <div key={s.id} className="flex items-start justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#2C4B7C]">{s.date} · {s.start_time}–{s.end_time}</div>
                  <div className="text-[11px] text-slate-500 truncate">{s.label}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSlot(s.id)}
                  className="text-slate-400 hover:text-red-700 px-1 shrink-0"
                  title="Supprimer le créneau"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={onAddSlot} className="space-y-2 border-t border-slate-200 pt-3">
            <input type="date" required value={newSlotDate}
              onChange={(e) => onNewSlotDateChange(e.target.value)} className="input-field text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="time" required value={newSlotStart}
                onChange={(e) => onNewSlotStartChange(e.target.value)} className="input-field text-xs" />
              <input type="time" required value={newSlotEnd}
                onChange={(e) => onNewSlotEndChange(e.target.value)} className="input-field text-xs" />
            </div>
            <input value={newSlotLabel}
              onChange={(e) => onNewSlotLabelChange(e.target.value)}
              placeholder="Libellé du créneau" className="input-field text-xs" />
            <Button type="submit" size="sm" variant="secondary" className="w-full">
              <Plus className="h-3.5 w-3.5" /> Ajouter un créneau
            </Button>
          </form>
          <form onSubmit={onBatchGenerateSlots} className="mt-4 space-y-2 border-t border-slate-200 pt-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#2C4B7C]">Génération rapide en lot</div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required aria-label="Date début lot" value={batchStartDate}
                onChange={(e) => onBatchStartDateChange(e.target.value)} className="input-field text-xs" />
              <input type="date" required aria-label="Date fin lot" value={batchEndDate}
                onChange={(e) => onBatchEndDateChange(e.target.value)} className="input-field text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="time" required aria-label="Heure début" value={batchDailyStart}
                onChange={(e) => onBatchDailyStartChange(e.target.value)} className="input-field text-xs" />
              <input type="time" required aria-label="Heure fin" value={batchDailyEnd}
                onChange={(e) => onBatchDailyEndChange(e.target.value)} className="input-field text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={15} max={180} aria-label="Durée (min)" value={batchDuration}
                onChange={(e) => onBatchDurationChange(Number(e.target.value))}
                placeholder="Durée (min)" className="input-field text-xs" />
              <input type="number" min={0} max={60} aria-label="Pause (min)" value={batchBreak}
                onChange={(e) => onBatchBreakChange(Number(e.target.value))}
                placeholder="Pause (min)" className="input-field text-xs" />
            </div>
            <Button type="submit" size="sm" disabled={generatingSlots} className="w-full">
              <Calendar className="h-3.5 w-3.5" />
              {generatingSlots ? 'Génération...' : 'Générer tous les créneaux'}
            </Button>
          </form>
        </Card>

        {/* Conflicts */}
        <Card title={`Conflits d'intérêt (${conflicts.length})`}>
          <div className="space-y-2 mb-3 max-h-52 overflow-y-auto">
            {conflicts.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-2 rounded border border-red-200 bg-red-50/40 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#2C4B7C] truncate">{c.professor_name}</div>
                  <div className="text-[11px] text-slate-600 truncate">{c.project_title}</div>
                  <div className="text-[11px] text-red-800">{c.reason}</div>
                </div>
                <button
                  onClick={() => onDeleteConflict(c.id)}
                  className="text-slate-400 hover:text-red-700"
                  title="Supprimer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={onAddConflict} className="space-y-2 border-t border-slate-200 pt-3">
            <select value={conflictProjId}
              onChange={(e) => onConflictProjIdChange(Number(e.target.value))}
              className="input-field text-xs">
              {projects.map((p) => (
                <option key={p.id} value={p.id}>#{p.id} {p.title.slice(0, 42)}</option>
              ))}
            </select>
            <select value={conflictProfId}
              onChange={(e) => onConflictProfIdChange(Number(e.target.value))}
              className="input-field text-xs">
              {professors.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>
            <input required minLength={3} value={conflictReason}
              onChange={(e) => onConflictReasonChange(e.target.value)}
              placeholder="Motif du conflit d'intérêt..."
              className="input-field text-xs" />
            <Button type="submit" size="sm" variant="secondary" className="w-full">
              <Plus className="h-3.5 w-3.5" /> Déclarer une restriction
            </Button>
          </form>
        </Card>
      </div>

      {/* Jobs History */}
      {jobs.length > 0 && (
        <Card title="Historique des planifications">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F1F5F9] text-slate-600">
                  <th className="p-2">Job #</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Statut</th>
                  <th className="p-2">Solveur</th>
                  <th className="p-2">Planifiés</th>
                  <th className="p-2">Durée</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {jobs.slice(0, 8).map((j) => (
                  <tr key={j.id}>
                    <td className="p-2 font-mono">#{j.id}</td>
                    <td className="p-2">{j.job_type}</td>
                    <td className="p-2">
                      <Badge variant={statusBadgeVariant(j.status)}>{j.status}</Badge>
                    </td>
                    <td className="p-2">{j.solver_status || '—'}</td>
                    <td className="p-2">{j.scheduled_count ?? '—'}</td>
                    <td className="p-2">{j.execution_time !== null ? `${j.execution_time}s` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
