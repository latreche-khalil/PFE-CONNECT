import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';

interface Props {
  auditLogs: any[];
  auditIntegrity: { is_valid: boolean; total_entries: number; verified_entries: number; message: string } | null;
  verifyingAudit: boolean;
  onVerifyAudit: () => void;
}

export const PermissionsTab: React.FC<Props> = ({
  auditLogs,
  auditIntegrity,
  verifyingAudit,
  onVerifyAudit,
}) => {
  return (
    <div className="space-y-5">
      {/* Permissions Matrix */}
      <Card title="Matrice des permissions">
        {/* Mobile Card View (< md) */}
        <div className="space-y-2.5 md:hidden">
          {[
            ['Proposer un projet / sujet', 'Oui (idée personnelle)', 'Oui (catalogue sujets)', 'Oui (import & validation)'],
            ['Choisir un groupe', 'Oui (création & invitation)', 'Non', 'Gestion & validation'],
            ['Choisir un encadrant', 'Demande', 'Accepter / Refuser', 'Validation & répartition'],
            ['Suivi du projet (7 étapes)', 'Son projet (livrables)', 'Ses projets (avancement %)', 'Tous les projets (lecture seule)'],
            ['Formation du jury', 'Non', 'Participation selon rôle', "Responsable de l'affectation"],
            ['Saisie des notes (/20)', 'Non', 'Selon son rôle dans le jury', 'Contrôle & validation'],
            ['Publication des résultats', 'Consultation après publication', 'Consultation selon rôle', 'Approbation & publication officielle'],
          ].map(([op, st, pr, ad]) => (
            <div
              key={op}
              className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2"
            >
              <div className="font-bold text-[#21385C] border-b border-slate-100 pb-1.5">{op}</div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Étudiant :</span>
                  <span className="text-right text-slate-700">{st}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Enseignant :</span>
                  <span className="text-right text-slate-700">{pr}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Responsable :</span>
                  <span className="text-right font-medium text-[#1E2D44]">{ad}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-3">Opération</th>
                <th className="p-3">Étudiant</th>
                <th className="p-3">Enseignant (Encadrant / Jury)</th>
                <th className="p-3">Responsable du département</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DEE6]">
              {[
                ['Proposer un projet / sujet', 'Oui (idée personnelle)', 'Oui (catalogue sujets)', 'Oui (import & validation)'],
                ['Choisir un groupe', 'Oui (création & invitation)', 'Non', 'Gestion & validation'],
                ['Choisir un encadrant', 'Demande', 'Accepter / Refuser', 'Validation & répartition'],
                ['Suivi du projet (7 étapes)', 'Son projet (livrables)', 'Ses projets (avancement %)', 'Tous les projets (lecture seule)'],
                ['Formation du jury', 'Non', 'Participation selon rôle', "Responsable de l'affectation"],
                ['Saisie des notes (/20)', 'Non', 'Selon son rôle dans le jury', 'Contrôle & validation'],
                ['Publication des résultats', 'Consultation après publication', 'Consultation selon rôle', 'Approbation & publication officielle'],
              ].map(([op, st, pr, ad], idx) => (
                <tr key={op} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/60' : 'bg-white'}>
                  <td className="p-3 font-bold text-[#21385C]">{op}</td>
                  <td className="p-3 text-slate-700">{st}</td>
                  <td className="p-3 text-slate-700">{pr}</td>
                  <td className="p-3 font-medium text-[#1E2D44]">{ad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Audit Log */}
      <Card
        title={`Journal d'audit — Append-Only (${auditLogs.length})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {auditIntegrity && (
              <Badge variant={auditIntegrity.is_valid ? 'green' : 'red'}>
                {auditIntegrity.is_valid
                  ? `Intègre (${auditIntegrity.verified_entries}/${auditIntegrity.total_entries})`
                  : 'Anomalie détectée'}
              </Badge>
            )}
            <Button size="sm" variant="secondary" disabled={verifyingAudit} onClick={onVerifyAudit}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {verifyingAudit ? 'Vérification...' : "Vérifier l'intégrité (SHA-256)"}
            </Button>
          </div>
        }
      >
        {auditLogs.length === 0 ? (
          <EmptyState
            title="Journal d'audit vide"
            description="Les événements système et administratifs apparaîtront ici automatiquement."
          />
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="space-y-2.5 md:hidden">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-[6px] border border-[#D8DEE6] bg-white p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="navy">{log.action}</Badge>
                    <span className="font-mono text-[10px] text-slate-500">
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#21385C]">{cleanDisplayName(log.user_name)}</span>
                    <span className="text-slate-500">
                      {log.entity_type}{log.entity_id ? ` #${log.entity_id}` : ''}
                    </span>
                  </div>
                  {log.entry_hash && (
                    <div className="font-mono text-[10px] text-emerald-700 truncate">
                      SHA-256 : {log.entry_hash}
                    </div>
                  )}
                  {log.details && (
                    <div className="rounded bg-slate-50 p-2 font-mono text-[10px] text-slate-600 break-all">
                      {JSON.stringify(log.details)}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="univ-table-head text-white">
                    <th className="p-2.5">Date &amp; Heure</th>
                    <th className="p-2.5">Utilisateur</th>
                    <th className="p-2.5">Action</th>
                    <th className="p-2.5">Entité</th>
                    <th className="p-2.5">SHA-256</th>
                    <th className="p-2.5">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8DEE6]">
                  {auditLogs.map((log, idx) => (
                    <tr key={log.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                      <td className="p-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {new Date(log.created_at).toLocaleString('fr-FR')}
                      </td>
                      <td className="p-2.5 font-semibold text-[#21385C]">
                        {cleanDisplayName(log.user_name)}
                      </td>
                      <td className="p-2.5">
                        <Badge variant="navy">{log.action}</Badge>
                      </td>
                      <td className="p-2.5 text-slate-600">
                        {log.entity_type}{log.entity_id ? ` #${log.entity_id}` : ''}
                      </td>
                      <td className="p-2.5 font-mono text-[10px] text-emerald-700 whitespace-nowrap">
                        {log.entry_hash || '—'}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-slate-500 max-w-md truncate">
                        {log.details ? JSON.stringify(log.details) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
