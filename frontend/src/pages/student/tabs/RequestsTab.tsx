import React from 'react';
import { Lock, UserCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ProjectItem, SupervisionRequestItem } from '../../../types';

interface Props {
  requests: SupervisionRequestItem[];
  supervisedProject: ProjectItem | null;
  onCancelRequest: (reqId: number) => void;
  onOpenResubmitModal: (r: SupervisionRequestItem) => void;
  onNavigate: (tab: string) => void;
}

export const RequestsTab: React.FC<Props> = ({
  requests, supervisedProject, onCancelRequest, onOpenResubmitModal, onNavigate,
}) => {
  return (
    <div className="space-y-5">
      {supervisedProject && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Encadrement déjà attribué :</strong> votre projet <strong>« {supervisedProject.title} »</strong> est encadré par{' '}
              <strong>{supervisedProject.supervisor_name}</strong>. Vous ne pouvez plus envoyer ni modifier de demandes d&apos;encadrement.
            </span>
          </div>
          <Button size="sm" onClick={() => onNavigate('supervisor')}>
            Mon suivi &amp; soutenance
          </Button>
        </div>
      )}

      <Card title={`Mes demandes d'encadrement (${requests.length})`}>
        {requests.length === 0 ? (
          supervisedProject ? (
            <EmptyState
              title="Aucune nouvelle demande nécessaire"
              description={`Votre projet « ${supervisedProject.title} » dispose déjà d'un encadrant assigné (${supervisedProject.supervisor_name}).`}
              action={<Button onClick={() => onNavigate('supervisor')}>Accéder à mon suivi PFE</Button>}
            />
          ) : (
            <EmptyState
              title="Aucune demande envoyée"
              description="Utilisez l'onglet « Matching IA » pour envoyer une demande à un enseignant compatible."
              action={<Button onClick={() => onNavigate('find-supervisor')}>Trouver un encadrant</Button>}
            />
          )
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div key={r.id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-[#F8FAFC] p-4 hover:bg-white">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#21385C]">{r.professor_name}</h4>
                      <Badge variant={statusBadgeVariant(r.status)}>
                        {t.requestStatus[r.status] || r.status}
                      </Badge>
                      {r.compatibility_score !== null && (
                        <Badge variant="teal">Compatibilité {r.compatibility_score.toFixed(0)}%</Badge>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Projet : <strong>{r.project_title}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!supervisedProject && r.status === 'REVISION_REQUESTED' && (
                      <Button size="sm" onClick={() => onOpenResubmitModal(r)}>
                        Modifier l&apos;idée &amp; Resoumettre
                      </Button>
                    )}
                    {!supervisedProject && (r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                      <Button size="sm" variant="secondary" onClick={() => onCancelRequest(r.id)}>
                        Annuler la demande
                      </Button>
                    )}
                    {supervisedProject && (r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Lock className="h-3 w-3" /> Clôturée (déjà encadré)
                      </span>
                    )}
                  </div>
                </div>
                {r.message && (
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Votre message :</strong> {r.message}
                  </p>
                )}
                {r.professor_response_note && (
                  <p className="mt-1.5 rounded bg-white p-2 text-xs text-[#21385C] border border-slate-200">
                    <strong>Réponse enseignant :</strong> {r.professor_response_note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
