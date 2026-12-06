import React from 'react';
import { AlertBanner, Button, ConfirmModal, Modal } from '../../components/ui';
import { t } from '../../i18n/fr';
import { ProjectTopicItem, SupervisionRequestItem } from '../../types';

export interface ProfessorModalsProps {
  // Decision Modal
  decisionTarget: { req: SupervisionRequestItem; action: 'accept' | 'reject' | 'revise' } | null;
  decisionNote: string;
  decisionError: string | null;
  processingDecision: boolean;
  onCloseDecision: () => void;
  onDismissDecisionError: () => void;
  onChangeDecisionNote: (v: string) => void;
  onConfirmDecision: () => void;
  // Milestone Progress Modal
  revisionTarget: { projectId: number; milestone: any } | null;
  revisionProgress: number;
  revisionStatus: string;
  revisionFeedback: string;
  revisionError: string | null;
  savingRevision: boolean;
  onCloseRevision: () => void;
  onChangeRevisionProgress: (v: number) => void;
  onChangeRevisionStatus: (v: string) => void;
  onChangeRevisionFeedback: (v: string) => void;
  onSaveRevision: () => void;
  // Jury Evaluation Modal
  evalTarget: any | null;
  evalError: string | null;
  activeEvalRubric: { key: string; label: string; weight: number }[];
  evalScores: Record<string, number>;
  computedPreviewScore: number;
  evalRevisionReason: string;
  evalComments: string;
  savingEval: boolean;
  onCloseEval: () => void;
  onDismissEvalError: () => void;
  onChangeEvalScores: (next: Record<string, number>) => void;
  onChangeEvalRevisionReason: (v: string) => void;
  onChangeEvalComments: (v: string) => void;
  onSaveEvaluation: () => void;
  // Edit Published Topic Modal
  editTopicTarget: ProjectTopicItem | null;
  editTopicError: string | null;
  editTopicTitle: string;
  editTopicDesc: string;
  editTopicDomain: string;
  editTopicStatus: string;
  editTopicSkills: string;
  editTopicTech: string;
  editTopicDifficulty: string;
  editTopicCapacity: number;
  savingEditTopic: boolean;
  onCloseEditTopic: () => void;
  onDismissEditTopicError: () => void;
  onChangeEditTopicTitle: (v: string) => void;
  onChangeEditTopicDesc: (v: string) => void;
  onChangeEditTopicDomain: (v: string) => void;
  onChangeEditTopicStatus: (v: string) => void;
  onChangeEditTopicSkills: (v: string) => void;
  onChangeEditTopicTech: (v: string) => void;
  onChangeEditTopicDifficulty: (v: string) => void;
  onChangeEditTopicCapacity: (v: number) => void;
  onSaveEditTopic: (e: React.FormEvent) => void;
  // Stage Modal
  stageModal: { projectId: number; milestone?: any } | null;
  stageError: string | null;
  stageTitle: string;
  stageDesc: string;
  stageDueDate: string;
  savingStage: boolean;
  onCloseStage: () => void;
  onDismissStageError: () => void;
  onChangeStageTitle: (v: string) => void;
  onChangeStageDesc: (v: string) => void;
  onChangeStageDueDate: (v: string) => void;
  onSaveStage: (e: React.FormEvent) => void;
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

export const ProfessorModals: React.FC<ProfessorModalsProps> = ({
  decisionTarget,
  decisionNote,
  decisionError,
  processingDecision,
  onCloseDecision,
  onDismissDecisionError,
  onChangeDecisionNote,
  onConfirmDecision,
  revisionTarget,
  revisionProgress,
  revisionStatus,
  revisionFeedback,
  revisionError,
  savingRevision,
  onCloseRevision,
  onChangeRevisionProgress,
  onChangeRevisionStatus,
  onChangeRevisionFeedback,
  onSaveRevision,
  evalTarget,
  evalError,
  activeEvalRubric,
  evalScores,
  computedPreviewScore,
  evalRevisionReason,
  evalComments,
  savingEval,
  onCloseEval,
  onDismissEvalError,
  onChangeEvalScores,
  onChangeEvalRevisionReason,
  onChangeEvalComments,
  onSaveEvaluation,
  editTopicTarget,
  editTopicError,
  editTopicTitle,
  editTopicDesc,
  editTopicDomain,
  editTopicStatus,
  editTopicSkills,
  editTopicTech,
  editTopicDifficulty,
  editTopicCapacity,
  savingEditTopic,
  onCloseEditTopic,
  onDismissEditTopicError,
  onChangeEditTopicTitle,
  onChangeEditTopicDesc,
  onChangeEditTopicDomain,
  onChangeEditTopicStatus,
  onChangeEditTopicSkills,
  onChangeEditTopicTech,
  onChangeEditTopicDifficulty,
  onChangeEditTopicCapacity,
  onSaveEditTopic,
  stageModal,
  stageError,
  stageTitle,
  stageDesc,
  stageDueDate,
  savingStage,
  onCloseStage,
  onDismissStageError,
  onChangeStageTitle,
  onChangeStageDesc,
  onChangeStageDueDate,
  onSaveStage,
  confirmAction,
  confirmBusy,
  onCancelConfirm,
  onExecuteConfirm,
}) => (
  <>
    {/* Accept / Revise / Reject Modal */}
    <Modal
      open={Boolean(decisionTarget)}
      title={
        decisionTarget?.action === 'accept'
          ? "Confirmer l'acceptation d'encadrement"
          : decisionTarget?.action === 'revise'
          ? "Demander une modification de l'idée PFE"
          : 'Refuser la demande d’encadrement'
      }
      onClose={onCloseDecision}
    >
      {decisionTarget && (
        <div className="space-y-4">
          {decisionError && (
            <AlertBanner type="error" message={decisionError} onDismiss={onDismissDecisionError} />
          )}
          <p className="text-xs text-slate-700">
            Projet : <strong>{decisionTarget.req.project_title}</strong> — Étudiant :{' '}
            <strong>{decisionTarget.req.student_name}</strong>
          </p>
          <div>
            <label className="label-field">
              {decisionTarget.action === 'revise'
                ? 'Modifications demandées sur le sujet (obligatoire) *'
                : 'Commentaire / Motif (facultatif)'}
            </label>
            <textarea
              rows={3}
              value={decisionNote}
              onChange={(e) => onChangeDecisionNote(e.target.value)}
              placeholder={
                decisionTarget.action === 'revise'
                  ? 'Ex. Précisez le jeu de données cible et la méthodologie d’évaluation avant validation...'
                  : ''
              }
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={processingDecision} onClick={onCloseDecision}>
              Annuler
            </Button>
            <Button
              variant={
                decisionTarget.action === 'reject'
                  ? 'danger'
                  : decisionTarget.action === 'revise'
                  ? 'secondary'
                  : 'primary'
              }
              disabled={processingDecision}
              onClick={onConfirmDecision}
            >
              {processingDecision
                ? 'Traitement...'
                : decisionTarget.action === 'accept'
                ? "Confirmer l'acceptation"
                : decisionTarget.action === 'revise'
                ? 'Envoyer la demande de modification'
                : 'Confirmer le refus'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Supervisor Milestone Progress & Review Modal */}
    <Modal
      open={Boolean(revisionTarget)}
      title={`Définir l'avancement — ${revisionTarget?.milestone?.title || ''}`}
      onClose={onCloseRevision}
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-600">
          En tant qu&apos;encadrant, vous définissez le pourcentage officiel d&apos;avancement de cette étape du mémoire.
        </p>
        {revisionError && (
          <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {revisionError}
          </div>
        )}
        <div>
          <label className="label-field">
            Pourcentage d&apos;avancement :{' '}
            <strong className="text-[#1E75AD]">
              {revisionStatus === 'APPROVED' ? 100 : revisionProgress}%
            </strong>
          </label>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={revisionStatus === 'APPROVED'}
            value={revisionStatus === 'APPROVED' ? 100 : revisionProgress}
            onChange={(e) => onChangeRevisionProgress(Number(e.target.value))}
            className="w-full accent-[#1E75AD]"
          />
        </div>
        <div>
          <label className="label-field">Statut de l&apos;étape</label>
          <select
            value={revisionStatus}
            onChange={(e) => {
              onChangeRevisionStatus(e.target.value);
              if (e.target.value === 'APPROVED') onChangeRevisionProgress(100);
            }}
            className="input-field"
          >
            <option value="NOT_STARTED">Non commencé</option>
            <option value="IN_PROGRESS">En cours</option>
            <option value="SUBMITTED">Soumis par l&apos;étudiant (en revue)</option>
            <option value="REVISION_REQUESTED">Révision demandée</option>
            <option value="APPROVED">Validé (100%)</option>
          </select>
        </div>
        <div>
          <label className="label-field">Remarques / Corrections demandées</label>
          <textarea
            rows={3}
            value={revisionFeedback}
            onChange={(e) => onChangeRevisionFeedback(e.target.value)}
            placeholder="Ex. Compléter les diagrammes de séquence UML et préciser les métriques de test..."
            className="input-field"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={savingRevision} onClick={onCloseRevision}>
            Annuler
          </Button>
          <Button disabled={savingRevision} onClick={onSaveRevision}>
            {savingRevision ? 'Enregistrement...' : "Enregistrer l'avancement"}
          </Button>
        </div>
      </div>
    </Modal>

    {/* Jury Member Official Rubric Evaluation Modal */}
    <Modal
      open={Boolean(evalTarget)}
      title={`Évaluation Jury (${evalTarget ? t.juryRole[evalTarget.jury_role] || evalTarget.jury_role : ''})`}
      onClose={onCloseEval}
      maxWidth="max-w-2xl"
    >
      {evalTarget && (
        <div className="space-y-4">
          {evalError && <AlertBanner type="error" message={evalError} onDismiss={onDismissEvalError} />}
          <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-3 text-xs">
            <div className="font-bold text-[#21385C]">{evalTarget.project_title}</div>
            <div className="mt-0.5 text-slate-600">
              Étudiant : <strong>{evalTarget.student_name}</strong> · Soutenance : {evalTarget.date}{' '}
              {evalTarget.start_time} ({evalTarget.room_name})
            </div>
          </div>

          <div className="space-y-3">
            {activeEvalRubric.map((c) => (
              <div
                key={c.key}
                className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-3 rounded border border-[#D8DEE6] bg-white px-3 py-2.5 text-xs"
              >
                <div className="sm:col-span-7">
                  <div className="font-semibold text-[#1E2D44]">{c.label}</div>
                  <div className="text-[11px] text-slate-500">Poids : {c.weight}%</div>
                </div>
                <div className="sm:col-span-5 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={evalScores[c.key] ?? 0}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const clamped = Number.isNaN(raw) ? 0 : Math.max(0, Math.min(20, raw));
                      onChangeEvalScores({ ...evalScores, [c.key]: clamped });
                    }}
                    className="input-field text-right font-bold"
                  />
                  <span className="text-slate-500 shrink-0">/ 20</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded border border-emerald-300 bg-emerald-50 px-4 py-3">
            <span className="text-xs font-bold uppercase text-emerald-900">
              Note pondérée ({evalTarget.academic_level === 'L3' ? 'Grille L3' : 'Grille M2'})
            </span>
            <span className="text-xl font-extrabold text-[#1E2D44]">
              {computedPreviewScore.toFixed(2)} / 20
            </span>
          </div>

          {evalTarget.my_evaluation && (
            <div>
              <label className="label-field">Motif de modification de la note <span className="text-red-600">*</span></label>
              <input
                required
                minLength={3}
                value={evalRevisionReason}
                onChange={(e) => onChangeEvalRevisionReason(e.target.value)}
                placeholder="Ex. Ajustement suite à la délibération du jury..."
                className="input-field"
              />
            </div>
          )}

          <div>
            <label className="label-field">Observations &amp; remarques du membre de jury</label>
            <textarea
              rows={3}
              value={evalComments}
              onChange={(e) => onChangeEvalComments(e.target.value)}
              placeholder="Points forts, points à améliorer, qualité de la présentation..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={savingEval} onClick={onCloseEval}>
              Annuler
            </Button>
            <Button disabled={savingEval} onClick={onSaveEvaluation}>
              {savingEval ? 'Enregistrement...' : 'Enregistrer mon évaluation'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Edit Published Topic Modal */}
    <Modal
      open={Boolean(editTopicTarget)}
      title="Modifier le sujet PFE"
      onClose={onCloseEditTopic}
      maxWidth="max-w-xl"
    >
      <form onSubmit={onSaveEditTopic} className="space-y-3.5">
        {editTopicError && (
          <AlertBanner type="error" message={editTopicError} onDismiss={onDismissEditTopicError} />
        )}
        <div>
          <label className="label-field">Titre du sujet <span className="text-red-600">*</span></label>
          <input
            required
            minLength={5}
            value={editTopicTitle}
            onChange={(e) => onChangeEditTopicTitle(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Description <span className="text-red-600">*</span></label>
          <textarea
            required
            minLength={15}
            rows={3}
            value={editTopicDesc}
            onChange={(e) => onChangeEditTopicDesc(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Domaine principal <span className="text-red-600">*</span></label>
            <input required value={editTopicDomain} onChange={(e) => onChangeEditTopicDomain(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Statut</label>
            <select value={editTopicStatus} onChange={(e) => onChangeEditTopicStatus(e.target.value)} className="input-field">
              <option value="OPEN">Ouvert (OPEN)</option>
              <option value="FILLED">Pourvu (FILLED)</option>
              <option value="CLOSED">Clôturé (CLOSED)</option>
            </select>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Compétences requises (virgules)</label>
            <input value={editTopicSkills} onChange={(e) => onChangeEditTopicSkills(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Technologies requises (virgules)</label>
            <input value={editTopicTech} onChange={(e) => onChangeEditTopicTech(e.target.value)} className="input-field" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Niveau de difficulté</label>
            <select value={editTopicDifficulty} onChange={(e) => onChangeEditTopicDifficulty(e.target.value)} className="input-field">
              <option value="Intermédiaire">Intermédiaire</option>
              <option value="Master 2">Master 2</option>
              <option value="Avancé">Avancé</option>
              <option value="Recherche">Recherche</option>
            </select>
          </div>
          <div>
            <label className="label-field">Capacité disponible</label>
            <input
              type="number"
              min={0}
              max={6}
              value={editTopicCapacity}
              onChange={(e) => onChangeEditTopicCapacity(Number(e.target.value))}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" disabled={savingEditTopic} onClick={onCloseEditTopic}>
            Annuler
          </Button>
          <Button type="submit" disabled={savingEditTopic}>
            {savingEditTopic ? 'Enregistrement...' : 'Enregistrer les modifications'}
          </Button>
        </div>
      </form>
    </Modal>

    {/* Add / Edit Custom Stage Modal */}
    <Modal
      open={Boolean(stageModal)}
      title={stageModal?.milestone ? "Modifier l'étape du suivi" : 'Ajouter une étape au suivi'}
      onClose={onCloseStage}
    >
      <form onSubmit={onSaveStage} className="space-y-3.5">
        {stageError && <AlertBanner type="error" message={stageError} onDismiss={onDismissStageError} />}
        <p className="text-xs text-slate-500">
          Les modifications apportées aux étapes de ce projet sont automatiquement visibles par l&apos;administration et les étudiants.
        </p>
        <div>
          <label className="label-field">Titre de l&apos;étape <span className="text-red-600">*</span></label>
          <input
            required
            minLength={2}
            maxLength={160}
            value={stageTitle}
            onChange={(e) => onChangeStageTitle(e.target.value)}
            placeholder="Ex. 4. Prototype & Expérimentations"
            className="input-field text-xs"
          />
        </div>
        <div>
          <label className="label-field">Description (optionnelle)</label>
          <textarea
            rows={2}
            maxLength={600}
            value={stageDesc}
            onChange={(e) => onChangeStageDesc(e.target.value)}
            placeholder="Objectifs ou livrables attendus pour cette étape..."
            className="input-field text-xs"
          />
        </div>
        <div>
          <label className="label-field">Échéance souhaitée (optionnelle)</label>
          <input
            type="date"
            value={stageDueDate}
            onChange={(e) => onChangeStageDueDate(e.target.value)}
            className="input-field text-xs"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={savingStage} onClick={onCloseStage}>
            Annuler
          </Button>
          <Button type="submit" disabled={savingStage}>
            {savingStage
              ? 'Enregistrement...'
              : stageModal?.milestone
              ? 'Enregistrer'
              : "Ajouter l'étape"}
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
