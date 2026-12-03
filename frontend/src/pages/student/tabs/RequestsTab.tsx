import React from 'react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { SupervisionRequestItem } from '../../../types';

interface Props {
  requests: SupervisionRequestItem[];
  profInterests: any[];
  onCancelRequest: (reqId: number) => void;
  onOpenResubmitModal: (r: SupervisionRequestItem) => void;
  onRespondInterest: (interestId: number, decision: 'ACCEPTED' | 'DECLINED') => void;
  onNavigate: (tab: string) => void;
}

export const RequestsTab: React.FC<Props> = ({
  requests, profInterests, onCancelRequest, onOpenResubmitModal, onRespondInterest, onNavigate,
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
              <div key={r.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#2C4B7C]">{r.professor_name}</h4>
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
                  <p className="mt-1.5 rounded bg-white p-2 text-xs text-[#2C4B7C] border border-slate-200">
                    <strong>Réponse enseignant :</strong> {r.professor_response_note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {profInterests.length > 0 && (
        <Card
          title="Enseignants intéressés par vos projets publics"
          subtitle="Découverte bidirectionnelle : vous restez libre d'accepter ou de décliner."
        >
          <div className="space-y-3">
            {profInterests.map((pi) => (
              <div key={pi.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#2C4B7C]">{pi.professor_name}</div>
                    <div className="text-xs text-slate-500">
                      {pi.professor_specialization} · Projet : {pi.project_title}
                    </div>
                  </div>
                  <Badge variant={statusBadgeVariant(pi.status)}>{pi.status}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-700">{pi.message}</p>
                {pi.status === 'PENDING' && (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" onClick={() => onRespondInterest(pi.id, 'ACCEPTED')}>
                      Accepter le contact
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => onRespondInterest(pi.id, 'DECLINED')}>
                      Décliner
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
