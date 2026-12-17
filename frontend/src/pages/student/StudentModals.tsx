import React from 'react';
import { Lock, Send } from 'lucide-react';
import { AlertBanner, Badge, Button, ConfirmModal, Modal } from '../../components/ui';
import {
  ProfessorProfile,
  ProjectItem,
  ProjectTopicItem,
  SupervisionRequestItem,
  SupervisorRecommendation,
} from '../../types';

export const extractCodeAndTitle = (tp: ProjectTopicItem) => {
  const m = tp.title.match(/^\[(projet-\d+)\]\s*(.*)$/i);
  if (m) return { code: (tp.code || m[1]).toLowerCase(), cleanTitle: m[2] };
  return { code: tp.code || `projet-${tp.id}`, cleanTitle: tp.title };
};

const extractTargetPills = (profileText: string): string[] => {
  const cleaned = profileText.replace(/^Destiné à\s*:\s*/i, '').replace(/\(.*?\)/g, '').trim();
  if (!cleaned) return ['tous les niveaux'];
  const parts = cleaned.split(/[,/]+/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
};

const formatTopicTeamLabel = (tp: ProjectTopicItem): string | null => {
  if (tp.min_team_size === undefined || tp.max_team_size === undefined) return null;
  if (tp.min_team_size === tp.max_team_size) return `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`;
  return `${tp.min_team_size}–${tp.max_team_size} étudiants`;
};

export interface StudentModalsProps {
  topics: ProjectTopicItem[];
  hasActiveProject: boolean;
  topicPhaseClosed: boolean;
  supervisedProject: ProjectItem | null;
  // Topic Detail Modal
  detailTopicTarget: ProjectTopicItem | null;
  onCloseDetailTopic: () => void;
  onApplyFromDetail: (target: ProjectTopicItem, message: string) => void;
  // Professor Profile Modal
  selectedProfProfile: ProfessorProfile | null;
  onCloseProfProfile: () => void;
  onApplyFromProfProfile: (target: ProjectTopicItem, message: string) => void;
  // Milestone Deliverable Modal
  editingMilestone: { projectId: number; milestone: any; progress: number; status: string; link: string; note: string } | null;
  milestoneModalError: string | null;
  savingMilestone: boolean;
  onChangeEditingMilestone: (next: { projectId: number; milestone: any; progress: number; status: string; link: string; note: string } | null) => void;
  onDismissMilestoneError: () => void;
  onSaveMilestoneModal: () => void;
  // Resubmit Modal
  resubmitTarget: SupervisionRequestItem | null;
  resubmitTitle: string;
  resubmitDesc: string;
  resubmitMsg: string;
  resubmitting: boolean;
  resubmitError: string | null;
  onCloseResubmit: () => void;
  onDismissResubmitError: () => void;
  onChangeResubmitTitle: (v: string) => void;
  onChangeResubmitDesc: (v: string) => void;
  onChangeResubmitMsg: (v: string) => void;
  onSubmitResubmit: () => void;
  // Direct Apply Topic Modal
  applyTopicTarget: ProjectTopicItem | null;
  applyTopicMessage: string;
  applyingTopic: boolean;
  applyTopicError: string | null;
  onCloseApplyTopic: () => void;
  onDismissApplyTopicError: () => void;
  onChangeApplyTopicMessage: (v: string) => void;
  onDirectApplyTopic: () => void;
  // Request Supervision Modal
  requestTarget: SupervisorRecommendation | null;
  requestMessage: string;
  sendingRequest: boolean;
  requestModalError: string | null;
  onCloseRequestTarget: () => void;
  onDismissRequestModalError: () => void;
  onChangeRequestMessage: (v: string) => void;
  onSendRequest: () => void;
  // Compare Professors Modal
  showCompareModal: boolean;
  comparedProfessors: SupervisorRecommendation[];
  onCloseCompareModal: () => void;
  // Edit Student Project Modal
  editProjectTarget: ProjectItem | null;
  editProjTitle: string;
  editProjDesc: string;
  editProjDomain: string;
  editProjSubdomain: string;
  editProjSkills: string;
  editProjTech: string;
  editProjResearch: string;
  editProjVisibility: 'PRIVATE' | 'PUBLIC';
  savingEditProj: boolean;
  editProjError: string | null;
  onCloseEditProject: () => void;
  onDismissEditProjError: () => void;
  onChangeEditProjTitle: (v: string) => void;
  onChangeEditProjDesc: (v: string) => void;
  onChangeEditProjDomain: (v: string) => void;
  onChangeEditProjSubdomain: (v: string) => void;
  onChangeEditProjSkills: (v: string) => void;
  onChangeEditProjTech: (v: string) => void;
  onChangeEditProjResearch: (v: string) => void;
  onChangeEditProjVisibility: (v: 'PRIVATE' | 'PUBLIC') => void;
  onSaveEditProject: (e: React.FormEvent) => void;
  // Confirm Modal
  confirmAction: {
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'primary' | 'danger';
    onConfirm: () => Promise<void>;
  } | null;
  confirmBusy: boolean;
  onCancelConfirm: () => void;
  onExecuteConfirm: () => Promise<void>;
}

export const StudentModals: React.FC<StudentModalsProps> = ({
  topics,
  hasActiveProject,
  topicPhaseClosed,
  supervisedProject,
  detailTopicTarget,
  onCloseDetailTopic,
  onApplyFromDetail,
  selectedProfProfile,
  onCloseProfProfile,
  onApplyFromProfProfile,
  editingMilestone,
  milestoneModalError,
  savingMilestone,
  onChangeEditingMilestone,
  onDismissMilestoneError,
  onSaveMilestoneModal,
  resubmitTarget,
  resubmitTitle,
  resubmitDesc,
  resubmitMsg,
  resubmitting,
  resubmitError,
  onCloseResubmit,
  onDismissResubmitError,
  onChangeResubmitTitle,
  onChangeResubmitDesc,
  onChangeResubmitMsg,
  onSubmitResubmit,
  applyTopicTarget,
  applyTopicMessage,
  applyingTopic,
  applyTopicError,
  onCloseApplyTopic,
  onDismissApplyTopicError,
  onChangeApplyTopicMessage,
  onDirectApplyTopic,
  requestTarget,
  requestMessage,
  sendingRequest,
  requestModalError,
  onCloseRequestTarget,
  onDismissRequestModalError,
  onChangeRequestMessage,
  onSendRequest,
  showCompareModal,
  comparedProfessors,
  onCloseCompareModal,
  editProjectTarget,
  editProjTitle,
  editProjDesc,
  editProjDomain,
  editProjSubdomain,
  editProjSkills,
  editProjTech,
  editProjResearch,
  editProjVisibility,
  savingEditProj,
  editProjError,
  onCloseEditProject,
  onDismissEditProjError,
  onChangeEditProjTitle,
  onChangeEditProjDesc,
  onChangeEditProjDomain,
  onChangeEditProjSubdomain,
  onChangeEditProjSkills,
  onChangeEditProjTech,
  onChangeEditProjResearch,
  onChangeEditProjVisibility,
  onSaveEditProject,
  confirmAction,
  confirmBusy,
  onCancelConfirm,
  onExecuteConfirm,
}) => (
  <>
    {/* Topic Detail Modal */}
    <Modal
      open={Boolean(detailTopicTarget)}
      title="Fiche Détaillée du Sujet PFE"
      onClose={onCloseDetailTopic}
      maxWidth="max-w-3xl"
    >
      {detailTopicTarget && (() => {
        const tp = detailTopicTarget;
        const { code, cleanTitle } = extractCodeAndTitle(tp);
        const pills = extractTargetPills(tp.preferred_student_profile);
        const extraDomains = (tp.domains || []).filter((d) => d.toLowerCase() !== tp.domain.toLowerCase());
        const teamLabel = formatTopicTeamLabel(tp);
        const prefSkills = tp.preferred_skills || [];
        const keywords = tp.keywords || [];
        const deliverables = tp.expected_deliverables || [];
        const showProblem = Boolean(tp.problem_statement?.trim()) && tp.problem_statement?.trim() !== tp.description.trim();
        return (
          <div className="space-y-4 text-xs">
            <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <Badge variant="navy">{code}</Badge>
                <Badge variant="teal">{tp.domain}</Badge>
                {extraDomains.map((d) => (
                  <Badge key={d} variant="neutral">{d}</Badge>
                ))}
                {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                {pills.map((pl, i) => <span key={i} className="univ-pill">{pl}</span>)}
              </div>
              <h3 className="text-base font-bold text-[#21385C]">{cleanTitle}</h3>
              <div className="mt-1.5 text-slate-600">
                Encadrant : <strong>{tp.professor_name}</strong> · Places libres :{' '}
                <strong>{tp.professor_remaining_capacity}</strong> · Capacité sujet :{' '}
                <strong>{tp.available_capacity}</strong>
              </div>
            </div>

            {showProblem && (
              <div className="rounded border border-[#BFDBFE] bg-[#EBF6FC]/60 p-3.5">
                <div className="font-bold text-[#21385C] mb-1">Problématique scientifique</div>
                <p className="text-[13px] leading-relaxed text-slate-700">{tp.problem_statement}</p>
              </div>
            )}

            <div className="rounded border border-[#D8DEE6] bg-white p-3.5">
              <div className="font-bold text-[#3D4D6B] mb-1">Description &amp; Objectifs du PFE</div>
              <p className="text-[13px] leading-relaxed text-slate-700">{tp.description}</p>
              {tp.expected_objectives && (
                <p className="mt-2 text-xs text-slate-600">
                  <strong>Objectifs :</strong> {tp.expected_objectives}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Compétences requises</div>
                <div className="flex flex-wrap gap-1">
                  {tp.required_skills.map((sk) => (
                    <Badge key={sk} variant="neutral">{sk}</Badge>
                  ))}
                </div>
              </div>
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Technologies &amp; Outils</div>
                <div className="flex flex-wrap gap-1">
                  {tp.required_technologies.length > 0 ? (
                    tp.required_technologies.map((tech) => (
                      <Badge key={tech} variant="teal">{tech}</Badge>
                    ))
                  ) : (
                    <span className="text-slate-400">Libre selon la solution retenue</span>
                  )}
                </div>
              </div>
            </div>

            {(prefSkills.length > 0 || keywords.length > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {prefSkills.length > 0 && (
                  <div className="rounded border border-[#D8DEE6] bg-white p-3">
                    <div className="font-bold text-[#3D4D6B] mb-1.5">Compétences appréciées (bonus)</div>
                    <div className="flex flex-wrap gap-1">
                      {prefSkills.map((sk) => (
                        <Badge key={sk} variant="teal">+ {sk}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {keywords.length > 0 && (
                  <div className="rounded border border-[#D8DEE6] bg-white p-3">
                    <div className="font-bold text-[#3D4D6B] mb-1.5">Mots-clés</div>
                    <div className="flex flex-wrap gap-1">
                      {keywords.map((kw) => (
                        <span key={kw} className="rounded border border-[#D8DEE6] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600">#{kw}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {deliverables.length > 0 && (
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Livrables attendus</div>
                <ul className="grid gap-1 sm:grid-cols-2 text-slate-700">
                  {deliverables.map((deliv) => (
                    <li key={deliv} className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#2BA6E0]" />
                      <span>{deliv}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(supervisedProject || hasActiveProject || topicPhaseClosed) && (
              <div className="flex items-center gap-2 rounded-[5px] border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                <Lock className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <span>
                  {supervisedProject
                    ? `Vous avez déjà un projet PFE (« ${supervisedProject.title} ») encadré par ${supervisedProject.supervisor_name}. Consultation uniquement.`
                    : topicPhaseClosed
                    ? 'La phase de choix de sujet est clôturée : consultation uniquement.'
                    : 'Vous avez déjà un projet PFE actif : vous ne pouvez pas postuler à un second sujet.'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#D8DEE6] pt-3">
              <Button variant="secondary" onClick={onCloseDetailTopic}>Fermer</Button>
              <Button
                disabled={Boolean(supervisedProject) || hasActiveProject || topicPhaseClosed || tp.professor_remaining_capacity <= 0}
                onClick={() =>
                  onApplyFromDetail(
                    tp,
                    `Bonjour ${tp.professor_name}, après lecture de la fiche détaillée du sujet « ${cleanTitle} », je souhaite solliciter votre encadrement.`
                  )
                }
              >
                <Send className="h-3.5 w-3.5" />
                {supervisedProject
                  ? 'Déjà encadré'
                  : topicPhaseClosed
                  ? 'Phase clôturée'
                  : hasActiveProject
                  ? 'Projet déjà actif'
                  : tp.professor_remaining_capacity <= 0
                  ? 'Capacité complète'
                  : 'Demander ce sujet'}
              </Button>
            </div>
          </div>
        );
      })()}
    </Modal>

    {/* Professor Profile Modal */}
    <Modal
      open={Boolean(selectedProfProfile)}
      title={`Fiche Enseignant — ${selectedProfProfile?.full_name || ''}`}
      onClose={onCloseProfProfile}
      maxWidth="max-w-3xl"
    >
      {selectedProfProfile && (() => {
        const profTopics = topics.filter((tp) => tp.professor_id === selectedProfProfile.id);
        return (
          <div className="space-y-4 text-xs">
            <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-base font-bold text-[#21385C]">{selectedProfProfile.full_name}</div>
                  <div className="text-xs italic text-slate-600">
                    {selectedProfProfile.academic_grade} · {selectedProfProfile.department_name}
                  </div>
                  <div className="mt-1 font-semibold text-[#1E2D44]">{selectedProfProfile.academic_specialization}</div>
                </div>
                <Badge
                  variant={
                    selectedProfProfile.availability && selectedProfProfile.remaining_capacity > 0
                      ? 'green'
                      : 'red'
                  }
                >
                  Capacité : {selectedProfProfile.current_supervision_count}/
                  {selectedProfProfile.maximum_supervision_capacity} ({selectedProfProfile.remaining_capacity} libre)
                </Badge>
              </div>
              {selectedProfProfile.previous_experience && (
                <p className="mt-3 text-[13px] leading-relaxed text-slate-700">{selectedProfProfile.previous_experience}</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Compétences &amp; Technologies</div>
                <div className="flex flex-wrap gap-1">
                  {[
                    ...(selectedProfProfile.technical_skills || []),
                    ...(selectedProfProfile.programming_languages || []),
                    ...(selectedProfProfile.frameworks || []),
                  ].map((s) => (
                    <Badge key={s} variant="neutral">{s}</Badge>
                  ))}
                </div>
              </div>
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Axes de recherche</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {(selectedProfProfile.research_interests || []).map((ri, i) => (
                    <li key={i}>{ri}</li>
                  ))}
                </ul>
              </div>
            </div>

            {selectedProfProfile.supervision_history?.length > 0 && (
              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#3D4D6B] mb-1.5">Exemples de PFE déjà encadrés</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {selectedProfProfile.supervision_history.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}

            {(supervisedProject || hasActiveProject || topicPhaseClosed) && (
              <div className="flex items-center gap-2 rounded-[5px] border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                <Lock className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <span>
                  {supervisedProject
                    ? `Vous avez déjà un projet PFE (« ${supervisedProject.title} ») encadré par ${supervisedProject.supervisor_name}. Vous ne pouvez plus demander un autre sujet ni un autre encadrant.`
                    : topicPhaseClosed
                    ? 'La phase de choix de sujet est clôturée : consultation uniquement.'
                    : 'Vous avez déjà un projet PFE actif : vous ne pouvez pas postuler à un second sujet.'}
                </span>
              </div>
            )}

            <div className="rounded border border-[#D8DEE6] bg-white p-3">
              <div className="font-bold text-[#3D4D6B] mb-2">
                Sujets PFE proposés par cet enseignant ({profTopics.length})
              </div>
              {profTopics.length === 0 ? (
                <p className="text-slate-500">Aucun sujet publié actuellement dans le catalogue.</p>
              ) : (
                <div className="space-y-2">
                  {profTopics.map((tp) => {
                    const { cleanTitle } = extractCodeAndTitle(tp);
                    return (
                      <div key={tp.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D8DEE6] bg-[#F8FAFC] p-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#21385C]">{cleanTitle}</div>
                          <div className="text-[11px] text-slate-500">
                            {tp.domain} · {tp.preferred_student_profile}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          disabled={Boolean(supervisedProject) || hasActiveProject || topicPhaseClosed || selectedProfProfile.remaining_capacity <= 0}
                          onClick={() =>
                            onApplyFromProfProfile(
                              tp,
                              `Bonjour ${tp.professor_name}, après consultation de votre profil, je souhaite travailler avec vous sur le sujet « ${cleanTitle} ».`
                            )
                          }
                        >
                          {supervisedProject
                            ? 'Déjà encadré'
                            : topicPhaseClosed
                            ? 'Phase clôturée'
                            : hasActiveProject
                            ? 'Projet déjà actif'
                            : selectedProfProfile.remaining_capacity <= 0
                            ? 'Capacité complète'
                            : 'Demander ce sujet'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </Modal>

    {/* Milestone Deliverable Submission Modal */}
    <Modal
      open={Boolean(editingMilestone)}
      title={`Soumettre un livrable — ${editingMilestone?.milestone?.title || ''}`}
      onClose={() => {
        onChangeEditingMilestone(null);
        onDismissMilestoneError();
      }}
    >
      {editingMilestone && (
        <div className="space-y-4">
          {milestoneModalError && (
            <AlertBanner type="error" message={milestoneModalError} onDismiss={onDismissMilestoneError} />
          )}
          <div className="rounded border border-[#BFE4F7] bg-[#EBF6FC] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
            <strong>Avancement évalué par l&apos;encadrant : {editingMilestone.progress}%</strong>
            <div className="mt-0.5 text-[11px] text-slate-600">
              Seul l&apos;encadrant définit et ajuste le pourcentage d&apos;avancement de chaque étape du mémoire.
            </div>
          </div>
          <div>
            <label className="label-field">Statut de l&apos;étape</label>
            <select
              value={editingMilestone.status}
              onChange={(e) => onChangeEditingMilestone({ ...editingMilestone, status: e.target.value })}
              className="input-field"
            >
              <option value="IN_PROGRESS">En cours</option>
              <option value="SUBMITTED">Soumis pour validation encadrant</option>
            </select>
          </div>
          <div>
            <label className="label-field">Lien du livrable (GitHub, Overleaf, PDF Drive...)</label>
            <input
              type="url"
              value={editingMilestone.link}
              onChange={(e) => onChangeEditingMilestone({ ...editingMilestone, link: e.target.value })}
              placeholder="https://github.com/..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Note de progression</label>
            <textarea
              rows={3}
              value={editingMilestone.note}
              onChange={(e) => onChangeEditingMilestone({ ...editingMilestone, note: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={savingMilestone}
              onClick={() => {
                onChangeEditingMilestone(null);
                onDismissMilestoneError();
              }}
            >
              Annuler
            </Button>
            <Button disabled={savingMilestone} onClick={onSaveMilestoneModal}>
              {savingMilestone ? 'Enregistrement...' : 'Enregistrer le livrable'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Resubmit Revised Project Idea Modal */}
    <Modal
      open={Boolean(resubmitTarget)}
      title={`Réviser et resoumettre — ${resubmitTarget?.professor_name || ''}`}
      onClose={onCloseResubmit}
      maxWidth="max-w-xl"
    >
      {resubmitTarget && (
        <div className="space-y-4">
          {resubmitError && (
            <AlertBanner type="error" message={resubmitError} onDismiss={onDismissResubmitError} />
          )}
          {resubmitTarget.professor_response_note && (
            <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>Modifications demandées par l&apos;enseignant :</strong>{' '}
              {resubmitTarget.professor_response_note}
            </div>
          )}
          <div>
            <label className="label-field">Titre révisé du projet <span className="text-red-600">*</span></label>
            <input value={resubmitTitle} onChange={(e) => onChangeResubmitTitle(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Description mise à jour <span className="text-red-600">*</span></label>
            <textarea rows={4} value={resubmitDesc} onChange={(e) => onChangeResubmitDesc(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Message de réponse à l&apos;enseignant</label>
            <textarea rows={2} value={resubmitMsg} onChange={(e) => onChangeResubmitMsg(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={resubmitting} onClick={onCloseResubmit}>
              Annuler
            </Button>
            <Button disabled={resubmitting} onClick={onSubmitResubmit}>
              {resubmitting ? 'Envoi...' : 'Mettre à jour & Resoumettre'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Direct Apply to Professor Topic Modal */}
    <Modal
      open={Boolean(applyTopicTarget)}
      title={`Postuler au sujet de ${applyTopicTarget?.professor_name || ''}`}
      onClose={onCloseApplyTopic}
    >
      {applyTopicTarget && (
        <div className="space-y-4">
          {applyTopicError && (
            <AlertBanner type="error" message={applyTopicError} onDismiss={onDismissApplyTopicError} />
          )}
          <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1">
            <div className="font-bold text-[#21385C]">{applyTopicTarget.title}</div>
            <div className="text-slate-600">
              Encadrant : <strong>{applyTopicTarget.professor_name}</strong> · Places restantes :{' '}
              <strong>{applyTopicTarget.professor_remaining_capacity}</strong>
            </div>
            <div className="text-[11px] text-slate-500">
              Cette action crée automatiquement votre projet à partir de ce sujet et envoie une demande d&apos;encadrement officielle à cet enseignant.
            </div>
          </div>
          <div>
            <label className="label-field">Message de motivation</label>
            <textarea rows={4} value={applyTopicMessage} onChange={(e) => onChangeApplyTopicMessage(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={applyingTopic} onClick={onCloseApplyTopic}>
              Annuler
            </Button>
            <Button disabled={applyingTopic} onClick={onDirectApplyTopic}>
              {applyingTopic ? 'Envoi...' : 'Créer le projet et envoyer la demande'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Request Supervision Modal */}
    <Modal
      open={Boolean(requestTarget)}
      title={`Solliciter l'encadrement — ${requestTarget?.full_name || ''}`}
      onClose={onCloseRequestTarget}
    >
      {requestTarget && (
        <div className="space-y-4">
          {requestModalError && (
            <AlertBanner type="error" message={requestModalError} onDismiss={onDismissRequestModalError} />
          )}
          <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
            <div className="font-semibold text-[#21385C]">{requestTarget.academic_specialization}</div>
            <div className="mt-1 text-slate-600">
              Compatibilité IA : <strong>{requestTarget.overall_score.toFixed(0)}%</strong> · Places
              disponibles : <strong>{requestTarget.remaining_capacity}</strong>
            </div>
          </div>
          <div>
            <label className="label-field">Message de motivation à l&apos;enseignant</label>
            <textarea rows={4} value={requestMessage} onChange={(e) => onChangeRequestMessage(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={sendingRequest} onClick={onCloseRequestTarget}>
              Annuler
            </Button>
            <Button disabled={sendingRequest} onClick={onSendRequest}>
              {sendingRequest ? 'Envoi...' : 'Confirmer la demande'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Side-by-side Professor Comparison Modal */}
    <Modal
      open={showCompareModal}
      title="Comparaison côte à côte des encadrants"
      onClose={onCloseCompareModal}
      maxWidth="max-w-4xl"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="univ-table-head text-white">
              <th className="p-2.5 font-semibold text-white">Critère</th>
              {comparedProfessors.map((p) => (
                <th key={p.professor_id} className="p-2.5 font-bold text-white">{p.full_name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {[
              { label: 'Score global', render: (p: SupervisorRecommendation) => <span className="text-base font-bold text-[#1E75AD]">{p.overall_score.toFixed(0)}%</span> },
              { label: 'Spécialisation', render: (p: SupervisorRecommendation) => p.academic_specialization },
              { label: 'Compétences / Sémantique / Domaine / Recherche', render: (p: SupervisorRecommendation) => `${p.score_breakdown.technical_skills.toFixed(0)}% / ${p.score_breakdown.semantic_similarity.toFixed(0)}% / ${p.score_breakdown.academic_domain.toFixed(0)}% / ${p.score_breakdown.research_interests.toFixed(0)}%` },
              { label: 'Compétences correspondantes', render: (p: SupervisorRecommendation) => p.matched_skills.join(', ') || '—' },
              { label: 'Non vérifiées', render: (p: SupervisorRecommendation) => <span className="text-amber-800">{p.missing_or_unverified_skills.join(', ') || 'Aucune'}</span> },
              { label: 'Capacité restante', render: (p: SupervisorRecommendation) => `${p.remaining_capacity} / ${p.maximum_supervision_capacity}` },
            ].map(({ label, render }) => (
              <tr key={label}>
                <td className="p-2.5 font-medium text-slate-600">{label}</td>
                {comparedProfessors.map((p) => <td key={p.professor_id} className="p-2.5">{render(p)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>

    {/* Edit Student Project Modal */}
    <Modal
      open={Boolean(editProjectTarget)}
      title="Modifier mon projet PFE"
      onClose={onCloseEditProject}
      maxWidth="max-w-xl"
    >
      <form onSubmit={onSaveEditProject} className="space-y-3.5">
        {editProjError && (
          <AlertBanner type="error" message={editProjError} onDismiss={onDismissEditProjError} />
        )}
        <div>
          <label className="label-field">Titre du projet <span className="text-red-600">*</span></label>
          <input
            required
            minLength={5}
            maxLength={220}
            value={editProjTitle}
            onChange={(e) => onChangeEditProjTitle(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Description détaillée <span className="text-red-600">*</span></label>
          <textarea
            required
            minLength={15}
            rows={4}
            value={editProjDesc}
            onChange={(e) => onChangeEditProjDesc(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Domaine principal</label>
            <input value={editProjDomain} onChange={(e) => onChangeEditProjDomain(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Sous-domaine</label>
            <input value={editProjSubdomain} onChange={(e) => onChangeEditProjSubdomain(e.target.value)} className="input-field" />
          </div>
        </div>
        <div>
          <label className="label-field">Compétences techniques (virgules)</label>
          <input value={editProjSkills} onChange={(e) => onChangeEditProjSkills(e.target.value)} className="input-field" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Technologies préférées (virgules)</label>
            <input value={editProjTech} onChange={(e) => onChangeEditProjTech(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Axes de recherche (virgules)</label>
            <input value={editProjResearch} onChange={(e) => onChangeEditProjResearch(e.target.value)} className="input-field" />
          </div>
        </div>
        <div>
          <label className="label-field">Visibilité auprès des enseignants</label>
          <select
            value={editProjVisibility}
            onChange={(e) => onChangeEditProjVisibility(e.target.value as 'PRIVATE' | 'PUBLIC')}
            className="input-field"
          >
            <option value="PUBLIC">Public (visible dans la découverte enseignants)</option>
            <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" disabled={savingEditProj} onClick={onCloseEditProject}>
            Annuler
          </Button>
          <Button type="submit" disabled={savingEditProj}>
            {savingEditProj ? 'Enregistrement...' : 'Enregistrer les modifications'}
          </Button>
        </div>
      </form>
    </Modal>

    <ConfirmModal
      open={Boolean(confirmAction)}
      title={confirmAction?.title || ''}
      message={confirmAction?.message || ''}
      confirmLabel={confirmAction?.confirmLabel}
      variant={confirmAction?.variant}
      loading={confirmBusy}
      onCancel={onCancelConfirm}
      onConfirm={onExecuteConfirm}
    />
  </>
);
