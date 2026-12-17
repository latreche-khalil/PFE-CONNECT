import React from 'react';
import { CheckCircle2, Lock, Send, ShieldCheck, UserPlus } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { PhaseDeadlineBanner, PfeCalendarData } from '../../../components/CampaignCalendarCard';

interface Props {
  teamState: any;
  availableStudents: any[];
  pfeCalendar: PfeCalendarData | null;
  teamPhaseClosed: boolean;
  hasActiveProject: boolean;
  supervisedProject: any | null;
  teamName: string;
  teamMaxSize: number;
  creatingTeam: boolean;
  studentSearch: string;
  inviteMessage: string;
  invitingStudentId: number | null;
  onTeamNameChange: (v: string) => void;
  onTeamMaxSizeChange: (v: number) => void;
  onCreateTeam: (e: React.FormEvent) => void;
  onStudentSearchChange: (v: string) => void;
  onInviteMessageChange: (v: string) => void;
  onInviteStudent: (studentId: number, fullName: string) => void;
  onRespondInvitation: (invitationId: number, decision: 'ACCEPTED' | 'DECLINED') => void;
  onCancelInvitation: (invitationId: number) => void;
  onNavigate: (tab: string) => void;
}

export const TeamTab: React.FC<Props> = ({
  teamState,
  availableStudents,
  pfeCalendar,
  teamPhaseClosed,
  hasActiveProject,
  supervisedProject,
  teamName,
  teamMaxSize,
  creatingTeam,
  studentSearch,
  inviteMessage,
  invitingStudentId,
  onTeamNameChange,
  onTeamMaxSizeChange,
  onCreateTeam,
  onStudentSearchChange,
  onInviteMessageChange,
  onInviteStudent,
  onRespondInvitation,
  onCancelInvitation,
  onNavigate,
}) => {
  const filteredAvailableStudents = availableStudents.filter((s) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase().trim();
    return [s.full_name, s.student_number, s.specialization, ...(s.technical_skills || [])]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="team_formation" />

      {teamPhaseClosed && (
        <div className="flex items-center gap-2 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <Lock className="h-4 w-4 text-amber-700 shrink-0" />
          <span>
            <strong>Phase clôturée :</strong> la constitution et la modification des groupes PFE sont terminées. Consultation uniquement.
          </span>
        </div>
      )}

      {/* Incoming Invitations */}
      {(teamState?.incoming_invitations || []).length > 0 && (
        <Card
          title={`Invitations reçues (${teamState.incoming_invitations.length})`}
          subtitle="En acceptant une invitation, vous rejoignez définitivement ce groupe et partagez son projet PFE unique."
        >
          <div className="space-y-3">
            {teamState.incoming_invitations.map((inv: any) => (
              <div
                key={inv.id}
                className={`rounded-[4px] border p-4 ${
                  inv.status === 'PENDING'
                    ? 'border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-[#EBF6FC]/70'
                    : 'border-[#D8DEE6] bg-[#F8FAFC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#21385C]">Groupe « {inv.team_name} »</span>
                      <Badge variant="navy">
                        {inv.team_max_size === 1 ? 'Monôme (1)' : inv.team_max_size === 2 ? 'Binôme (max 2)' : inv.team_max_size === 3 ? 'Trinôme (max 3)' : `Quadrinôme (max ${inv.team_max_size})`}
                      </Badge>
                      <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-700">
                      Invité par : <strong>{inv.inviter_name}</strong> ({inv.inviter_specialization})
                    </div>
                    {inv.inviter_skills?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {inv.inviter_skills.map((sk: string) => (
                          <Badge key={sk} variant="neutral">{sk}</Badge>
                        ))}
                      </div>
                    )}
                    {inv.message && (
                      <p className="mt-2 rounded border border-[#D8DEE6] bg-white px-3 py-2 text-xs text-slate-700">
                        « {inv.message} »
                      </p>
                    )}
                    {inv.status === 'PENDING' && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#3D4D6B]">
                        <Lock className="h-3.5 w-3.5 text-[#2896D3]" />
                        Une fois acceptée, vous ne pourrez plus rejoindre un autre groupe ni créer un second projet PFE.
                      </div>
                    )}
                  </div>
                  {inv.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={teamPhaseClosed || teamState?.in_team || hasActiveProject || Boolean(supervisedProject)}
                        onClick={() => onRespondInvitation(inv.id, 'ACCEPTED')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {teamPhaseClosed
                          ? 'Phase clôturée'
                          : supervisedProject
                          ? 'Déjà encadré'
                          : hasActiveProject
                          ? 'Projet actif'
                          : 'Accepter et rejoindre'}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={teamPhaseClosed}
                        onClick={() => onRespondInvitation(inv.id, 'DECLINED')}
                      >
                        Refuser
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Not in a team yet */}
      {!teamState?.in_team ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card title="Créer un groupe (1 à 4 étudiants)">
              {teamPhaseClosed ? (
                <div className="space-y-2 rounded-[4px] border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-950">
                  <div className="flex items-center gap-2 font-bold">
                    <Lock className="h-4 w-4 text-amber-700" />
                    Création de groupe clôturée
                  </div>
                  <p>La période de formation des groupes est terminée. Contactez l&apos;administration si votre groupe n&apos;apparaît pas encore.</p>
                </div>
              ) : hasActiveProject || supervisedProject ? (
                <div className="space-y-3 rounded-[5px] border border-[#DCE3EC] bg-[#F8FAFC] p-4 text-xs text-[#1E2D44]">
                  <div className="flex items-center gap-2 font-bold text-[#21385C]">
                    <Lock className="h-4 w-4 text-[#2E8BC0]" />
                    Création de groupe verrouillée
                  </div>
                  <p>
                    Vous disposez déjà d&apos;un projet PFE actif
                    {supervisedProject ? (
                      <>
                        {' '}(<strong>« {supervisedProject.title} »</strong>) encadré par{' '}
                        <strong>{supervisedProject.supervisor_name}</strong>
                      </>
                    ) : teamState?.active_project_title ? (
                      <> (<strong>« {teamState.active_project_title} »</strong>)</>
                    ) : null}
                    . Vous ne pouvez plus créer un nouveau groupe.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => onNavigate(supervisedProject ? 'supervisor' : 'projects')}
                  >
                    {supervisedProject ? 'Voir mon suivi & soutenance' : 'Voir mon projet'}
                  </Button>
                </div>
              ) : (
                <form onSubmit={onCreateTeam} className="space-y-4">
                  <div>
                    <label className="label-field">Nom du groupe <span className="text-red-600">*</span></label>
                    <input required minLength={3} maxLength={140} value={teamName}
                      onChange={(e) => onTeamNameChange(e.target.value)}
                      placeholder="Ex. Groupe IA Médicale 2026" className="input-field" />
                  </div>
                  <div>
                    <label className="label-field">Nombre d&apos;étudiants (1 à 4) <span className="text-red-600">*</span></label>
                    <select value={teamMaxSize} onChange={(e) => onTeamMaxSizeChange(Number(e.target.value))} className="input-field">
                      <option value={1}>Monôme — 1 étudiant (Individuel)</option>
                      <option value={2}>Binôme — 2 étudiants maximum</option>
                      <option value={3}>Trinôme — 3 étudiants maximum</option>
                      <option value={4}>Quadrinôme — 4 étudiants maximum</option>
                    </select>
                  </div>
                  <Button type="submit" disabled={creatingTeam}>
                    <UserPlus className="h-4 w-4" />
                    {creatingTeam ? 'Création...' : 'Créer'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
          <div className="lg:col-span-5">
            <Card title="Règles des groupes">
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2896D3]" />
                  <span>1 seul groupe et 1 seul projet PFE par étudiant.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#2896D3]" />
                  <span>Tous les membres partagent le même projet, encadrant et suivi.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>Même niveau et même spécialité (<strong>{teamState?.my_specialization}</strong>).</span>
                </li>
              </ul>
            </Card>
          </div>
        </div>
      ) : (
        /* Already in a team */
        <>
          <div className="rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#1E75AD] bg-[#EFF6FF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#21385C]">Groupe : {teamState.team.name}</h3>
                  <Badge variant={teamState.team.is_full ? 'green' : 'teal'}>
                    {teamState.team.current_size} / {teamState.team.max_size} membre(s){' '}
                    {teamState.team.is_full ? '· Complet' : '· Place(s) disponible(s)'}
                  </Badge>
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#1E3A5F]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#2896D3]" />
                  <span>
                    <strong>Verrouillage actif :</strong> les membres ne peuvent plus intégrer un autre groupe ni créer un second projet PFE.
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {teamState.has_active_project ? (
                  <Button size="sm" onClick={() => onNavigate(supervisedProject ? 'supervisor' : 'find-supervisor')}>
                    Continuer notre projet PFE
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => onNavigate('explore')}>
                      Choisir un sujet proposé
                    </Button>
                    <Button size="sm" onClick={() => onNavigate('projects')}>
                      Déposer notre idée PFE
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Members Table */}
          <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="w-36 border-r border-white/20 px-4 py-3 text-center font-bold">Rôle</th>
                  <th className="border-r border-white/20 px-4 py-3 font-bold">Étudiant &amp; Spécialité</th>
                  <th className="px-4 py-3 font-bold">Compétences techniques</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {teamState.team.members.map((m: any, idx: number) => (
                  <tr key={m.student_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                    <td className="border-r border-slate-300 px-4 py-3 text-center">
                      <Badge variant={m.role === 'LEADER' ? 'navy' : 'green'}>
                        {m.role === 'LEADER' ? 'Chef de groupe' : 'Membre validé'}
                      </Badge>
                    </td>
                    <td className="border-r border-slate-300 px-4 py-3">
                      <div className="font-bold text-[#21385C]">{m.full_name}</div>
                      <div className="text-[11px] text-slate-600">{m.student_number} · {m.specialization}</div>
                      <div className="font-mono text-[11px] text-slate-500">{m.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(m.technical_skills || []).length > 0 ? (
                          m.technical_skills.map((sk: string) => (
                            <Badge key={sk} variant="neutral">{sk}</Badge>
                          ))
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Invite form (leader only, phase open, not full) */}
          {!teamPhaseClosed &&
            teamState.team.leader_student_id === teamState.my_student_id &&
            !teamState.team.is_full && (
              <Card title={`Inviter un camarade · ${teamState.my_specialization || ''}`}>
                <div className="mb-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Rechercher un camarade inscrit</label>
                    <input value={studentSearch} onChange={(e) => onStudentSearchChange(e.target.value)}
                      placeholder="Nom, matricule, spécialité ou compétence..."
                      className="input-field" />
                  </div>
                  <div>
                    <label className="label-field">Message d&apos;invitation (facultatif)</label>
                    <input value={inviteMessage} onChange={(e) => onInviteMessageChange(e.target.value)}
                      placeholder="Ex. Veux-tu faire le PFE IA Médicale en binôme avec moi ?"
                      className="input-field" />
                  </div>
                </div>

                {filteredAvailableStudents.length === 0 ? (
                  <EmptyState
                    title="Aucun étudiant disponible trouvé"
                    description="Tous les étudiants correspondant à votre recherche ont déjà un groupe ou un projet actif."
                  />
                ) : (
                  <div className="overflow-x-auto rounded border border-slate-300 bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="univ-table-head text-white">
                          <th className="border-r border-white/20 px-4 py-2.5 font-bold">Étudiant disponible</th>
                          <th className="border-r border-white/20 px-4 py-2.5 font-bold">Niveau &amp; Spécialité</th>
                          <th className="border-r border-white/20 px-4 py-2.5 font-bold">Compétences</th>
                          <th className="px-4 py-2.5 text-center font-bold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredAvailableStudents.map((st, idx) => {
                          const alreadyInvited = (teamState.team.sent_invitations || []).some(
                            (inv: any) => inv.invited_student_id === st.student_id && inv.status === 'PENDING'
                          );
                          return (
                            <tr key={st.student_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                              <td className="border-r border-slate-200 px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-[#21385C]">{st.full_name}</span>
                                  {st.team_match_score !== undefined && (
                                    <Badge variant="green">Match Binôme IA : {Math.round(st.team_match_score)}%</Badge>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">{st.student_number}</div>
                                {st.match_reason && (
                                  <div className="mt-1 text-[11px] text-emerald-800">{st.match_reason}</div>
                                )}
                              </td>
                              <td className="border-r border-slate-200 px-4 py-3">
                                <div className="font-medium text-slate-700">{st.academic_year}</div>
                                <span className="univ-pill mt-1">{st.specialization}</span>
                              </td>
                              <td className="border-r border-slate-200 px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {(st.complementary_skills || []).slice(0, 3).map((sk: string) => (
                                    <Badge key={`comp-${sk}`} variant="teal">+ {sk}</Badge>
                                  ))}
                                  {(st.technical_skills || [])
                                    .filter((sk: string) => !(st.complementary_skills || []).slice(0, 3).includes(sk))
                                    .slice(0, 3)
                                    .map((sk: string) => (
                                      <Badge key={sk} variant="neutral">{sk}</Badge>
                                    ))}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-center">
                                <Button
                                  size="sm"
                                  disabled={alreadyInvited || invitingStudentId === st.student_id}
                                  onClick={() => onInviteStudent(st.student_id, st.full_name)}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  {alreadyInvited ? 'Déjà invité' : invitingStudentId === st.student_id ? 'Envoi...' : 'Inviter'}
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            )}

          {/* Sent Invitations History */}
          {(teamState.team.sent_invitations || []).length > 0 && (
            <Card title={`Invitations envoyées (${teamState.team.sent_invitations.length})`}>
              <div className="space-y-2.5">
                {teamState.team.sent_invitations.map((inv: any) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D8DEE6] bg-[#F8FAFC] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#21385C]">{inv.invited_student_name}</span>
                        <span className="text-slate-500">({inv.invited_student_number})</span>
                        <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {inv.invited_specialization} · « {inv.message} »
                      </div>
                    </div>
                    {inv.status === 'PENDING' && teamState.team.leader_student_id === teamState.my_student_id && (
                      <Button size="sm" variant="secondary" onClick={() => onCancelInvitation(inv.id)}>
                        Annuler
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
};
