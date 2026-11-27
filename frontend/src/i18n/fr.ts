/**
 * French localization dictionary (architecture ready for 'ar' and 'en' additions).
 */
export const fr = {
  appName: 'PFE CONNECT',
  appSubtitle: "Plateforme Universitaire de Gestion des Projets de Fin d'Études",
  departmentDefault: "Département d'Informatique",
  roles: {
    STUDENT: 'Étudiant',
    PROFESSOR: 'Enseignant',
    ADMIN: 'Administrateur',
  } as Record<string, string>,
  projectStatus: {
    DRAFT: 'Brouillon',
    SUBMITTED: 'Soumis',
    SUPERVISED: 'Encadré',
    IN_PROGRESS: 'En cours',
    READY_FOR_DEFENSE: 'Prêt soutenance',
    SCHEDULED: 'Soutenance planifiée',
    DEFENDED: 'Soutenu',
    ARCHIVED: 'Archivé',
  } as Record<string, string>,
  requestStatus: {
    PENDING: 'En attente',
    REVISION_REQUESTED: 'Modification demandée',
    ACCEPTED: 'Acceptée',
    REJECTED: 'Refusée',
    CANCELLED: 'Annulée',
  } as Record<string, string>,
  juryRole: {
    PRESIDENT: 'Président du Jury',
    EXAMINER: 'Examinateur',
    RAPPORTEUR: 'Rapporteur',
    SUPERVISOR: 'Encadrant',
  } as Record<string, string>,
  milestoneStatus: {
    NOT_STARTED: 'Non commencé',
    IN_PROGRESS: 'En cours',
    SUBMITTED: 'Soumis',
    APPROVED: 'Validé',
    FINAL_APPROVED: 'Version Finale Validée',
    REVISION_REQUESTED: 'Révision demandée',
  } as Record<string, string>,
};

export type LocaleKey = 'fr';
export const t = fr;
