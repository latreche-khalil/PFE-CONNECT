import React from 'react';
import { Calendar, ExternalLink } from 'lucide-react';
import { Button, Card, EmptyState } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';
import { t } from '../../../i18n/fr';

interface ProfessorJuriesTabProps {
  juryAssignments: any[];
  availabilitySlots: any[];
  verifyingProjId: number | null;
  onOpenProfileAvailability: () => void;
  onOpenWorkspace: (projectId: number) => void;
  onRequestPresidentVerify: (ja: any) => void;
  onOpenEvaluationModal: (ja: any) => void;
}

export const ProfessorJuriesTab: React.FC<ProfessorJuriesTabProps> = ({
  juryAssignments,
  availabilitySlots,
  verifyingProjId,
  onOpenProfileAvailability,
  onOpenWorkspace,
  onRequestPresidentVerify,
  onOpenEvaluationModal,
}) => (
  <Card
    title={`Mes jurys & soutenances (${juryAssignments.length})`}
    actions={
      <Button size="sm" variant="secondary" onClick={onOpenProfileAvailability}>
        <Calendar className="h-3.5 w-3.5" /> Mes disponibilités (
        {availabilitySlots.filter((s) => s.is_available).length}/{availabilitySlots.length})
      </Button>
    }
  >
    {juryAssignments.length === 0 ? (
      <EmptyState
        title="Aucune soutenance affectée"
        description="Vos soutenances (Président / Examinateur) apparaîtront ici dès publication du planning."
      />
    ) : (
      <>
        {/* Mobile Card View (< md) */}
        <div className="space-y-2.5 md:hidden">
          {juryAssignments.map((ja) => (
            <div
              key={ja.assignment_id}
              className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <span className="font-bold text-[#1E2D44]">{ja.date}</span>
                  <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                    {ja.start_time}–{ja.end_time}
                  </span>
                </div>
                <span className="font-semibold text-[#21385C]">{ja.room_name}</span>
              </div>

              <div>
                <div className="font-semibold text-[#1E2D44] leading-snug">{ja.project_title}</div>
                <div className="mt-1 text-[11px] text-slate-600">
                  Étudiant : <strong>{cleanDisplayName(ja.student_name)}</strong> · Encadrant : {cleanDisplayName(ja.supervisor_name)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Rôle : <strong className="text-[#21385C]">{t.juryRole[ja.jury_role] || ja.jury_role}</strong>
                  {ja.academic_level ? ` · ${ja.academic_level}` : ''}
                </div>
              </div>

              <div className="flex items-center justify-between rounded bg-[#F8FAFC] border border-slate-200/80 px-3 py-2">
                <span className="text-[11px] text-slate-500">Ma note</span>
                {ja.my_evaluation ? (
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-[#1E75AD]">
                      {ja.my_evaluation.weighted_score.toFixed(2)} / 20
                    </span>
                    {ja.defense_result && (
                      <div className="text-[10px] text-slate-500">
                        Moy. {ja.defense_result.final_score.toFixed(2)} (
                        {ja.defense_result.status === 'APPROVED'
                          ? 'Publié'
                          : ja.defense_result.status === 'PRESIDENT_VERIFIED'
                          ? 'Vérifié Président'
                          : 'Brouillon'}
                        )
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-700">Non évalué</span>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-1.5 pt-0.5">
                <Button size="sm" variant="secondary" onClick={() => onOpenWorkspace(ja.project_id)}>
                  <ExternalLink className="h-3.5 w-3.5" /> Dossier
                </Button>
                {ja.jury_role === 'PRESIDENT' && ja.defense_result?.status === 'DRAFT' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={verifyingProjId === ja.project_id}
                    onClick={() => onRequestPresidentVerify(ja)}
                  >
                    {verifyingProjId === ja.project_id ? '...' : 'Valider délibération'}
                  </Button>
                )}
                <Button size="sm" onClick={() => onOpenEvaluationModal(ja)}>
                  {ja.my_evaluation ? 'Modifier ma note' : 'Évaluer'}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-3">Date &amp; Salle</th>
                <th className="p-3">Projet &amp; Étudiant</th>
                <th className="p-3">Mon Rôle Jury</th>
                <th className="p-3">Ma Note (/20)</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DEE6]">
              {juryAssignments.map((ja, idx) => (
                <tr
                  key={ja.assignment_id}
                  className={idx % 2 === 0 ? 'bg-white hover:bg-[#F8FAFC]' : 'bg-[#F8FAFC]/60 hover:bg-[#F1F5F9]/70'}
                >
                  <td className="p-3 whitespace-nowrap">
                    <div className="font-bold text-[#1E2D44]">{ja.date}</div>
                    <div className="text-[11px] text-slate-600">
                      {ja.start_time}–{ja.end_time} · {ja.room_name}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-[#21385C]">{ja.project_title}</div>
                    <div className="text-[11px] text-slate-600">
                      Étudiant : {cleanDisplayName(ja.student_name)} · Encadrant : {cleanDisplayName(ja.supervisor_name)}
                      {ja.academic_level ? ` · ${ja.academic_level}` : ''}
                    </div>
                  </td>
                  <td className="p-3 font-medium text-[#1E2D44] whitespace-nowrap">
                    {t.juryRole[ja.jury_role] || ja.jury_role}
                  </td>
                  <td className="p-3">
                    {ja.my_evaluation ? (
                      <div>
                        <span className="text-sm font-extrabold text-[#1E75AD]">
                          {ja.my_evaluation.weighted_score.toFixed(2)} / 20
                        </span>
                        {ja.defense_result && (
                          <div className="text-[11px] text-slate-500">
                            Moyenne : {ja.defense_result.final_score.toFixed(2)} (
                            {ja.defense_result.status === 'APPROVED'
                              ? 'Publié'
                              : ja.defense_result.status === 'PRESIDENT_VERIFIED'
                              ? 'Vérifié Président'
                              : 'Brouillon'}
                            )
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-amber-700">Non évalué</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => onOpenWorkspace(ja.project_id)}>
                        <ExternalLink className="h-3.5 w-3.5" /> Dossier
                      </Button>
                      {ja.jury_role === 'PRESIDENT' && ja.defense_result?.status === 'DRAFT' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={verifyingProjId === ja.project_id}
                          onClick={() => onRequestPresidentVerify(ja)}
                        >
                          {verifyingProjId === ja.project_id ? '...' : 'Valider délibération'}
                        </Button>
                      )}
                      <Button size="sm" onClick={() => onOpenEvaluationModal(ja)}>
                        {ja.my_evaluation ? 'Modifier ma note' : 'Évaluer'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )}
  </Card>
);
