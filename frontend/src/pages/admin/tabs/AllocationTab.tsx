import React from 'react';
import { Plus, Sparkles, Upload } from 'lucide-react';
import { Badge, Button, Card, statusBadgeVariant } from '../../../components/ui';

interface Props {
  projects: any[];
  professors: any[];
  weights: { technical_skills: number; semantic_similarity: number; academic_domain: number; research_interests: number };
  allocPreview: any;
  allocLoading: boolean;
  confirmingAlloc: boolean;
  evalReport: any;
  evalLoading: boolean;
  showEvalBenchmark: boolean;
  onWeightsChange: (w: any) => void;
  onSaveWeights: (e: React.FormEvent) => void;
  onPreviewAllocation: () => void;
  onConfirmAllocation: () => void;
  onCancelAllocation: () => void;
  onRunEval: () => void;
  onToggleEvalBenchmark: () => void;
  onOpenImport: () => void;
  onShowProjectModal: () => void;
}

export const AllocationTab: React.FC<Props> = ({
  projects, professors, weights, allocPreview, allocLoading,
  confirmingAlloc, evalReport, evalLoading, showEvalBenchmark,
  onWeightsChange, onSaveWeights, onPreviewAllocation, onConfirmAllocation,
  onCancelAllocation, onRunEval, onToggleEvalBenchmark, onOpenImport, onShowProjectModal,
}) => {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Matching Weights */}
        <Card title="Pondérations du Matching IA">
          <form onSubmit={onSaveWeights} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'technical_skills', label: 'Compétences techniques' },
                { key: 'semantic_similarity', label: 'Similarité sémantique' },
                { key: 'academic_domain', label: 'Domaine académique' },
                { key: 'research_interests', label: 'Intérêts de recherche' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="label-field">{label}</label>
                  <input
                    type="number" step="0.05" min="0" max="1"
                    value={(weights as any)[key]}
                    onChange={(e) => onWeightsChange({ ...weights, [key]: Number(e.target.value) })}
                    className="input-field"
                  />
                </div>
              ))}
            </div>
            <Button type="submit" size="sm">Enregistrer</Button>
          </form>
        </Card>

        {/* AI Evaluation */}
        <Card
          title="Évaluation du moteur IA (Avancé)"
          actions={
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={onToggleEvalBenchmark}>
                {showEvalBenchmark ? 'Masquer' : 'Afficher métriques'}
              </Button>
              {showEvalBenchmark && (
                <Button size="sm" variant="secondary" disabled={evalLoading} onClick={onRunEval}>
                  {evalLoading ? 'Calcul...' : 'Évaluer'}
                </Button>
              )}
            </div>
          }
        >
          {!showEvalBenchmark ? (
            <p className="text-xs text-slate-500">
              Métriques internes (Precision@3, NDCG@3) masquées pour alléger l&apos;interface.
            </p>
          ) : evalReport ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <Badge variant="navy">
                  {evalReport.dataset_size} requêtes × {evalReport.professor_corpus_size || professors.length} enseignants
                </Badge>
                {evalReport.semantic_backend && (
                  <Badge variant="teal">{evalReport.semantic_backend}</Badge>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F1F5F9] text-slate-600">
                      <th className="p-2">Stratégie</th>
                      <th className="p-2">P@3</th>
                      <th className="p-2">R@3</th>
                      <th className="p-2">Hit@3</th>
                      <th className="p-2">NDCG@3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Object.entries(evalReport.metrics_by_strategy)
                      .filter(([k]) => k !== 'semantic_only')
                      .map(([k, m]: [string, any]) => (
                        <tr key={k} className={k === 'combined' ? 'bg-[#EFF6FF] font-semibold' : ''}>
                          <td className="p-2 font-mono">{k === 'combined' ? 'combined (Hybride)' : k}</td>
                          <td className="p-2">{m['precision@3']}</td>
                          <td className="p-2">{m['recall@3']}</td>
                          <td className="p-2">{m['hit_rate@3']}</td>
                          <td className="p-2">{m['ndcg@3']}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {evalReport.note && (
                <p className="text-[11px] leading-relaxed text-slate-500">{evalReport.note}</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Cliquez sur « Évaluer » pour mesurer Precision@3, Recall@3 et NDCG@3.
            </p>
          )}
        </Card>
      </div>

      {/* Global Allocation */}
      <Card
        title="Allocation Étudiants–Encadrants"
        actions={
          <Button disabled={allocLoading} onClick={onPreviewAllocation}>
            <Sparkles className="h-4 w-4" />
            {allocLoading ? 'Analyse...' : 'Simuler l\u2019allocation'}
          </Button>
        }
      >
        {projects.filter((p) => !p.supervisor_id).length === 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
            <span>
              <strong>Aucun projet en attente d&apos;encadrant</strong> ({projects.length} projet(s) ·{' '}
              {professors.length} enseignants). Importez vos groupes et sujets ou ajoutez-en un.
            </span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onOpenImport}>
                <Upload className="h-3.5 w-3.5" /> Importer Excel
              </Button>
              <Button size="sm" onClick={onShowProjectModal}>
                <Plus className="h-3.5 w-3.5" /> Ajouter manuellement
              </Button>
            </div>
          </div>
        )}

        {allocPreview ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant={statusBadgeVariant(allocPreview.solver_status)}>
                {allocPreview.solver_status}
              </Badge>
              <Badge variant="green">Encadrements préservés : {allocPreview.preserved_confirmed_count}</Badge>
              <Badge variant="teal">Nouvelles propositions : {allocPreview.suggested_count}</Badge>
              {allocPreview.unassigned_count > 0 && (
                <Badge variant="amber">Non affectés : {allocPreview.unassigned_count}</Badge>
              )}
              <Badge variant="neutral">Temps : {allocPreview.execution_time_seconds}s</Badge>
            </div>
            <p className="text-xs text-slate-600">{allocPreview.objective_explanation}</p>

            {allocPreview.unassigned_reasons && Object.keys(allocPreview.unassigned_reasons).length > 0 && (
              <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <div className="font-semibold mb-1">Projets sans encadrant compatible :</div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                  {Object.entries(allocPreview.unassigned_reasons).map(([pid, reason]: [string, any]) => (
                    <li key={pid}>Projet #{pid} : {String(reason)}</li>
                  ))}
                </ul>
              </div>
            )}

            {allocPreview.suggestions.length > 0 ? (
              <>
                <div className="space-y-2">
                  {allocPreview.suggestions.map((s: any) => (
                    <div key={s.project_id} className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-[#2C4B7C]">{s.project_title}</strong> ({s.student_name})
                          <span className="mx-2 text-slate-400">→</span>
                          <strong className="text-[#0D6EFD]">{s.suggested_professor_name}</strong>
                        </div>
                        <Badge variant="teal">{s.compatibility_score}%</Badge>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">{s.reasons.join(' · ')}</div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={onCancelAllocation}>Fermer la simulation</Button>
                  <Button disabled={confirmingAlloc} onClick={onConfirmAllocation}>
                    {confirmingAlloc
                      ? 'Confirmation...'
                      : `Confirmer ces ${allocPreview.suggestions.length} affectation(s)`}
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-600">Aucun projet non affecté à traiter.</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Lancez une simulation pour obtenir des propositions d&apos;affectation explicables avant toute confirmation.
          </p>
        )}
      </Card>
    </div>
  );
};
