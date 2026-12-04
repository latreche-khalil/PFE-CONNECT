import React from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { cleanDisplayName } from '../../../utils/format';

interface Props {
  allEvaluations: any[];
  rubricCriteria: { key: string; label: string; weight: number }[];
  rubricLevel: 'M2' | 'L3';
  gradeAuditLogs: any[];
  approvingAll?: boolean;
  onSwitchRubricLevel: (lvl: 'M2' | 'L3') => void;
  onRubricChange: (criteria: { key: string; label: string; weight: number }[]) => void;
  onSaveRubric: (e: React.FormEvent) => void;
  onApproveResult: (projectId: number) => void;
  onApproveAllResults: () => void;
  onOpenPvGradeModal: (ev: any) => void;
  onDownloadCsv: (path: string, filename: string) => void;
}

export const EvaluationsTab: React.FC<Props> = ({
  allEvaluations,
  rubricCriteria,
  rubricLevel,
  gradeAuditLogs,
  approvingAll = false,
  onSwitchRubricLevel,
  onRubricChange,
  onSaveRubric,
  onApproveResult,
  onApproveAllResults,
  onOpenPvGradeModal,
  onDownloadCsv,
}) => {
  const totalWeight = rubricCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
  const pendingApprovalCount = allEvaluations.filter(
    (e) => e.final_score !== null && e.result_status !== 'APPROVED'
  ).length;

  return (
    <div className="space-y-5">
      {/* Rubric Editor */}
      <Card
        title={`Grille d'évaluation ${rubricLevel === 'L3' ? 'Licence 3' : 'Master 2'} (100%)`}
        actions={
          <div className="inline-flex rounded-[5px] border border-[#D8DEE6] bg-[#F1F5F9] p-0.5 text-xs">
            {(['L3', 'M2'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onSwitchRubricLevel(lvl)}
                className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                  rubricLevel === lvl ? 'bg-[#374A67] text-white' : 'text-[#374A67] hover:bg-white'
                }`}
              >
                {lvl === 'L3' ? 'Licence 3' : 'Master 2'}
              </button>
            ))}
          </div>
        }
      >
        <form onSubmit={onSaveRubric} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rubricCriteria.map((c, idx) => (
              <div key={c.key} className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                <label className="label-field">{c.label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number" min={0} max={100} step={5}
                    value={c.weight}
                    onChange={(e) => {
                      const next = [...rubricCriteria];
                      next[idx] = { ...next[idx], weight: Number(e.target.value) };
                      onRubricChange(next);
                    }}
                    className="input-field font-bold"
                  />
                  <span className="text-xs font-bold text-[#374A67]">%</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span className="text-xs font-semibold text-[#374A67]">
              Somme actuelle : <strong>{totalWeight}%</strong> (doit être égale à 100%)
            </span>
            <Button type="submit" size="sm">Enregistrer la grille officielle</Button>
          </div>
        </form>
      </Card>

      {/* Evaluations Table */}
      <Card
        title={`Évaluations & Validation (${allEvaluations.length})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {pendingApprovalCount > 0 && (
              <Button size="sm" disabled={approvingAll} onClick={onApproveAllResults}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {approvingAll ? 'Validation...' : `Approuver tout (${pendingApprovalCount})`}
              </Button>
            )}
            <Button
              size="sm" variant="secondary"
              onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}
            >
              <Download className="h-3.5 w-3.5" /> Exporter PV Notes
            </Button>
          </div>
        }
      >
        {allEvaluations.length === 0 ? (
          <EmptyState
            title="Aucune soutenance planifiée à évaluer"
            description="Générez d'abord le planning des soutenances dans l'onglet « Jurys & Planification »."
          />
        ) : (
          <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="p-3">Projet &amp; Étudiant</th>
                  <th className="p-3">Date &amp; Salle</th>
                  <th className="p-3">Notes saisies</th>
                  <th className="p-3">Moyenne &amp; Mention</th>
                  <th className="p-3">Statut</th>
                  <th className="p-3 text-right">Approbation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DEE6]">
                {allEvaluations.map((ev, idx) => (
                  <tr key={ev.project_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#2C4B7C]">{ev.project_title}</span>
                        {ev.academic_level && (
                          <Badge variant={ev.academic_level === 'L3' ? 'amber' : 'navy'}>
                            {ev.academic_level}
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600">{ev.student_name}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {ev.date} · {ev.start_time} ({ev.room_name})
                    </td>
                    <td className="p-3">
                      <div>
                        <strong>{ev.evaluations_count}</strong> / {ev.jury_count} membre(s)
                      </div>
                      {ev.evaluations.map((m: any, i: number) => (
                        <div key={i} className="text-[11px] text-slate-600">
                          {t.juryRole[m.jury_role] || m.jury_role} :{' '}
                          <strong>{m.weighted_score}/20</strong>
                        </div>
                      ))}
                    </td>
                    <td className="p-3">
                      {ev.final_score !== null ? (
                        <div>
                          <span className="text-sm font-extrabold text-[#0D6EFD]">
                            {ev.final_score.toFixed(2)} / 20
                          </span>
                          <div><Badge variant="navy">{ev.mention}</Badge></div>
                        </div>
                      ) : (
                        <span className="text-slate-400">En attente</span>
                      )}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          ev.result_status === 'APPROVED'
                            ? 'green'
                            : ev.result_status === 'PRESIDENT_VERIFIED'
                            ? 'teal'
                            : statusBadgeVariant(ev.result_status)
                        }
                      >
                        {ev.result_status === 'APPROVED'
                          ? 'Publié & Validé'
                          : ev.result_status === 'PRESIDENT_VERIFIED'
                          ? 'Vérifié Président ✓'
                          : ev.result_status === 'DRAFT'
                          ? ev.has_president ? 'Attente Président' : 'Prêt validation'
                          : 'En attente'}
                      </Badge>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => onOpenPvGradeModal(ev)}>
                          {ev.final_score !== null ? 'Modifier PV' : 'Saisir Note PV'}
                        </Button>
                        {ev.final_score !== null && ev.result_status !== 'APPROVED' ? (
                          <Button size="sm" onClick={() => onApproveResult(ev.project_id)}>
                            Approuver &amp; Publier
                          </Button>
                        ) : ev.result_status === 'APPROVED' ? (
                          <span className="text-xs font-semibold text-emerald-700">Validé ✓</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Grade Audit Log */}
      <Card title={`Historique des notes (${gradeAuditLogs.length})`}>
        {gradeAuditLogs.length === 0 ? (
          <EmptyState
            title="Aucune modification enregistrée sur les évaluations"
            description="Chaque saisie de note, modification ou validation apparaîtra ici avec son auteur et horodatage."
          />
        ) : (
          <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="p-2.5">Date &amp; Heure</th>
                  <th className="p-2.5">Auteur</th>
                  <th className="p-2.5">Action</th>
                  <th className="p-2.5">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DEE6]">
                {gradeAuditLogs.map((log, idx) => (
                  <tr key={log.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/60' : 'bg-white'}>
                    <td className="p-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="p-2.5 font-semibold text-[#2C4B7C]">
                      {cleanDisplayName(log.user_name)}
                      <span className="ml-1.5 text-[10px] font-normal text-slate-500">({log.user_role})</span>
                    </td>
                    <td className="p-2.5">
                      <Badge
                        variant={
                          log.action === 'DEFENSE_RESULT_APPROVED'
                            ? 'green'
                            : log.action === 'EVALUATION_RUBRIC_UPDATED'
                            ? 'amber'
                            : 'teal'
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-600">
                      {log.details ? JSON.stringify(log.details) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
