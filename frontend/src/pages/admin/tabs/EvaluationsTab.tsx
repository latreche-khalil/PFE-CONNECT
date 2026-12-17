import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardList, Download, History } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { cleanDisplayName, formatAuditDetails } from '../../../utils/format';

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

type EvalSection = 'evaluations' | 'rubric' | 'history';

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
  const [activeSection, setActiveSection] = useState<EvalSection>('evaluations');
  const [evalSearch, setEvalSearch] = useState('');
  const [evalFilter, setEvalFilter] = useState<'ALL' | 'TO_APPROVE' | 'APPROVED' | 'PENDING_GRADE'>('ALL');

  const totalWeight = rubricCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
  const pendingApprovalCount = allEvaluations.filter(
    (e) => e.final_score !== null && e.result_status !== 'APPROVED'
  ).length;

  const filteredEvaluations = useMemo(() => {
    const q = evalSearch.trim().toLowerCase();
    return allEvaluations.filter((ev) => {
      const matchesSearch =
        !q ||
        (ev.project_title || '').toLowerCase().includes(q) ||
        (ev.student_name || '').toLowerCase().includes(q) ||
        (ev.room_name || '').toLowerCase().includes(q);
      const matchesStatus =
        evalFilter === 'ALL' ||
        (evalFilter === 'TO_APPROVE' && ev.final_score !== null && ev.result_status !== 'APPROVED') ||
        (evalFilter === 'APPROVED' && ev.result_status === 'APPROVED') ||
        (evalFilter === 'PENDING_GRADE' && ev.final_score === null);
      return matchesSearch && matchesStatus;
    });
  }, [allEvaluations, evalSearch, evalFilter]);

  const sectionTabs: {
    id: EvalSection;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'evaluations',
      label: 'Évaluations & Validation',
      badge: `${allEvaluations.length}`,
      icon: <Award className="h-4 w-4" />,
    },
    {
      id: 'rubric',
      label: "Grille d'évaluation (100%)",
      badge: `${rubricLevel} · ${totalWeight}%`,
      icon: <ClipboardList className="h-4 w-4" />,
    },
    {
      id: 'history',
      label: 'Historique des notes',
      badge: `${gradeAuditLogs.length}`,
      icon: <History className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Sub-Tabs Switcher */}
      <div className="flex flex-col gap-2 rounded-[6px] border border-[#CFD9E6] bg-white p-2 xl:flex-row xl:items-center xl:justify-between">
        <div
          className="admin-subtabs"
          role="tablist"
          aria-label="Sections notes et évaluations"
        >
          {sectionTabs.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSection(tab.id)}
                className={`admin-subtab-btn ${
                  isActive
                    ? 'bg-[#2E8BC0] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#2E415B] hover:bg-[#E2E8F0]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="shrink-0">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center xl:border-0 xl:pt-0">
          {pendingApprovalCount > 0 && (
            <Button size="sm" className="w-full justify-center sm:w-auto" disabled={approvingAll} onClick={onApproveAllResults}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {approvingAll ? 'Validation...' : `Approuver tout (${pendingApprovalCount})`}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            className="w-full justify-center sm:w-auto"
            onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}
          >
            <Download className="h-3.5 w-3.5" /> Exporter PV Notes
          </Button>
        </div>
      </div>

      {/* Section 1: Évaluations & Validation */}
      {activeSection === 'evaluations' && (
        <div className="space-y-4">
          {allEvaluations.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
              <input
                value={evalSearch}
                onChange={(e) => setEvalSearch(e.target.value)}
                placeholder="Rechercher un projet, étudiant ou salle..."
                className="input-field w-full sm:max-w-md text-xs"
              />
              <select
                aria-label="Filtrer par état de validation"
                value={evalFilter}
                onChange={(e) =>
                  setEvalFilter(e.target.value as 'ALL' | 'TO_APPROVE' | 'APPROVED' | 'PENDING_GRADE')
                }
                className="input-field w-full sm:w-auto sm:min-w-[200px] text-xs"
              >
                <option value="ALL">Toutes les soutenances ({allEvaluations.length})</option>
                <option value="TO_APPROVE">À approuver ({pendingApprovalCount})</option>
                <option value="APPROVED">Publiées &amp; Validées</option>
                <option value="PENDING_GRADE">Sans note saisie</option>
              </select>
            </div>
          )}

          <Card title={`Évaluations & Validation (${filteredEvaluations.length})`}>
            {allEvaluations.length === 0 ? (
              <EmptyState
                title="Aucune soutenance planifiée à évaluer"
                description="Générez d'abord le planning des soutenances dans l'onglet « Jurys »."
              />
            ) : filteredEvaluations.length === 0 ? (
              <EmptyState
                title="Aucune évaluation trouvée"
                description="Aucune soutenance ne correspond aux filtres sélectionnés."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {filteredEvaluations.map((ev) => (
                    <div
                      key={ev.project_id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#21385C] leading-snug">{ev.project_title}</span>
                            {ev.academic_level && (
                              <Badge variant={ev.academic_level === 'L3' ? 'amber' : 'navy'}>
                                {ev.academic_level}
                              </Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600">{ev.student_name}</div>
                        </div>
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
                      </div>

                      <div className="text-[11px] text-slate-600 border-t border-slate-100 pt-2">
                        <span>{ev.date} · {ev.start_time} ({ev.room_name})</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded bg-[#F8FAFC] border border-slate-200/80 p-2.5 text-[11px]">
                        <div>
                          <span className="text-slate-400 block">Notes saisies</span>
                          <strong>{ev.evaluations_count}</strong> / {ev.jury_count} membre(s)
                          {ev.evaluations.map((m: any, i: number) => (
                            <div key={i} className="text-[11px] text-slate-600 mt-0.5">
                              {t.juryRole[m.jury_role] || m.jury_role} : <strong>{m.weighted_score}/20</strong>
                            </div>
                          ))}
                        </div>
                        <div>
                          <span className="text-slate-400 block">Moyenne &amp; Mention</span>
                          {ev.final_score !== null ? (
                            <div className="mt-0.5 space-y-1">
                              <div className="text-sm font-extrabold text-[#1E75AD]">
                                {ev.final_score.toFixed(2)} / 20
                              </div>
                              <Badge variant="navy">{ev.mention}</Badge>
                            </div>
                          ) : (
                            <span className="text-slate-400">En attente</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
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
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full min-w-[720px] border-collapse text-left text-xs">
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
                      {filteredEvaluations.map((ev, idx) => (
                        <tr key={ev.project_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#21385C]">{ev.project_title}</span>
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
                                <span className="text-sm font-extrabold text-[#1E75AD]">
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
              </>
            )}
          </Card>
        </div>
      )}

      {/* Section 2: Grille d'évaluation (100%) */}
      {activeSection === 'rubric' && (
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
                    rubricLevel === lvl ? 'bg-[#2E8BC0] text-white' : 'text-[#2E415B] hover:bg-white'
                  }`}
                >
                  {lvl === 'L3' ? 'Licence 3' : 'Master 2'}
                </button>
              ))}
            </div>
          }
        >
          <form onSubmit={onSaveRubric} className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {rubricCriteria.map((c, idx) => (
                <div key={c.key} className="flex items-center justify-between gap-2 rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] px-3 py-2">
                  <label className="text-xs font-bold text-[#21385C] truncate">{c.label}</label>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number" min={0} max={100} step={5}
                      value={c.weight}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
                        const next = [...rubricCriteria];
                        next[idx] = { ...next[idx], weight: clamped };
                        onRubricChange(next);
                      }}
                      className="input-field w-16 py-1 px-2 text-center text-xs font-bold bg-white"
                    />
                    <span className="text-xs font-bold text-[#3D4D6B]">%</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className="text-xs font-semibold text-[#3D4D6B]">
                Somme actuelle :{' '}
                <strong className={totalWeight === 100 ? 'text-emerald-700' : 'text-red-600'}>
                  {totalWeight}%
                </strong>{' '}
                (doit être égale à 100%)
              </span>
              <Button type="submit" size="sm" disabled={totalWeight !== 100}>
                Enregistrer la grille officielle
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Section 3: Historique des notes */}
      {activeSection === 'history' && (
        <Card title={`Historique des notes (${gradeAuditLogs.length})`}>
          {gradeAuditLogs.length === 0 ? (
            <EmptyState
              title="Aucune modification enregistrée sur les évaluations"
              description="Chaque saisie de note, modification ou validation apparaîtra ici avec son auteur et horodatage."
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="space-y-2.5 md:hidden">
                {gradeAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-[6px] border border-[#D8DEE6] bg-white p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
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
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(log.created_at).toLocaleString('fr-FR')}
                      </span>
                    </div>
                    <div className="font-semibold text-[#21385C]">
                      {cleanDisplayName(log.user_name)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">({log.user_role})</span>
                    </div>
                    {log.details && (
                      <div className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                        {formatAuditDetails(log.details)}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                <table className="w-full min-w-[620px] border-collapse text-left text-xs">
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
                        <td className="p-2.5 font-semibold text-[#21385C]">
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
                        <td className="p-2.5 text-[11px] text-slate-600">
                          {formatAuditDetails(log.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
};
