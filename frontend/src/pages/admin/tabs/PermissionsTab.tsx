import React, { useState } from 'react';
import { History, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';

interface Props {
  auditLogs: any[];
  auditIntegrity: { is_valid: boolean; total_entries: number; verified_entries: number; message: string } | null;
  verifyingAudit: boolean;
  onVerifyAudit: () => void;
}

const PERMISSION_ROWS: [string, string, string, string][] = [
  ['Proposer un projet / sujet', 'Oui (idée personnelle)', 'Oui (catalogue sujets)', 'Oui (import & validation)'],
  ['Choisir un groupe', 'Oui (création & invitation)', 'Non', 'Gestion & validation'],
  ['Choisir un encadrant', 'Demande', 'Accepter / Refuser', 'Validation & répartition'],
  ['Suivi du projet (7 étapes)', 'Son projet (livrables)', 'Ses projets (avancement %)', 'Tous les projets (lecture seule)'],
  ['Formation du jury', 'Non', 'Participation selon rôle', "Responsable de l'affectation"],
  ['Saisie des notes (/20)', 'Non', 'Selon son rôle dans le jury', 'Contrôle & validation'],
  ['Publication des résultats', 'Consultation après publication', 'Consultation selon rôle', 'Approbation & publication officielle'],
];

export const PermissionsTab: React.FC<Props> = ({
  auditLogs,
  auditIntegrity,
  verifyingAudit,
  onVerifyAudit,
}) => {
  const [activeSection, setActiveSection] = useState<'audit' | 'matrix'>('audit');

  return (
    <div className="space-y-4">
      {/* Unified Top Sub-Tabs Switcher */}
      <div className="flex flex-col gap-2 rounded-[6px] border border-[#CFD9E6] bg-white p-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="admin-subtabs" role="tablist" aria-label="Sections règles et audit">
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'audit'}
            onClick={() => setActiveSection('audit')}
            className={`admin-subtab-btn ${
              activeSection === 'audit'
                ? 'bg-[#3D4D6B] text-white shadow-sm'
                : 'bg-[#F1F5F9] text-[#3D4D6B] hover:bg-[#E2E8F0]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <History className="h-4 w-4 shrink-0" />
              <span>Journal d&apos;audit (SHA-256)</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeSection === 'audit' ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
              }`}
            >
              {auditLogs.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'matrix'}
            onClick={() => setActiveSection('matrix')}
            className={`admin-subtab-btn ${
              activeSection === 'matrix'
                ? 'bg-[#3D4D6B] text-white shadow-sm'
                : 'bg-[#F1F5F9] text-[#3D4D6B] hover:bg-[#E2E8F0]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Matrice des permissions</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeSection === 'matrix' ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
              }`}
            >
              {PERMISSION_ROWS.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 sm:border-0 sm:pt-0">
          {auditIntegrity && (
            <Badge variant={auditIntegrity.is_valid ? 'green' : 'red'}>
              {auditIntegrity.is_valid
                ? `Intègre (${auditIntegrity.verified_entries}/${auditIntegrity.total_entries})`
                : 'Anomalie détectée'}
            </Badge>
          )}
          <Button size="sm" variant="secondary" disabled={verifyingAudit} onClick={onVerifyAudit}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {verifyingAudit ? 'Vérification...' : "Vérifier l'intégrité"}
          </Button>
        </div>
      </div>

      {/* Sub-tab 1: Append-Only Audit Log */}
      {activeSection === 'audit' && (
        <Card title={`Journal d'audit — Append-Only (${auditLogs.length})`}>
          {auditLogs.length === 0 ? (
            <EmptyState
              title="Journal d'audit vide"
              description="Les événements système et administratifs apparaîtront ici automatiquement."
            />
          ) : (
            <>
              <div className="space-y-2.5 md:hidden">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3 text-xs space-y-1.5"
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
      )}

      {/* Sub-tab 2: Permissions Matrix */}
      {activeSection === 'matrix' && (
        <Card title="Matrice des permissions">
          <div className="space-y-2.5 md:hidden">
            {PERMISSION_ROWS.map(([op, st, pr, ad]) => (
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
                {PERMISSION_ROWS.map(([op, st, pr, ad], idx) => (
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
      )}
    </div>
  );
};
