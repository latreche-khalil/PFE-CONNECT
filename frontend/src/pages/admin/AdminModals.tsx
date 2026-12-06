import React from 'react';
import { Upload } from 'lucide-react';
import { AlertBanner, Button, ConfirmModal, Modal } from '../../components/ui';
import { ProjectItem, ProjectTopicItem } from '../../types';

export interface AdminModalsProps {
  // Shared lists
  freeStudents: any[];
  professors: any[];
  rooms: any[];
  slots: any[];
  studentSpecOptions: string[];
  // Create Admin Project Modal
  showAdminProjectModal: boolean;
  adminProjectModalError: string | null;
  adminProjStudent1: number;
  adminProjStudent2: number;
  adminProjTitle: string;
  adminProjDesc: string;
  adminProjDomain: string;
  adminProjSkills: string;
  adminProjSupervisorId: number;
  creatingAdminProject: boolean;
  onCloseAdminProjectModal: () => void;
  onDismissAdminProjectError: () => void;
  onOpenGroupsTopicsImportFromModal: () => void;
  onChangeAdminProjStudent1: (v: number) => void;
  onChangeAdminProjStudent2: (v: number) => void;
  onChangeAdminProjTitle: (v: string) => void;
  onChangeAdminProjDesc: (v: string) => void;
  onChangeAdminProjDomain: (v: string) => void;
  onChangeAdminProjSkills: (v: string) => void;
  onChangeAdminProjSupervisorId: (v: number) => void;
  onSubmitAdminProject: (e: React.FormEvent) => void;
  // PV Grade Modal
  pvGradeModalTarget: any | null;
  pvGradeModalError: string | null;
  pvScore: string;
  pvComments: string;
  pvReason: string;
  pvAutoApprove: boolean;
  savingPvGrade: boolean;
  onClosePvGradeModal: () => void;
  onDismissPvGradeError: () => void;
  onChangePvScore: (v: string) => void;
  onChangePvComments: (v: string) => void;
  onChangePvReason: (v: string) => void;
  onChangePvAutoApprove: (v: boolean) => void;
  onSubmitPvGrade: (e: React.FormEvent) => void;
  // Professor Capacity Modal
  capModalProf: any | null;
  capModalError: string | null;
  capMaxSup: number;
  capMaxJury: number;
  capAvail: boolean;
  capJuryElig: boolean;
  savingCap: boolean;
  onCloseCapModal: () => void;
  onDismissCapError: () => void;
  onChangeCapMaxSup: (v: number) => void;
  onChangeCapMaxJury: (v: number) => void;
  onChangeCapAvail: (v: boolean) => void;
  onChangeCapJuryElig: (v: boolean) => void;
  onSubmitProfCapacity: (e: React.FormEvent) => void;
  // Student Add / Edit Modal
  studentModalOpen: boolean;
  editingStudent: any | null;
  studentModalError: string | null;
  stuFullName: string;
  stuNumber: string;
  stuEmail: string;
  stuAcadYear: string;
  stuSpec: string;
  stuCustomSpec: string;
  stuSkills: string;
  stuPassword: string;
  stuActive: boolean;
  savingStudent: boolean;
  onCloseStudentModal: () => void;
  onDismissStudentError: () => void;
  onChangeStuFullName: (v: string) => void;
  onChangeStuNumber: (v: string) => void;
  onChangeStuEmail: (v: string) => void;
  onChangeStuAcadYear: (v: string) => void;
  onChangeStuSpec: (v: string) => void;
  onChangeStuCustomSpec: (v: string) => void;
  onChangeStuSkills: (v: string) => void;
  onChangeStuPassword: (v: string) => void;
  onChangeStuActive: (v: boolean) => void;
  onSubmitStudent: (e: React.FormEvent) => void;
  // Professor Add / Edit Modal
  profModalOpen: boolean;
  editingProf: any | null;
  profModalError: string | null;
  profFullName: string;
  profEmail: string;
  profGrade: string;
  profSpec: string;
  profDomains: string;
  profSkills: string;
  profMaxSup: number;
  profMaxJury: number;
  profPassword: string;
  profAvail: boolean;
  profJuryElig: boolean;
  profActive: boolean;
  savingProf: boolean;
  onCloseProfModal: () => void;
  onDismissProfError: () => void;
  onChangeProfFullName: (v: string) => void;
  onChangeProfEmail: (v: string) => void;
  onChangeProfGrade: (v: string) => void;
  onChangeProfSpec: (v: string) => void;
  onChangeProfDomains: (v: string) => void;
  onChangeProfSkills: (v: string) => void;
  onChangeProfMaxSup: (v: number) => void;
  onChangeProfMaxJury: (v: number) => void;
  onChangeProfPassword: (v: string) => void;
  onChangeProfAvail: (v: boolean) => void;
  onChangeProfJuryElig: (v: boolean) => void;
  onChangeProfActive: (v: boolean) => void;
  onSubmitProfessor: (e: React.FormEvent) => void;
  // Edit Project Modal
  editProjectTarget: ProjectItem | null;
  editProjError: string | null;
  editProjTitle: string;
  editProjDesc: string;
  editProjDomain: string;
  editProjSubdomain: string;
  editProjSkills: string;
  editProjTechs: string;
  editProjResearch: string;
  editProjVis: 'PUBLIC' | 'PRIVATE';
  savingEditProj: boolean;
  onCloseEditProject: () => void;
  onDismissEditProjError: () => void;
  onChangeEditProjTitle: (v: string) => void;
  onChangeEditProjDesc: (v: string) => void;
  onChangeEditProjDomain: (v: string) => void;
  onChangeEditProjSubdomain: (v: string) => void;
  onChangeEditProjSkills: (v: string) => void;
  onChangeEditProjTechs: (v: string) => void;
  onChangeEditProjResearch: (v: string) => void;
  onChangeEditProjVis: (v: 'PUBLIC' | 'PRIVATE') => void;
  onSubmitEditProject: (e: React.FormEvent) => void;
  // Edit Topic Modal
  editTopicTarget: ProjectTopicItem | null;
  editTopicError: string | null;
  editTopicTitle: string;
  editTopicDesc: string;
  editTopicDomain: string;
  editTopicStatus: 'OPEN' | 'FILLED' | 'CLOSED';
  editTopicCap: number;
  editTopicSkills: string;
  editTopicTechs: string;
  savingEditTopic: boolean;
  onCloseEditTopic: () => void;
  onDismissEditTopicError: () => void;
  onChangeEditTopicTitle: (v: string) => void;
  onChangeEditTopicDesc: (v: string) => void;
  onChangeEditTopicDomain: (v: string) => void;
  onChangeEditTopicStatus: (v: 'OPEN' | 'FILLED' | 'CLOSED') => void;
  onChangeEditTopicCap: (v: number) => void;
  onChangeEditTopicSkills: (v: string) => void;
  onChangeEditTopicTechs: (v: string) => void;
  onSubmitEditTopic: (e: React.FormEvent) => void;
  // Edit Defense Jury/Slot Modal
  editDefenseTarget: any | null;
  editDefError: string | null;
  editDefRoomId: number;
  editDefSlotId: number;
  editDefMembers: { professor_id: number; role: string }[];
  savingEditDef: boolean;
  onCloseEditDefense: () => void;
  onDismissEditDefError: () => void;
  onChangeEditDefRoomId: (v: number) => void;
  onChangeEditDefSlotId: (v: number) => void;
  onChangeEditDefMembers: React.Dispatch<React.SetStateAction<{ professor_id: number; role: string }[]>>;
  onSubmitEditDefense: (e: React.FormEvent) => void;
  // Confirm Modal
  confirmState: {
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'primary' | 'danger';
  } | null;
  confirmBusy: boolean;
  onConfirmAction: () => void;
  onCancelConfirm: () => void;
}

export const AdminModals: React.FC<AdminModalsProps> = ({
  freeStudents,
  professors,
  rooms,
  slots,
  studentSpecOptions,
  showAdminProjectModal,
  adminProjectModalError,
  adminProjStudent1,
  adminProjStudent2,
  adminProjTitle,
  adminProjDesc,
  adminProjDomain,
  adminProjSkills,
  adminProjSupervisorId,
  creatingAdminProject,
  onCloseAdminProjectModal,
  onDismissAdminProjectError,
  onOpenGroupsTopicsImportFromModal,
  onChangeAdminProjStudent1,
  onChangeAdminProjStudent2,
  onChangeAdminProjTitle,
  onChangeAdminProjDesc,
  onChangeAdminProjDomain,
  onChangeAdminProjSkills,
  onChangeAdminProjSupervisorId,
  onSubmitAdminProject,
  pvGradeModalTarget,
  pvGradeModalError,
  pvScore,
  pvComments,
  pvReason,
  pvAutoApprove,
  savingPvGrade,
  onClosePvGradeModal,
  onDismissPvGradeError,
  onChangePvScore,
  onChangePvComments,
  onChangePvReason,
  onChangePvAutoApprove,
  onSubmitPvGrade,
  capModalProf,
  capModalError,
  capMaxSup,
  capMaxJury,
  capAvail,
  capJuryElig,
  savingCap,
  onCloseCapModal,
  onDismissCapError,
  onChangeCapMaxSup,
  onChangeCapMaxJury,
  onChangeCapAvail,
  onChangeCapJuryElig,
  onSubmitProfCapacity,
  studentModalOpen,
  editingStudent,
  studentModalError,
  stuFullName,
  stuNumber,
  stuEmail,
  stuAcadYear,
  stuSpec,
  stuCustomSpec,
  stuSkills,
  stuPassword,
  stuActive,
  savingStudent,
  onCloseStudentModal,
  onDismissStudentError,
  onChangeStuFullName,
  onChangeStuNumber,
  onChangeStuEmail,
  onChangeStuAcadYear,
  onChangeStuSpec,
  onChangeStuCustomSpec,
  onChangeStuSkills,
  onChangeStuPassword,
  onChangeStuActive,
  onSubmitStudent,
  profModalOpen,
  editingProf,
  profModalError,
  profFullName,
  profEmail,
  profGrade,
  profSpec,
  profDomains,
  profSkills,
  profMaxSup,
  profMaxJury,
  profPassword,
  profAvail,
  profJuryElig,
  profActive,
  savingProf,
  onCloseProfModal,
  onDismissProfError,
  onChangeProfFullName,
  onChangeProfEmail,
  onChangeProfGrade,
  onChangeProfSpec,
  onChangeProfDomains,
  onChangeProfSkills,
  onChangeProfMaxSup,
  onChangeProfMaxJury,
  onChangeProfPassword,
  onChangeProfAvail,
  onChangeProfJuryElig,
  onChangeProfActive,
  onSubmitProfessor,
  editProjectTarget,
  editProjError,
  editProjTitle,
  editProjDesc,
  editProjDomain,
  editProjSubdomain,
  editProjSkills,
  editProjTechs,
  editProjResearch,
  editProjVis,
  savingEditProj,
  onCloseEditProject,
  onDismissEditProjError,
  onChangeEditProjTitle,
  onChangeEditProjDesc,
  onChangeEditProjDomain,
  onChangeEditProjSubdomain,
  onChangeEditProjSkills,
  onChangeEditProjTechs,
  onChangeEditProjResearch,
  onChangeEditProjVis,
  onSubmitEditProject,
  editTopicTarget,
  editTopicError,
  editTopicTitle,
  editTopicDesc,
  editTopicDomain,
  editTopicStatus,
  editTopicCap,
  editTopicSkills,
  editTopicTechs,
  savingEditTopic,
  onCloseEditTopic,
  onDismissEditTopicError,
  onChangeEditTopicTitle,
  onChangeEditTopicDesc,
  onChangeEditTopicDomain,
  onChangeEditTopicStatus,
  onChangeEditTopicCap,
  onChangeEditTopicSkills,
  onChangeEditTopicTechs,
  onSubmitEditTopic,
  editDefenseTarget,
  editDefError,
  editDefRoomId,
  editDefSlotId,
  editDefMembers,
  savingEditDef,
  onCloseEditDefense,
  onDismissEditDefError,
  onChangeEditDefRoomId,
  onChangeEditDefSlotId,
  onChangeEditDefMembers,
  onSubmitEditDefense,
  confirmState,
  confirmBusy,
  onConfirmAction,
  onCancelConfirm,
}) => (
  <>
    {/* Modal: Ajouter Projet & Groupe */}
    <Modal open={showAdminProjectModal} onClose={onCloseAdminProjectModal} title="Ajouter un Projet & Groupe validés">
      <form onSubmit={onSubmitAdminProject} className="space-y-3.5">
        {adminProjectModalError && (
          <AlertBanner type="error" message={adminProjectModalError} onDismiss={onDismissAdminProjectError} />
        )}
        {freeStudents.length === 0 ? (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
            <p>Aucun étudiant libre. Utilisez l&apos;import Excel/CSV <strong>Groupes &amp; Sujets</strong>.</p>
            <Button type="button" size="sm" onClick={onOpenGroupsTopicsImportFromModal}>
              <Upload className="h-3.5 w-3.5" /> Ouvrir l&apos;import Excel
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Étudiant 1 (Chef de groupe) <span className="text-red-600">*</span></label>
                <select required value={adminProjStudent1} onChange={(e) => onChangeAdminProjStudent1(Number(e.target.value))} className="input-field text-xs">
                  <option value={0}>-- Sélectionner --</option>
                  {freeStudents.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.student_number})</option>)}
                </select>
              </div>
              <div>
                <label className="label-field">Coéquipier (facultatif)</label>
                <select value={adminProjStudent2} onChange={(e) => onChangeAdminProjStudent2(Number(e.target.value))} className="input-field text-xs">
                  <option value={0}>Aucun (Monôme)</option>
                  {freeStudents.filter((s) => s.id !== adminProjStudent1).map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.student_number})</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label-field">Titre du sujet validé <span className="text-red-600">*</span></label>
              <input required minLength={5} value={adminProjTitle} onChange={(e) => onChangeAdminProjTitle(e.target.value)} placeholder="Ex. Diagnostic médical par Deep Learning explicable" className="input-field" />
            </div>
            <div>
              <label className="label-field">Description du projet <span className="text-red-600">*</span></label>
              <textarea required minLength={10} rows={3} value={adminProjDesc} onChange={(e) => onChangeAdminProjDesc(e.target.value)} placeholder="Contexte, objectifs et technologies..." className="input-field" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Domaine (optionnel)</label>
                <input value={adminProjDomain} onChange={(e) => onChangeAdminProjDomain(e.target.value)} placeholder="Ex. Intelligence Artificielle" className="input-field text-xs" />
              </div>
              <div>
                <label className="label-field">Compétences (séparées par virgules)</label>
                <input value={adminProjSkills} onChange={(e) => onChangeAdminProjSkills(e.target.value)} placeholder="Python, Deep Learning, FastAPI" className="input-field text-xs" />
              </div>
            </div>
            <div>
              <label className="label-field">Encadrant (laisser vide pour l&apos;allocation IA)</label>
              <select value={adminProjSupervisorId} onChange={(e) => onChangeAdminProjSupervisorId(Number(e.target.value))} className="input-field text-xs">
                <option value={0}>Non affecté (à répartir via IA / OR-Tools)</option>
                {professors.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.current_supervision_count}/{p.maximum_supervision_capacity})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={onCloseAdminProjectModal}>Annuler</Button>
              <Button type="submit" disabled={creatingAdminProject}>{creatingAdminProject ? 'Enregistrement...' : 'Créer le projet & groupe'}</Button>
            </div>
          </>
        )}
      </form>
    </Modal>

    {/* Modal: Saisie Note PV */}
    <Modal open={Boolean(pvGradeModalTarget)} onClose={onClosePvGradeModal} title={`Saisie / Correction Note PV — ${pvGradeModalTarget?.project_title || ''}`}>
      <form onSubmit={onSubmitPvGrade} className="space-y-4">
        {pvGradeModalError && (
          <AlertBanner type="error" message={pvGradeModalError} onDismiss={onDismissPvGradeError} />
        )}
        <div>
          <label className="label-field">Note finale de soutenance (/20) <span className="text-red-600">*</span></label>
          <input type="number" required min={0} max={20} step={0.25} value={pvScore} onChange={(e) => onChangePvScore(e.target.value)} className="input-field font-bold" />
        </div>
        <div>
          <label className="label-field">Observations du jury / PV</label>
          <textarea rows={2} value={pvComments} onChange={(e) => onChangePvComments(e.target.value)} placeholder="Appréciation générale..." className="input-field" />
        </div>
        <div>
          <label className="label-field">Motif d&apos;audit obligatoire <span className="text-red-600">*</span></label>
          <input required minLength={3} value={pvReason} onChange={(e) => onChangePvReason(e.target.value)} className="input-field" />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#1E2D44] cursor-pointer">
          <input type="checkbox" checked={pvAutoApprove} onChange={(e) => onChangePvAutoApprove(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
          Approuver et publier immédiatement aux étudiants
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClosePvGradeModal}>Annuler</Button>
          <Button type="submit" disabled={savingPvGrade}>{savingPvGrade ? 'Enregistrement...' : 'Enregistrer la note PV'}</Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Capacités & Éligibilité Enseignant */}
    <Modal open={Boolean(capModalProf)} onClose={onCloseCapModal} title={`Capacités — ${capModalProf?.full_name || ''}`} maxWidth="max-w-md">
      <form onSubmit={onSubmitProfCapacity} className="space-y-3.5">
        {capModalError && (
          <AlertBanner type="error" message={capModalError} onDismiss={onDismissCapError} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Capacité max encadrement <span className="text-red-600">*</span></label>
            <input
              type="number"
              required
              min={capModalProf?.current_supervision_count || 0}
              max={20}
              value={capMaxSup}
              onChange={(e) => onChangeCapMaxSup(Number(e.target.value))}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Capacité max jury <span className="text-red-600">*</span></label>
            <input
              type="number"
              required
              min={0}
              max={30}
              value={capMaxJury}
              onChange={(e) => onChangeCapMaxJury(Number(e.target.value))}
              className="input-field"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#1E2D44] cursor-pointer">
          <input type="checkbox" checked={capAvail} onChange={(e) => onChangeCapAvail(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
          Disponible pour de nouveaux encadrements
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-[#1E2D44] cursor-pointer">
          <input type="checkbox" checked={capJuryElig} onChange={(e) => onChangeCapJuryElig(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
          Éligible aux jurys de soutenance
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseCapModal}>Annuler</Button>
          <Button type="submit" disabled={savingCap}>{savingCap ? 'Enregistrement...' : 'Enregistrer'}</Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Ajouter / Modifier un Étudiant */}
    <Modal
      open={studentModalOpen}
      onClose={onCloseStudentModal}
      title={editingStudent ? `Modifier l'étudiant — ${editingStudent.full_name}` : 'Ajouter un étudiant'}
    >
      <form onSubmit={onSubmitStudent} className="space-y-3.5">
        {studentModalError && (
          <AlertBanner type="error" message={studentModalError} onDismiss={onDismissStudentError} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Nom complet <span className="text-red-600">*</span></label>
            <input required minLength={3} maxLength={160} value={stuFullName} onChange={(e) => onChangeStuFullName(e.target.value)} placeholder="Ex. BENALI Mohamed" className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Matricule <span className="text-red-600">*</span></label>
            <input required minLength={3} maxLength={40} value={stuNumber} onChange={(e) => onChangeStuNumber(e.target.value)} placeholder="Ex. 222231045612" className="input-field font-mono text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Adresse e-mail universitaire <span className="text-red-600">*</span></label>
            <input type="email" required value={stuEmail} onChange={(e) => onChangeStuEmail(e.target.value)} placeholder="nom.prenom@univ-skikda.dz" className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Année universitaire <span className="text-red-600">*</span></label>
            <input required minLength={2} maxLength={40} value={stuAcadYear} onChange={(e) => onChangeStuAcadYear(e.target.value)} placeholder="2026/2027" className="input-field text-xs" />
          </div>
        </div>
        <div>
          <label className="label-field">Parcours / Spécialité <span className="text-red-600">*</span></label>
          <select value={stuSpec} onChange={(e) => onChangeStuSpec(e.target.value)} className="input-field text-xs">
            {studentSpecOptions.map((sp) => (
              <option key={sp} value={sp}>{sp}</option>
            ))}
            <option value="__CUSTOM__">Autre parcours (saisie libre)...</option>
          </select>
          {stuSpec === '__CUSTOM__' && (
            <input required minLength={2} maxLength={120} value={stuCustomSpec} onChange={(e) => onChangeStuCustomSpec(e.target.value)} placeholder="Ex. Master 2 — Intelligence Artificielle" className="input-field mt-2 text-xs" />
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Compétences techniques (virgules)</label>
            <input value={stuSkills} onChange={(e) => onChangeStuSkills(e.target.value)} placeholder="Python, React, SQL..." className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">
              {editingStudent ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe initial (optionnel)'}
            </label>
            <input
              type="password"
              minLength={6}
              maxLength={128}
              value={stuPassword}
              onChange={(e) => onChangeStuPassword(e.target.value)}
              placeholder={editingStudent ? 'Laisser vide pour conserver' : 'Par défaut : Student123!'}
              className="input-field text-xs"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#1E2D44] cursor-pointer">
          <input type="checkbox" checked={stuActive} onChange={(e) => onChangeStuActive(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
          Compte étudiant actif (autorisé à se connecter)
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseStudentModal}>Annuler</Button>
          <Button type="submit" disabled={savingStudent}>
            {savingStudent ? 'Enregistrement...' : editingStudent ? 'Enregistrer les modifications' : "Créer l'étudiant"}
          </Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Ajouter / Modifier un Enseignant */}
    <Modal
      open={profModalOpen}
      onClose={onCloseProfModal}
      title={editingProf ? `Modifier l'enseignant — ${editingProf.full_name}` : 'Ajouter un enseignant'}
    >
      <form onSubmit={onSubmitProfessor} className="space-y-3.5">
        {profModalError && (
          <AlertBanner type="error" message={profModalError} onDismiss={onDismissProfError} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Nom complet <span className="text-red-600">*</span></label>
            <input required minLength={3} maxLength={160} value={profFullName} onChange={(e) => onChangeProfFullName(e.target.value)} placeholder="Ex. Dr. BENSALEM Karim" className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Adresse e-mail universitaire <span className="text-red-600">*</span></label>
            <input type="email" required value={profEmail} onChange={(e) => onChangeProfEmail(e.target.value)} placeholder="k.bensalem@univ-skikda.dz" className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Grade académique</label>
            <select value={profGrade} onChange={(e) => onChangeProfGrade(e.target.value)} className="input-field text-xs">
              <option value="Professeur">Professeur</option>
              <option value="MCA">MCA (Maître de Conférences A)</option>
              <option value="MCB">MCB (Maître de Conférences B)</option>
              <option value="MAA">MAA (Maître Assistant A)</option>
              <option value="MAB">MAB (Maître Assistant B)</option>
            </select>
          </div>
          <div>
            <label className="label-field">Spécialisation <span className="text-red-600">*</span></label>
            <input required minLength={2} maxLength={160} value={profSpec} onChange={(e) => onChangeProfSpec(e.target.value)} placeholder="Ex. Intelligence Artificielle & Web" className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Domaines (virgules)</label>
            <input value={profDomains} onChange={(e) => onChangeProfDomains(e.target.value)} placeholder="IA, Génie Logiciel, Sécurité" className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Compétences techniques (virgules)</label>
            <input value={profSkills} onChange={(e) => onChangeProfSkills(e.target.value)} placeholder="Python, Machine Learning, React" className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label-field">Cap. max encadrement</label>
            <input type="number" min={editingProf?.current_supervision_count || 0} max={20} value={profMaxSup} onChange={(e) => onChangeProfMaxSup(Number(e.target.value))} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Cap. max jury</label>
            <input type="number" min={0} max={30} value={profMaxJury} onChange={(e) => onChangeProfMaxJury(Number(e.target.value))} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">{editingProf ? 'Nouveau MDP (opt.)' : 'MDP initial (opt.)'}</label>
            <input type="password" minLength={6} maxLength={128} value={profPassword} onChange={(e) => onChangeProfPassword(e.target.value)} placeholder={editingProf ? 'Inchangé si vide' : 'Défaut : Prof123!'} className="input-field text-xs" />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-medium text-[#1E2D44]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={profAvail} onChange={(e) => onChangeProfAvail(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
            Disponible pour encadrer
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={profJuryElig} onChange={(e) => onChangeProfJuryElig(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
            Éligible aux jurys
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={profActive} onChange={(e) => onChangeProfActive(e.target.checked)} className="h-4 w-4 accent-[#3D4D6B]" />
            Compte actif
          </label>
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseProfModal}>Annuler</Button>
          <Button type="submit" disabled={savingProf}>
            {savingProf ? 'Enregistrement...' : editingProf ? 'Enregistrer les modifications' : "Créer l'enseignant"}
          </Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Modifier Projet PFE */}
    <Modal open={Boolean(editProjectTarget)} onClose={onCloseEditProject} title={`Modifier le projet — ${editProjectTarget?.title || ''}`}>
      <form onSubmit={onSubmitEditProject} className="space-y-3.5">
        {editProjError && (
          <AlertBanner type="error" message={editProjError} onDismiss={onDismissEditProjError} />
        )}
        <div>
          <label className="label-field">Titre <span className="text-red-600">*</span></label>
          <input required minLength={5} maxLength={220} value={editProjTitle} onChange={(e) => onChangeEditProjTitle(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-field">Description <span className="text-red-600">*</span></label>
          <textarea required minLength={15} rows={3} value={editProjDesc} onChange={(e) => onChangeEditProjDesc(e.target.value)} className="input-field" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Domaine</label>
            <input value={editProjDomain} onChange={(e) => onChangeEditProjDomain(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Sous-domaine</label>
            <input value={editProjSubdomain} onChange={(e) => onChangeEditProjSubdomain(e.target.value)} className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Compétences (virgules)</label>
            <input value={editProjSkills} onChange={(e) => onChangeEditProjSkills(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Technologies (virgules)</label>
            <input value={editProjTechs} onChange={(e) => onChangeEditProjTechs(e.target.value)} className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Axes de recherche (virgules)</label>
            <input value={editProjResearch} onChange={(e) => onChangeEditProjResearch(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Visibilité</label>
            <select value={editProjVis} onChange={(e) => onChangeEditProjVis(e.target.value as 'PUBLIC' | 'PRIVATE')} className="input-field text-xs">
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Privé</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseEditProject}>Annuler</Button>
          <Button type="submit" disabled={savingEditProj}>{savingEditProj ? 'Enregistrement...' : 'Enregistrer'}</Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Modifier Sujet du Catalogue */}
    <Modal open={Boolean(editTopicTarget)} onClose={onCloseEditTopic} title={`Modifier le sujet — ${editTopicTarget?.title || ''}`}>
      <form onSubmit={onSubmitEditTopic} className="space-y-3.5">
        {editTopicError && (
          <AlertBanner type="error" message={editTopicError} onDismiss={onDismissEditTopicError} />
        )}
        <div>
          <label className="label-field">Titre du sujet <span className="text-red-600">*</span></label>
          <input required minLength={5} maxLength={220} value={editTopicTitle} onChange={(e) => onChangeEditTopicTitle(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-field">Description <span className="text-red-600">*</span></label>
          <textarea required minLength={15} rows={3} value={editTopicDesc} onChange={(e) => onChangeEditTopicDesc(e.target.value)} className="input-field" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label-field">Domaine <span className="text-red-600">*</span></label>
            <input required value={editTopicDomain} onChange={(e) => onChangeEditTopicDomain(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Statut</label>
            <select value={editTopicStatus} onChange={(e) => onChangeEditTopicStatus(e.target.value as 'OPEN' | 'FILLED' | 'CLOSED')} className="input-field text-xs">
              <option value="OPEN">Ouvert</option>
              <option value="FILLED">Pourvu</option>
              <option value="CLOSED">Clôturé</option>
            </select>
          </div>
          <div>
            <label className="label-field">Capacité disponible</label>
            <input type="number" min={0} max={6} value={editTopicCap} onChange={(e) => onChangeEditTopicCap(Number(e.target.value))} className="input-field text-xs" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Compétences requises (virgules)</label>
            <input value={editTopicSkills} onChange={(e) => onChangeEditTopicSkills(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label-field">Technologies (virgules)</label>
            <input value={editTopicTechs} onChange={(e) => onChangeEditTopicTechs(e.target.value)} className="input-field text-xs" />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseEditTopic}>Annuler</Button>
          <Button type="submit" disabled={savingEditTopic}>{savingEditTopic ? 'Enregistrement...' : 'Enregistrer'}</Button>
        </div>
      </form>
    </Modal>

    {/* Modal: Ajustement Manuel Jury & Créneau */}
    <Modal open={Boolean(editDefenseTarget)} onClose={onCloseEditDefense} title={`Modifier jury / créneau — ${editDefenseTarget?.project_title || ''}`}>
      <form onSubmit={onSubmitEditDefense} className="space-y-3.5">
        {editDefError && (
          <AlertBanner type="error" message={editDefError} onDismiss={onDismissEditDefError} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-field">Salle <span className="text-red-600">*</span></label>
            <select value={editDefRoomId} onChange={(e) => onChangeEditDefRoomId(Number(e.target.value))} className="input-field text-xs">
              {rooms.filter((r) => r.is_active).map((r) => (
                <option key={r.id} value={r.id}>{r.name} ({r.capacity} pl.)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Créneau horaire <span className="text-red-600">*</span></label>
            <select value={editDefSlotId} onChange={(e) => onChangeEditDefSlotId(Number(e.target.value))} className="input-field text-xs">
              {slots.map((sl) => (
                <option key={sl.id} value={sl.id}>{sl.date} · {sl.start_time}–{sl.end_time} ({sl.label})</option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="label-field mb-0">Membres du jury <span className="text-red-600">*</span></label>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onChangeEditDefMembers((prev) => [...prev, { professor_id: professors[0]?.id || 0, role: 'EXAMINER' }])}
            >
              + Membre
            </Button>
          </div>
          {editDefMembers.map((m, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded border border-slate-200 bg-slate-50/70 p-2 sm:border-0 sm:bg-transparent sm:p-0">
              <select
                value={m.role}
                onChange={(e) => onChangeEditDefMembers((prev) => prev.map((it, i) => (i === idx ? { ...it, role: e.target.value } : it)))}
                className="input-field sm:col-span-4 text-xs"
              >
                <option value="PRESIDENT">Président</option>
                <option value="EXAMINER">Examinateur</option>
                <option value="RAPPORTEUR">Rapporteur</option>
              </select>
              <select
                value={m.professor_id}
                onChange={(e) => onChangeEditDefMembers((prev) => prev.map((it, i) => (i === idx ? { ...it, professor_id: Number(e.target.value) } : it)))}
                className="input-field sm:col-span-6 text-xs"
              >
                {professors.filter((p) => p.is_jury_eligible).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.current_jury_count}/{p.maximum_jury_capacity})
                  </option>
                ))}
              </select>
              <div className="sm:col-span-2 text-right">
                {editDefMembers.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => onChangeEditDefMembers((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Retirer
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCloseEditDefense}>Annuler</Button>
          <Button type="submit" disabled={savingEditDef}>{savingEditDef ? 'Validation...' : 'Enregistrer le jury'}</Button>
        </div>
      </form>
    </Modal>

    <ConfirmModal
      open={Boolean(confirmState)}
      title={confirmState?.title || ''}
      message={confirmState?.message || ''}
      confirmLabel={confirmState?.confirmLabel}
      variant={confirmState?.variant}
      loading={confirmBusy}
      onConfirm={onConfirmAction}
      onCancel={onCancelConfirm}
    />
  </>
);
