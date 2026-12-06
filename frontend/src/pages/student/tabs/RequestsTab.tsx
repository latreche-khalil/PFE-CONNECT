import React from 'react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { SupervisionRequestItem } from '../../../types';

interface Props {
  requests: SupervisionRequestItem[];
  onCancelRequest: (reqId: number) => void;
  onOpenResubmitModal: (r: SupervisionRequestItem) => void;
  onNavigate: (tab: string) => void;
}

export const RequestsTab: React.FC<Props> = ({
  requests, onCancelRequest, onOpenResubmitModal, onNavigate,
}) => {
  return (
    <div className="space-y-5">
      <Card title={`Mes demandes d'encadrement (${requests.length})`}>
        {requests.length === 0 ? (
          <EmptyState
            title="Aucune demande envoyée"
            description="Utilisez l'onglet « Matching IA » pour envoyer une demande à un enseignant compatible."
            action={<Button onClick={() => onNavigate('find-supervisor')}>Trouver un encadrant</Button>}
          />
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
                    {r.status === 'REVISION_REQUESTED' && (
                      <Button size="sm" onClick={() => onOpenResubmitModal(r)}>
                        Modifier l&apos;idée &amp; Resoumettre
                      </Button>
                    )}
                    {(r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                      <Button size="sm" variant="secondary" onClick={() => onCancelRequest(r.id)}>
                        Annuler la demande
                      </Button>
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
