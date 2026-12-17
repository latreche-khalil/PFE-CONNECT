import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';

interface Props {
  projects: any[];
  professors: any[];
  weights: { technical_skills: number; semantic_similarity: number; academic_domain: number; research_interests: number };
  allocPreview: any;
  allocLoading: boolean;
  confirmingAlloc: boolean;
  onWeightsChange: (w: any) => void;
  onSaveWeights: (e: React.FormEvent) => void;
  onPreviewAllocation: () => void;
  onConfirmAllocation: () => void;
  onCancelAllocation: () => void;
  onOpenImport: () => void;
  onShowProjectModal: () => void;
  onDownloadCsv?: (path: string, filename: string) => void;
}

type AllocationSection = 'allocation' | 'ai_settings';

export const AllocationTab: React.FC<Props> = ({
  projects, professors, weights, allocPreview, allocLoading,
  confirmingAlloc,
  onWeightsChange, onSaveWeights, onPreviewAllocation, onConfirmAllocation,
  onCancelAllocation, onOpenImport, onShowProjectModal,
  onDownloadCsv,
}) => {
  const [activeSection, setActiveSection] = useState<AllocationSection>('allocation');
  const [previewSearch, setPreviewSearch] = useState('');

  const awaitingProjects = useMemo(
    () => projects.filter((p) => !p.supervisor_id && p.status !== 'ARCHIVED'),
    [projects]
  );
  const awaitingCount = awaitingProjects.length;
  const supervisedCount = useMemo(
    () => projects.filter((p) => Boolean(p.supervisor_id) && p.status !== 'ARCHIVED').length,
    [projects]
  );
  const totalFreeSlots = useMemo(
    () => professors.reduce((sum, pr) => sum + Math.max(0, Number(pr.remaining_capacity ?? 0)), 0),
    [professors]
  );
  const availableProfsCount = useMemo(
    () => professors.filter((pr) => Number(pr.remaining_capacity ?? 0) > 0).length,
    [professors]
  );
  const capacityEnough = totalFreeSlots >= awaitingCount;

  const filteredSuggestions = useMemo(() => {
    const list = allocPreview?.suggestions || [];
    const q = previewSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s: any) =>
        (s.project_title || '').toLowerCase().includes(q) ||
        (s.student_name || '').toLowerCase().includes(q) ||
        (s.suggested_professor_name || '').toLowerCase().includes(q)
    );
  }, [allocPreview, previewSearch]);

  const avgCompatibility = useMemo(() => {
    const list = allocPreview?.suggestions || [];
    if (!list.length) return null;
    const sum = list.reduce((acc: number, s: any) => acc + Number(s.compatibility_score || 0), 0);
    return Math.round(sum / list.length);
  }, [allocPreview]);

  const weightsSumPct = Math.round(
    (Number(weights.technical_skills || 0) +
      Number(weights.semantic_similarity || 0) +
      Number(weights.academic_domain || 0) +
      Number(weights.research_interests || 0)) *
      100
  );

  const sectionTabs: {
    id: AllocationSection;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'allocation',
      label: 'Affectation IA des Encadrants',
      badge: `${awaitingCount} en attente`,
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: 'ai_settings',
      label: 'Pondérations IA',
      badge: `${weightsSumPct}%`,
      icon: <SlidersHorizontal className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Sub-Tabs Switcher */}
      <div className="flex flex-col gap-2 rounded-[6px] border border-[#CFD9E6] bg-white p-2 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="admin-subtabs"
          role="tablist"
          aria-label="Sections affectation IA"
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

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 lg:border-0 lg:pt-0">
          <Button size="sm" variant="secondary" onClick={onOpenImport}>
            <Upload className="h-3.5 w-3.5" /> Importer Excel
          </Button>
          <Button size="sm" variant="secondary" onClick={onShowProjectModal}>
            <Plus className="h-3.5 w-3.5" /> Projet
          </Button>
          {onDownloadCsv && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onDownloadCsv('/reporting/all-projects-complete.xlsx?level=ALL', 'etat_affectations_pfe.xlsx')
              }
            >
              <Download className="h-3.5 w-3.5" /> Exporter (.xlsx)
            </Button>
          )}
        </div>
      </div>

      {/* Section 1: Global Optimal Allocation */}
      {activeSection === 'allocation' && (
        <div className="space-y-4">
          {/* Compact 3-Metric Readiness Strip + Direct Simulate CTA */}
          <div className="rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#1E2D44]">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[#2E415B]">À affecter :</span>
                  <strong
                    className={`font-heading text-sm font-bold ${
                      awaitingCount === 0
                        ? 'text-emerald-600'
                        : !capacityEnough
                        ? 'text-red-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {awaitingCount}
                  </strong>
                  <span className="text-[11px] text-slate-500">({supervisedCount} déjà encadrés)</span>
                </div>
                <span className="hidden sm:inline text-slate-300">|</span>
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[#2E415B]">Capacité libre :</span>
                  <strong
                    className={`font-heading text-sm font-bold ${
                      totalFreeSlots === 0 || !capacityEnough ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {totalFreeSlots} places
                  </strong>
                  <span className="text-[11px] text-slate-500">({availableProfsCount} enseignants)</span>
                </div>
                <span className="hidden sm:inline text-slate-300">|</span>
                {awaitingCount === 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Tous les projets sont encadrés
                  </span>
                ) : capacityEnough ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Capacité suffisante
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> Manque {awaitingCount - totalFreeSlots} place(s)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  disabled={allocLoading || awaitingCount === 0 || totalFreeSlots === 0}
                  title={
                    awaitingCount === 0
                      ? 'Tous les projets disposent déjà d’un encadrant.'
                      : totalFreeSlots === 0
                      ? 'Aucune place d’encadrement libre chez les enseignants.'
                      : undefined
                  }
                  onClick={onPreviewAllocation}
                >
                  <Sparkles className="h-4 w-4" />
                  {allocLoading
                    ? 'Optimisation IA...'
                    : awaitingCount === 0
                    ? 'Tous les projets sont encadrés'
                    : totalFreeSlots === 0
                    ? 'Aucune place libre'
                    : 'Simuler l\u2019affectation optimale'}
                </Button>
                {allocPreview?.suggestions?.length > 0 && (
                  <Button disabled={confirmingAlloc} onClick={onConfirmAllocation}>
                    <CheckCircle2 className="h-4 w-4" />
                    {confirmingAlloc
                      ? 'Validation...'
                      : `Confirmer (${allocPreview.suggestions.length})`}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Preview Results Table / Ready State */}
          {allocPreview ? (
            <Card
              title={`Simulation d'affectation (${filteredSuggestions.length} proposition${filteredSuggestions.length > 1 ? 's' : ''})`}
              subtitle={allocPreview.objective_explanation}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={previewSearch}
                      onChange={(e) => setPreviewSearch(e.target.value)}
                      placeholder="Filtrer projet, étudiant, prof..."
                      className="input-field py-1.5 pl-8 text-xs w-56"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={onCancelAllocation}>
                    Fermer
                  </Button>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={statusBadgeVariant(allocPreview.solver_status)}>
                    {allocPreview.solver_status}
                  </Badge>
                  <Badge variant="green">Préservés : {allocPreview.preserved_confirmed_count}</Badge>
                  <Badge variant="teal">Proposés : {allocPreview.suggested_count}</Badge>
                  {avgCompatibility !== null && (
                    <Badge variant="navy">Score moyen : {avgCompatibility}%</Badge>
                  )}
                  {allocPreview.unassigned_count > 0 && (
                    <Badge variant="amber">Non affectés : {allocPreview.unassigned_count}</Badge>
                  )}
                  <Badge variant="neutral">{allocPreview.execution_time_seconds}s</Badge>
                </div>

                {allocPreview.unassigned_reasons && Object.keys(allocPreview.unassigned_reasons).length > 0 && (
                  <div className="rounded-[5px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                    <div className="font-semibold mb-1">Projets sans encadrant compatible :</div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                      {Object.entries(allocPreview.unassigned_reasons).map(([pid, reason]: [string, any]) => (
                        <li key={pid}>Projet #{pid} : {String(reason)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {filteredSuggestions.length > 0 ? (
                  <>
                    {/* Mobile Cards */}
                    <div className="space-y-2 md:hidden">
                      {filteredSuggestions.map((s: any) => (
                        <div key={s.project_id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3 text-xs space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <strong className="text-[#21385C]">{s.project_title}</strong>
                            <Badge variant="teal">{s.compatibility_score}%</Badge>
                          </div>
                          <div className="text-[11px] text-[#2E415B]">
                            {cleanDisplayName(s.student_name)} → <strong className="text-[#1E75AD]">{cleanDisplayName(s.suggested_professor_name)}</strong>
                          </div>
                          <div className="text-[11px] text-slate-500">{(s.reasons || []).join(' · ')}</div>
                        </div>
                      ))}
                    </div>

                    {/* Clean Institutional Desktop Table */}
                    <div className="hidden md:block overflow-x-auto rounded-[5px] border border-[#CFD9E6]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="univ-table-head text-white">
                            <th className="p-2.5 font-semibold">Projet &amp; Étudiant</th>
                            <th className="p-2.5 font-semibold">Encadrant optimal</th>
                            <th className="p-2.5 w-24 text-center font-semibold">Score IA</th>
                            <th className="p-2.5 font-semibold">Justification IA</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D8DEE6]">
                          {filteredSuggestions.map((s: any, idx: number) => (
                            <tr key={s.project_id} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                              <td className="p-2.5">
                                <div className="font-semibold text-[#21385C]">{s.project_title}</div>
                                <div className="text-[11px] text-[#2E415B]">{cleanDisplayName(s.student_name)}</div>
                              </td>
                              <td className="p-2.5 font-semibold text-[#1E75AD]">
                                {cleanDisplayName(s.suggested_professor_name)}
                              </td>
                              <td className="p-2.5 text-center">
                                <Badge variant={s.compatibility_score >= 70 ? 'green' : 'teal'}>
                                  {s.compatibility_score}%
                                </Badge>
                              </td>
                              <td className="p-2.5 text-[11px] text-[#2E415B]">
                                {(s.reasons || []).join(' · ')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <Button variant="secondary" onClick={onCancelAllocation}>Fermer la simulation</Button>
                      <Button disabled={confirmingAlloc} onClick={onConfirmAllocation}>
                        <CheckCircle2 className="h-4 w-4" />
                        {confirmingAlloc
                          ? 'Confirmation...'
                          : `Confirmer ces ${allocPreview.suggestions.length} affectation(s)`}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-600">Aucune proposition ne correspond au filtre.</p>
                )}
              </div>
            </Card>
          ) : (
            <EmptyState
              title="Aucune simulation en cours"
              description="Cliquez sur « Simuler l'affectation optimale » pour calculer la meilleure répartition encadrant–projet sans modifier les encadrements existants."
            />
          )}
        </div>
      )}

      {/* Section 2: Pondérations IA */}
      {activeSection === 'ai_settings' && (
        <div className="mx-auto max-w-2xl">
          <Card
            title="Pondérations du Matching IA"
            actions={
              <Badge variant={weightsSumPct === 100 ? 'green' : 'red'}>
                Total : {weightsSumPct}%
              </Badge>
            }
          >
            <form onSubmit={onSaveWeights} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'technical_skills', label: 'Compétences techniques' },
                  { key: 'semantic_similarity', label: 'Similarité sémantique' },
                  { key: 'academic_domain', label: 'Domaine académique' },
                  { key: 'research_interests', label: 'Intérêts de recherche' },
                ].map(({ key, label }) => (
                  <div key={key} className="rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-bold text-[#21385C]">{label}</label>
                      <span className="text-[11px] font-semibold text-[#1E75AD]">
                        {Math.round(Number((weights as any)[key] || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="number" step="0.05" min="0" max="1"
                      value={(weights as any)[key]}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
                        onWeightsChange({ ...weights, [key]: clamped });
                      }}
                      className="input-field bg-white py-1.5 text-xs font-bold"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#2E415B]">
                  La somme des 4 coefficients doit être égale à <strong>1.00 (100%)</strong>.
                </span>
                <Button type="submit" size="sm" disabled={weightsSumPct !== 100}>
                  Enregistrer
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
