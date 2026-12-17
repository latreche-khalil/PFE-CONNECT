import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ChevronUp, ExternalLink, Lock, Scale, Send, UserCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ScoreBar, Spinner } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';
import { MatchingResponse, ProjectItem, SupervisorRecommendation, SupervisionRequestItem } from '../../../types';

interface Props {
  projects: ProjectItem[];
  requests: SupervisionRequestItem[];
  supervisedProject: ProjectItem | null;
  selectedProjectId: number | null;
  matchingData: MatchingResponse | null;
  matchingLoading: boolean;
  compareIds: number[];
  onProjectSelect: (id: number) => void;
  onCompareToggle: (professorId: number) => void;
  onShowCompareModal: () => void;
  onOpenRequestModal: (rec: SupervisorRecommendation) => void;
  onNavigate: (tab: string) => void;
}

export const MatchingTab: React.FC<Props> = ({
  projects, requests, supervisedProject, selectedProjectId, matchingData, matchingLoading,
  compareIds,
  onProjectSelect, onCompareToggle, onShowCompareModal,
  onOpenRequestModal, onNavigate,
}) => {
  const navigate = useNavigate();
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  // Hard guard: student already has a supervised PFE project -> block access to requesting another supervisor
  if (supervisedProject) {
    return (
      <Card>
        <div className="mx-auto max-w-2xl py-6 text-center space-y-4">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
            <UserCheck className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3EC] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#2E415B]">
              <Lock className="h-3 w-3 text-[#2E8BC0]" /> Accès restreint — Encadrement déjà attribué
            </div>
            <h3 className="font-heading text-lg font-bold text-[#21385C]">
              Vous avez déjà un projet PFE et un encadrant
            </h3>
            <p className="text-sm leading-relaxed text-[#2E415B]">
              Votre projet <strong className="text-[#1E2D44]">« {supervisedProject.title} »</strong> est déjà encadré par{' '}
              <strong className="text-[#1E2D44]">{cleanDisplayName(supervisedProject.supervisor_name)}</strong>. Vous ne pouvez donc pas rechercher ni demander un autre encadrant.
            </p>
          </div>

          <div className="mx-auto max-w-lg rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] p-3.5 text-left text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#2E415B]">Encadrant assigné</span>
              <span className="font-bold text-[#21385C]">{cleanDisplayName(supervisedProject.supervisor_name)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#2E415B]">Domaine</span>
              <span className="font-medium text-[#1E2D44]">{supervisedProject.domain}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#2E415B]">Avancement actuel</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> {supervisedProject.overall_progress_pct ?? 0}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button onClick={() => onNavigate('supervisor')}>
              <UserCheck className="h-4 w-4" /> Accéder à mon suivi &amp; soutenance
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/projects/${supervisedProject.id}`)}>
              <ExternalLink className="h-4 w-4" /> Ouvrir l&apos;espace projet
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        title="Déposez d'abord un projet PFE"
        description="Le moteur IA analyse votre projet pour recommander les enseignants les plus compatibles."
        action={<Button onClick={() => onNavigate('projects')}>Déposer mon projet</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card
        title="Encadrants recommandés par l'IA"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {projects.length > 1 && (
              <select
                aria-label="Sélectionner un projet"
                value={selectedProjectId || ''}
                onChange={(e) => onProjectSelect(Number(e.target.value))}
                className="input-field w-auto text-xs"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            )}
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
            <div className="space-y-3">
              {matchingData.recommendations.map((rec, index) => {
                const isCompared = compareIds.includes(rec.professor_id);
                const isExpanded = Boolean(expandedIds[rec.professor_id]);
                const alreadyRequested = requests.some(
                  (r) =>
                    r.project_id === selectedProjectId &&
                    r.professor_id === rec.professor_id &&
                    (r.status === 'PENDING' || r.status === 'ACCEPTED')
                );
                const isSupervised = Boolean(
                  projects.find((p) => p.id === selectedProjectId)?.supervisor_id
                );

                return (
                  <div
                    key={rec.professor_id}
                    className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={index === 0 ? 'navy' : 'teal'}>#{index + 1}</Badge>
                          <h4 className="font-heading text-base font-bold text-[#21385C]">
                            {cleanDisplayName(rec.full_name)}
                          </h4>
                          <span className="text-xs font-medium text-[#2E415B]">
                            ({rec.academic_grade})
                          </span>
                          <Badge variant="green">
                            {rec.remaining_capacity} place(s) libre(s)
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#2E415B]">
                          {rec.academic_specialization}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-heading text-2xl font-bold text-[#1E75AD]">
                          {rec.overall_score.toFixed(0)}%
                        </div>
                        <div className="text-[11px] font-medium text-[#2E415B]">Compatibilité</div>
                      </div>
                    </div>

                    {/* Concise Verified Skills & Top Reason */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {rec.matched_skills.slice(0, 6).map((s) => (
                        <Badge key={s} variant="green">✓ {s}</Badge>
                      ))}
                      {rec.missing_or_unverified_skills.slice(0, 3).map((s) => (
                        <Badge key={s} variant="neutral">{s}</Badge>
                      ))}
                    </div>

                    {rec.explanations[0] && !isExpanded && (
                      <p className="mt-2.5 text-xs font-medium text-[#2E415B]">
                        {rec.explanations[0]}
                      </p>
                    )}

                    {/* Expandable Score Breakdown & Full Reasons */}
                    {isExpanded && (
                      <div className="mt-4 space-y-3 rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <ScoreBar
                            label="Compétences"
                            value={rec.score_breakdown.technical_skills}
                            weightLabel={`${Math.round(matchingData.weights_used.technical_skills * 100)}%`}
                          />
                          <ScoreBar
                            label="Sémantique"
                            value={rec.score_breakdown.semantic_similarity}
                            weightLabel={`${Math.round(matchingData.weights_used.semantic_similarity * 100)}%`}
                          />
                          <ScoreBar
                            label="Domaine"
                            value={rec.score_breakdown.academic_domain}
                            weightLabel={`${Math.round(matchingData.weights_used.academic_domain * 100)}%`}
                          />
                          <ScoreBar
                            label="Recherche"
                            value={rec.score_breakdown.research_interests}
                            weightLabel={`${Math.round(matchingData.weights_used.research_interests * 100)}%`}
                          />
                        </div>
                        {rec.explanations.length > 0 && (
                          <ul className="list-disc space-y-1 border-t border-[#E2E8F0] pt-2.5 pl-4 text-xs text-[#2E415B]">
                            {rec.explanations.map((ex, i) => (
                              <li key={i}>{ex}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({
                            ...prev,
                            [rec.professor_id]: !prev[rec.professor_id],
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E415B] hover:text-[#21385C]"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" /> Masquer le détail
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" /> Détail du score IA
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onCompareToggle(rec.professor_id)}
                        >
                          {isCompared ? 'Retirer' : 'Comparer'}
                        </Button>
                        <Button
                          size="sm"
                          disabled={alreadyRequested || isSupervised || rec.remaining_capacity <= 0}
                          onClick={() => onOpenRequestModal(rec)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          {isSupervised
                            ? 'Déjà encadré'
                            : alreadyRequested
                            ? 'Demande envoyée'
                            : rec.remaining_capacity <= 0
                            ? 'Capacité complète'
                            : "Demander l'encadrement"}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {matchingData.filtered_out.length > 0 && (
              <div className="rounded-[6px] border border-[#CFD9E6] bg-[#F8FAFC] p-4">
                <div className="font-heading text-xs font-bold text-[#21385C]">
                  Enseignants indisponibles ({matchingData.filtered_out.length})
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {matchingData.filtered_out.map((f) => (
                    <div
                      key={f.professor_id}
                      className="flex items-center justify-between rounded border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#21385C]">{f.full_name}</div>
                        <div className="text-[11px] text-red-700">{f.ineligibility_reason}</div>
                      </div>
                      <Badge variant="neutral">{f.overall_score.toFixed(0)}%</Badge>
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
