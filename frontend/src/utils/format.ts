/**
 * UI display helpers for PFE CONNECT.
 * Keeps database pseudonym markers out of visual tables/cards while preserving clean academic presentation.
 */
export function cleanDisplayName(name: string | null | undefined): string {
  if (!name) return '';
  return name.replace(/\s*\[Fictif\]/gi, '').trim();
}

const AUDIT_KEY_LABELS: Record<string, string> = {
  project_id: 'Projet',
  old_score: 'Ancienne note',
  new_score: 'Nouvelle note',
  final_score: 'Note finale',
  mention: 'Mention',
  reason: 'Motif',
  auto_approve: 'Publication auto',
  approved_count: 'Validés',
  scheduled_count: 'Planifiées',
  deleted_assignments: 'Supprimées',
  reverted_projects: 'Réinitialisés',
  level: 'Niveau',
  projects_count: 'Projets',
  professors_count: 'Enseignants',
  solver_status: 'Statut',
  execution_time_seconds: 'Durée (s)',
  room_id: 'Salle',
  defense_slot_id: 'Créneau',
  note: 'Remarque',
};

export function formatAuditDetails(details: unknown): string {
  if (!details) return '—';
  if (typeof details === 'string') return details;
  if (typeof details !== 'object' || Array.isArray(details)) return String(details);
  const parts: string[] = [];
  for (const [key, val] of Object.entries(details as Record<string, unknown>)) {
    if (val === null || val === undefined || val === '') continue;
    const label = AUDIT_KEY_LABELS[key] || key.replace(/_/g, ' ');
    if (typeof val === 'boolean') {
      parts.push(`${label} : ${val ? 'Oui' : 'Non'}`);
    } else if (Array.isArray(val)) {
      parts.push(`${label} : ${val.length}`);
    } else if (typeof val === 'object') {
      continue;
    } else {
      parts.push(`${label} : ${val}`);
    }
    if (parts.length >= 4) break;
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}
