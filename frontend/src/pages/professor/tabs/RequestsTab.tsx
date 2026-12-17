import React from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ProfessorProfile, SupervisionRequestItem } from '../../../types';

interface ProfessorRequestsTabProps {
  profile: ProfessorProfile;
  requests: SupervisionRequestItem[];
  filteredRequests: SupervisionRequestItem[];
  reqStatusFilter: 'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED';
  onChangeFilter: (next: 'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED') => void;
  onOpenDecision: (req: SupervisionRequestItem, action: 'accept' | 'revise' | 'reject', defaultNote: string) => void;
}

export const ProfessorRequestsTab: React.FC<ProfessorRequestsTabProps> = ({
  profile,
  requests,
  filteredRequests,
  reqStatusFilter,
  onChangeFilter,
  onOpenDecision,
}) => (
  <Card
    title={`Gestion des demandes d'encadrement (${filteredRequests.length})`}
    subtitle={`Capacité actuelle : ${profile.current_supervision_count}/${profile.maximum_supervision_capacity} (${profile.remaining_capacity} disponible)`}
    actions={
      requests.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: `Toutes (${requests.length})` },
              {
                id: 'PENDING',
                label: `En attente (${requests.filter((r) => r.status === 'PENDING' || r.status === 'REVISION_REQUESTED').length})`,
              },
              { id: 'ACCEPTED', label: `Acceptées (${requests.filter((r) => r.status === 'ACCEPTED').length})` },
              { id: 'REJECTED', label: `Refusées (${requests.filter((r) => r.status === 'REJECTED').length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFilter(f.id)}
              className={`rounded-[5px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                reqStatusFilter === f.id
                  ? 'bg-[#2E8BC0] text-white'
                  : 'bg-[#F1F5F9] text-[#21385C] hover:bg-[#E2E8F0]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : undefined
    }
  >
    {profile.remaining_capacity <= 0 && (
      <div className="mb-4 flex items-center gap-2 rounded-[6px] border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          <strong>Capacité d&apos;encadrement complète ({profile.current_supervision_count}/{profile.maximum_supervision_capacity}) :</strong>{' '}
          vous ne pouvez plus accepter de nouvelles demandes tant qu&apos;une place n&apos;est pas libérée.
        </span>
      </div>
    )}
    {requests.length === 0 ? (
      <EmptyState
        title="Aucune demande reçue"
        description="Les demandes soumises par les étudiants apparaîtront ici avec leur score de compatibilité."
      />
    ) : filteredRequests.length === 0 ? (
      <EmptyState
        title="Aucune demande dans cette catégorie"
        description="Sélectionnez « Toutes » pour afficher l'historique complet des demandes."
      />
    ) : (
      <div className="space-y-4">
        {filteredRequests.map((r) => (
          <div key={r.id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-[#F8FAFC] p-4 hover:bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-[#21385C]">{r.project_title}</h4>
                  <Badge variant={statusBadgeVariant(r.status)}>
                    {t.requestStatus[r.status] || r.status}
                  </Badge>
                  {r.compatibility_score !== null && (
                    <Badge variant="teal">Score IA : {r.compatibility_score.toFixed(0)}%</Badge>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Étudiant : <strong>{r.student_name}</strong> ({r.student_number} · {r.student_email})
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Domaine : {r.project_domain} {r.project_subdomain ? `· ${r.project_subdomain}` : ''}
                </div>
              </div>

              {(r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={profile.remaining_capacity <= 0}
                    title={profile.remaining_capacity <= 0 ? "Capacité d'encadrement atteinte" : undefined}
                    onClick={() => onOpenDecision(r, 'accept', 'Projet pertinent, j’accepte l’encadrement.')}
                  >
                    <Check className="h-3.5 w-3.5" /> {profile.remaining_capacity <= 0 ? 'Capacité pleine' : 'Accepter'}
                  </Button>
                  {r.status === 'PENDING' && (
                    <Button size="sm" variant="secondary" onClick={() => onOpenDecision(r, 'revise', '')}>
                      Demander modification
                    </Button>
                  )}
                  <Button size="sm" variant="danger" onClick={() => onOpenDecision(r, 'reject', '')}>
                    <X className="h-3.5 w-3.5" /> Refuser
                  </Button>
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-700 leading-relaxed">{r.project_description}</p>

            <div className="mt-2.5 flex flex-wrap gap-1">
              {[...r.project_skills, ...r.project_technologies].map((sk) => (
                <Badge key={sk} variant="neutral">
                  {sk}
                </Badge>
              ))}
            </div>

            {r.message && (
              <div className="mt-3 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                <strong>Message de l&apos;étudiant :</strong> {r.message}
              </div>
            )}
          </div>
        ))}
      </div>
    )}
  </Card>
);
