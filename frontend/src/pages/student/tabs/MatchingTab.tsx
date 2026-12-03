import React from 'react';
import { Scale, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ScoreBar, Spinner } from '../../../components/ui';
import { MatchingResponse, ProjectItem, SupervisorRecommendation, SupervisionRequestItem } from '../../../types';

interface Props {
  projects: ProjectItem[];
  requests: SupervisionRequestItem[];
  selectedProjectId: number | null;
  matchingData: MatchingResponse | null;
  matchingLoading: boolean;
  compareIds: number[];
  feedbackSent: Record<number, string>;
  onProjectSelect: (id: number) => void;
  onCompareToggle: (professorId: number) => void;
  onShowCompareModal: () => void;
  onOpenRequestModal: (rec: SupervisorRecommendation) => void;
  onSendFeedback: (profId: number, rating: string, score: number) => void;
  onNavigate: (tab: string) => void;
}

export const MatchingTab: React.FC<Props> = ({
  projects, requests, selectedProjectId, matchingData, matchingLoading,
  compareIds, feedbackSent,
  onProjectSelect, onCompareToggle, onShowCompareModal,
  onOpenRequestModal, onSendFeedback, onNavigate,
}) => {
  if (projects.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Déposez d'abord un projet PFE"
          description="Le moteur IA analyse votre projet pour recommander les enseignants les plus compatibles."
          action={<Button onClick={() => onNavigate('projects')}>Déposer mon projet</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card
        title="Encadrants recommandés"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Sélectionner un projet" value={selectedProjectId || ''}
              onChange={(e) => onProjectSelect(Number(e.target.value))}
              className="input-field w-auto text-xs">
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            {compareIds.length >= 2 && (
              <Button size="sm" onClick={onShowCompareModal}>
                <Scale className="h-3.5 w-3.5" /> Comparer ({compareIds.length})
              </Button>
            )}
          </div>
        }
      >
        {matchingLoading ? (
          <Spinner label="Calcul de compatibilité IA en cours..." />
        ) : matchingData ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-[#F1F5F9] px-3.5 py-2 text-xs text-slate-700">
              <div>
                <strong>Pondérations :</strong> Compétences {Math.round(matchingData.weights_used.technical_skills * 100)}% ·
                Sémantique {Math.round(matchingData.weights_used.semantic_similarity * 100)}% ·
                Domaine {Math.round(matchingData.weights_used.academic_domain * 100)}% ·
                Recherche {Math.round(matchingData.weights_used.research_interests * 100)}%
              </div>
            </div>

            <div className="space-y-3">
              {matchingData.recommendations.map((rec, index) => {
                const isCompared = compareIds.includes(rec.professor_id);
                const alreadyRequested = requests.some(
                  (r) => r.project_id === selectedProjectId && r.professor_id === rec.professor_id &&
                    (r.status === 'PENDING' || r.status === 'ACCEPTED')
                );
                return (
                  <div key={rec.professor_id}
                    className="rounded-md border border-slate-200 bg-white p-4 hover:border-[#2BA6E0] transition-colors">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={index === 0 ? 'teal' : 'navy'}>#{index + 1}</Badge>
                          <h4 className="text-base font-bold text-[#2C4B7C]">{rec.full_name}</h4>
                          <span className="text-xs text-slate-500">({rec.academic_grade})</span>
                          <Badge variant="green">
                            Capacité : {rec.remaining_capacity} place(s) ({rec.current_supervision_count}/{rec.maximum_supervision_capacity})
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-700">{rec.academic_specialization}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-[#0D6EFD]">{rec.overall_score.toFixed(0)}%</div>
                        <div className="text-[11px] text-slate-500">Compatibilité globale</div>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <ScoreBar label="Compétences techniques" value={rec.score_breakdown.technical_skills}
                        weightLabel={`${Math.round(matchingData.weights_used.technical_skills * 100)}%`} />
                      <ScoreBar label="Similarité sémantique" value={rec.score_breakdown.semantic_similarity}
                        weightLabel={`${Math.round(matchingData.weights_used.semantic_similarity * 100)}%`} />
                      <ScoreBar label="Domaine académique" value={rec.score_breakdown.academic_domain}
                        weightLabel={`${Math.round(matchingData.weights_used.academic_domain * 100)}%`} />
                      <ScoreBar label="Axes de recherche" value={rec.score_breakdown.research_interests}
                        weightLabel={`${Math.round(matchingData.weights_used.research_interests * 100)}%`} />
                    </div>

                    <div className="mt-4 grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
                      <div>
                        <div className="text-xs font-semibold text-[#2C4B7C]">Pourquoi cette recommandation ?</div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                          {rec.explanations.map((ex, i) => <li key={i}>{ex}</li>)}
                        </ul>
                      </div>
                      <div className="space-y-2">
                        {rec.matched_skills.length > 0 && (
                          <div>
                            <span className="text-[11px] font-semibold text-emerald-800">Compétences vérifiées :</span>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {rec.matched_skills.map((s) => <Badge key={s} variant="green">{s}</Badge>)}
                            </div>
                          </div>
                        )}
                        {rec.missing_or_unverified_skills.length > 0 && (
                          <div>
                            <span className="text-[11px] font-semibold text-amber-800">Non vérifiées dans le profil :</span>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {rec.missing_or_unverified_skills.map((s) => <Badge key={s} variant="amber">{s}</Badge>)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>Pertinence :</span>
                        {[
                          { rating: 'RELEVANT', label: 'Pertinent', icon: <ThumbsUp className="h-3 w-3" />, activeClass: 'border-emerald-400 bg-emerald-50 text-emerald-800' },
                          { rating: 'NOT_RELEVANT', label: 'Peu pertinent', icon: <ThumbsDown className="h-3 w-3" />, activeClass: 'border-red-300 bg-red-50 text-red-800' },
                        ].map(({ rating, label, icon, activeClass }) => (
                          <button key={rating}
                            onClick={() => onSendFeedback(rec.professor_id, rating, rec.overall_score)}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${feedbackSent[rec.professor_id] === rating ? activeClass : 'border-slate-200 hover:bg-slate-50'}`}>
                            {icon} {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary"
                          onClick={() => onCompareToggle(rec.professor_id)}>
                          {isCompared ? 'Retirer comparaison' : 'Comparer'}
                        </Button>
                        <Button size="sm"
                          disabled={alreadyRequested || Boolean(projects.find((p) => p.id === selectedProjectId)?.supervisor_id)}
                          onClick={() => onOpenRequestModal(rec)}>
                          <Send className="h-3.5 w-3.5" />
                          {projects.find((p) => p.id === selectedProjectId)?.supervisor_id ? 'Projet déjà encadré'
                            : alreadyRequested ? 'Demande déjà envoyée'
                            : "Demander l'encadrement"}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {matchingData.filtered_out.length > 0 && (
              <div className="rounded border border-slate-200 bg-[#F1F5F9] p-4">
                <div className="text-xs font-semibold text-[#2C4B7C]">
                  Enseignants exclus par contrainte de capacité / disponibilité ({matchingData.filtered_out.length})
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  La capacité est une contrainte stricte d&apos;éligibilité et n&apos;influe jamais sur le score technique.
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {matchingData.filtered_out.map((f) => (
                    <div key={f.professor_id}
                      className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-xs">
                      <div>
                        <div className="font-semibold text-slate-700">{f.full_name}</div>
                        <div className="text-[11px] text-red-700">{f.ineligibility_reason}</div>
                      </div>
                      <Badge variant="neutral">Score : {f.overall_score.toFixed(0)}%</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
};
