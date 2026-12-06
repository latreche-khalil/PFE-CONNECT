import React from 'react';
import { Award, CheckCircle2, Printer } from 'lucide-react';
import { AlertBanner, Button, ConfirmModal, Modal } from '../../components/ui';
import { t } from '../../i18n/fr';
import { cleanDisplayName } from '../../utils/format';

export interface WorkspaceModalsProps {
  data: any | null;
  proj: any;
  // Student Milestone Modal
  editingMs: { milestone: any; progress: number; status: string; link: string; note: string } | null;
  editingMsError: string | null;
  savingMs: boolean;
  onChangeEditingMs: (next: { milestone: any; progress: number; status: string; link: string; note: string } | null) => void;
  onDismissEditingMsError: () => void;
  onSaveMilestone: () => void;
  // Supervisor Progress & Review Modal
  revisionMs: any | null;
  revisionMsError: string | null;
  revisionProgress: number;
  revisionStatus: string;
  revisionText: string;
  savingRevisionMs: boolean;
  onCloseRevisionMs: () => void;
  onDismissRevisionMsError: () => void;
  onChangeRevisionProgress: (v: number) => void;
  onChangeRevisionStatus: (v: string) => void;
  onChangeRevisionText: (v: string) => void;
  onSaveRevisionMs: () => void;
  // Document Review Modal
  reviewDocTarget: any | null;
  reviewDocError: string | null;
  reviewDocFeedback: string;
  reviewingDoc: boolean;
  onCloseReviewDoc: () => void;
  onDismissReviewDocError: () => void;
  onChangeReviewDocFeedback: (v: string) => void;
  onReviewDoc: (status: 'REVISION_REQUESTED' | 'APPROVED' | 'FINAL_APPROVED') => void;
  // Printable Official PV Modal
  showPvModal: boolean;
  onClosePvModal: () => void;
  // Supervisor Add/Edit Stage Modal
  stageModalMs: { milestone?: any } | null;
  stageError: string | null;
  stageTitle: string;
  stageDesc: string;
  stageDueDate: string;
  savingStage: boolean;
  onCloseStageModal: () => void;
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

export const WorkspaceModals: React.FC<WorkspaceModalsProps> = ({
  data,
  proj,
  editingMs,
  editingMsError,
  savingMs,
  onChangeEditingMs,
  onDismissEditingMsError,
  onSaveMilestone,
  revisionMs,
  revisionMsError,
  revisionProgress,
  revisionStatus,
  revisionText,
  savingRevisionMs,
  onCloseRevisionMs,
  onDismissRevisionMsError,
  onChangeRevisionProgress,
  onChangeRevisionStatus,
  onChangeRevisionText,
  onSaveRevisionMs,
  reviewDocTarget,
  reviewDocError,
  reviewDocFeedback,
  reviewingDoc,
  onCloseReviewDoc,
  onDismissReviewDocError,
  onChangeReviewDocFeedback,
  onReviewDoc,
  showPvModal,
  onClosePvModal,
  stageModalMs,
  stageError,
  stageTitle,
  stageDesc,
  stageDueDate,
  savingStage,
  onCloseStageModal,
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
    {/* Student Milestone Submission Modal (Progress % set only by Supervisor) */}
    <Modal
      open={Boolean(editingMs)}
      title={`Soumettre un livrable — ${editingMs?.milestone?.title || ''}`}
      onClose={() => {
        onChangeEditingMs(null);
        onDismissEditingMsError();
      }}
    >
      {editingMs && (
        <div className="space-y-4">
          {editingMsError && (
            <AlertBanner type="error" message={editingMsError} onDismiss={onDismissEditingMsError} />
          )}
          <div className="rounded border border-[#BFE4F7] bg-[#EBF6FC] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
            <strong>Avancement défini par l&apos;encadrant : {editingMs.progress}%</strong>
            <div className="mt-0.5 text-[11px] text-slate-600">
              Seul l&apos;encadrant peut modifier le pourcentage d&apos;avancement officiel du mémoire.
            </div>
          </div>
          <div>
            <label className="label-field">Statut</label>
            <select
              value={editingMs.status}
              onChange={(e) => onChangeEditingMs({ ...editingMs, status: e.target.value })}
              className="input-field"
            >
              <option value="IN_PROGRESS">En cours</option>
              <option value="SUBMITTED">Soumis pour validation encadrant</option>
            </select>
          </div>
          <div>
            <label className="label-field">Lien livrable</label>
            <input
              value={editingMs.link}
              onChange={(e) => onChangeEditingMs({ ...editingMs, link: e.target.value })}
              placeholder="https://..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Note</label>
            <textarea
              rows={2}
              value={editingMs.note}
              onChange={(e) => onChangeEditingMs({ ...editingMs, note: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={savingMs}
              onClick={() => {
                onChangeEditingMs(null);
                onDismissEditingMsError();
              }}
            >
              Annuler
            </Button>
            <Button disabled={savingMs} onClick={onSaveMilestone}>
              {savingMs ? 'Enregistrement...' : 'Enregistrer le livrable'}
            </Button>
          </div>
        </div>
      )}
    </Modal>

    {/* Supervisor Progress & Review Modal */}
    <Modal
      open={Boolean(revisionMs)}
      title={`Évaluer l'avancement — ${revisionMs?.title || ''}`}
      onClose={onCloseRevisionMs}
    >
      <div className="space-y-4">
        {revisionMsError && (
          <AlertBanner type="error" message={revisionMsError} onDismiss={onDismissRevisionMsError} />
        )}
        <div>
          <label className="label-field">
            Pourcentage d&apos;avancement du mémoire :{' '}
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
            className="w-full accent-[#3D4D6B]"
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
          <label className="label-field">Remarque de l&apos;encadrant</label>
          <textarea
            rows={3}
            value={revisionText}
            onChange={(e) => onChangeRevisionText(e.target.value)}
            placeholder="Observations, corrections demandées ou validation..."
            className="input-field"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={savingRevisionMs} onClick={onCloseRevisionMs}>
            Annuler
          </Button>
          <Button disabled={savingRevisionMs} onClick={onSaveRevisionMs}>
            {savingRevisionMs ? 'Enregistrement...' : "Enregistrer l'avancement"}
          </Button>
        </div>
      </div>
    </Modal>

    {/* Supervisor Document Review Modal */}
    <Modal
      open={Boolean(reviewDocTarget)}
      title={`Évaluer le livrable — ${reviewDocTarget?.title || ''} (v${reviewDocTarget?.version_number || ''})`}
      onClose={onCloseReviewDoc}
    >
      <div className="space-y-4">
        {reviewDocError && (
          <AlertBanner type="error" message={reviewDocError} onDismiss={onDismissReviewDocError} />
        )}
        <div>
          <label className="label-field">Remarque de l&apos;encadrant</label>
          <textarea
            rows={3}
            value={reviewDocFeedback}
            onChange={(e) => onChangeReviewDocFeedback(e.target.value)}
            placeholder="Observations sur le document, corrections demandées ou validation..."
            className="input-field"
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={reviewingDoc} onClick={() => onReviewDoc('REVISION_REQUESTED')}>
            {reviewingDoc ? 'Envoi...' : 'Demander révision'}
          </Button>
          <Button variant="secondary" disabled={reviewingDoc} onClick={() => onReviewDoc('APPROVED')}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Approuver
          </Button>
          <Button disabled={reviewingDoc} onClick={() => onReviewDoc('FINAL_APPROVED')}>
            <Award className="h-3.5 w-3.5" /> {reviewingDoc ? 'Envoi...' : 'Désigner Version Finale'}
          </Button>
        </div>
      </div>
    </Modal>

    {/* Printable Official Procès-Verbal (PV) Modal */}
    {showPvModal && data && (
      <div
        className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#1F2D40]/60 backdrop-blur-[1px] p-4 py-6 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClosePvModal();
        }}
      >
        <div className="print-pv-sheet w-full max-w-3xl rounded-[4px] border border-[#D8DEE6] bg-white p-8 shadow-2xl text-[#1E2D44]">
          <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
            <span className="text-xs font-bold uppercase text-[#3D4D6B]">
              Aperçu officiel — Procès-Verbal de Soutenance PFE
            </span>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Imprimer / Sauvegarder PDF
              </Button>
              <Button size="sm" variant="secondary" onClick={onClosePvModal}>
                Fermer
              </Button>
            </div>
          </div>

          <div className="border-b-2 border-[#3D4D6B] pb-4 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              République Algérienne Démocratique et Populaire · Ministère de l&apos;Enseignement Supérieur
            </div>
            <div className="mt-1 text-sm font-bold text-[#3D4D6B]">
              Faculté d&apos;Informatique et des Mathématiques — {t.departmentDefault}
            </div>
            <h2 className="mt-2 text-lg font-extrabold uppercase tracking-wide text-[#21385C]">
              PROCÈS-VERBAL DE SOUTENANCE DE FIN D&apos;ÉTUDES (PFE)
            </h2>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded border border-slate-300 p-3">
              <div className="font-bold uppercase text-[11px] text-[#3D4D6B]">Projet PFE</div>
              <div className="mt-1 font-bold text-sm text-[#21385C]">{proj.title}</div>
              <div className="mt-1 text-slate-600">
                Domaine : <strong>{proj.domain}</strong> · Statut :{' '}
                <strong>{t.projectStatus[proj.status] || proj.status}</strong>
              </div>
            </div>
            <div className="rounded border border-slate-300 p-3">
              <div className="font-bold uppercase text-[11px] text-[#3D4D6B]">
                Candidat(s) &amp; Encadrant
              </div>
              <div className="mt-1">
                <strong>Étudiant(s) :</strong>{' '}
                {data.team
                  ? data.team.members.map((m: any) => cleanDisplayName(m.full_name)).join(', ')
                  : cleanDisplayName(proj.student_name)}
              </div>
              <div className="mt-1">
                <strong>Encadrant :</strong> {cleanDisplayName(proj.supervisor_name) || '—'}
              </div>
              {data.defense_schedule && (
                <div className="mt-1">
                  <strong>Date &amp; Salle :</strong> {data.defense_schedule.date} (
                  {data.defense_schedule.start_time}–{data.defense_schedule.end_time}) ·{' '}
                  {data.defense_schedule.room_name}
                </div>
              )}
            </div>
          </div>

          {data.defense_schedule && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-bold uppercase text-[#3D4D6B]">
                Commission du Jury &amp; Émargement
              </div>
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-[#3B4C66] text-white">
                    <th className="border border-slate-400 p-2 text-left">Qualité</th>
                    <th className="border border-slate-400 p-2 text-left">Nom &amp; Prénom</th>
                    <th className="border border-slate-400 p-2 text-left">Grade</th>
                    <th className="border border-slate-400 p-2 text-center w-36">Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {data.defense_schedule.jury_members.map((jm: any) => (
                    <tr key={jm.professor_id}>
                      <td className="border border-slate-300 p-2 font-semibold">
                        {t.juryRole[jm.role] || jm.role}
                      </td>
                      <td className="border border-slate-300 p-2">
                        {cleanDisplayName(jm.professor_name)}
                      </td>
                      <td className="border border-slate-300 p-2">{jm.academic_grade}</td>
                      <td className="border border-slate-300 p-4" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-5 rounded border-2 border-[#3D4D6B] bg-[#F8FAFC] p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase text-[#3D4D6B]">
                Décision Officielle du Jury
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#21385C]">
                {data.evaluation_summary?.final_score !== null &&
                data.evaluation_summary?.final_score !== undefined
                  ? `${data.evaluation_summary.final_score.toFixed(2)} / 20`
                  : 'En cours de délibération'}
              </div>
            </div>
            <div className="text-right text-xs">
              <div className="font-bold text-sm text-[#21385C]">
                Mention : {data.evaluation_summary?.mention || '—'}
              </div>
              <div className="text-slate-500 mt-0.5">
                {data.evaluation_summary?.is_published ? 'Validé par le Département ✓' : 'Provisoire'}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-between text-[11px] text-slate-500 border-t border-slate-200 pt-3">
            <span>Généré localement par PFE CONNECT</span>
            <span>Visa du Chef de Département : ________________________</span>
          </div>
        </div>
      </div>
    )}

    {/* Supervisor Add / Edit Stage Modal */}
    <Modal
      open={Boolean(stageModalMs)}
      title={stageModalMs?.milestone ? "Modifier l'étape du projet" : 'Ajouter une étape au suivi'}
      onClose={onCloseStageModal}
    >
      <form onSubmit={onSaveStage} className="space-y-3.5">
        {stageError && <AlertBanner type="error" message={stageError} onDismiss={onDismissStageError} />}
        <p className="text-xs text-slate-500">
          Toute modification des étapes est enregistrée et visible par l&apos;administration.
        </p>
        <div>
          <label className="label-field">Titre de l&apos;étape <span className="text-red-600">*</span></label>
          <input
            required
            minLength={2}
            maxLength={160}
            value={stageTitle}
            onChange={(e) => onChangeStageTitle(e.target.value)}
            className="input-field text-xs"
          />
        </div>
        <div>
          <label className="label-field">Description</label>
          <textarea
            rows={2}
            maxLength={600}
            value={stageDesc}
            onChange={(e) => onChangeStageDesc(e.target.value)}
            className="input-field text-xs"
          />
        </div>
        <div>
          <label className="label-field">Échéance (optionnelle)</label>
          <input
            type="date"
            value={stageDueDate}
            onChange={(e) => onChangeStageDueDate(e.target.value)}
            className="input-field text-xs"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={savingStage} onClick={onCloseStageModal}>
            Annuler
          </Button>
          <Button type="submit" disabled={savingStage}>
            {savingStage ? 'Enregistrement...' : 'Enregistrer'}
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
