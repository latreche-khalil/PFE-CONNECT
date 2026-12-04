import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus, SlidersHorizontal } from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';

interface Props {
  students: any[];
  studentsTotal?: number;
  professors: any[];
  professorsTotal?: number;
  adminUsers: any[];
  currentUserId?: number;
  searchPeople: string;
  onSearchChange: (v: string) => void;
  newAdminName: string;
  newAdminEmail: string;
  newAdminPassword: string;
  creatingAdminUser: boolean;
  onNewAdminNameChange: (v: string) => void;
  onNewAdminEmailChange: (v: string) => void;
  onNewAdminPasswordChange: (v: string) => void;
  onCreateAdmin: (e: React.FormEvent) => void;
  onToggleAdminActive: (id: number) => void;
  onEditProfessorCapacity: (prof: any) => void;
  onDownloadCsv: (path: string, filename: string) => void;
}

export const PeopleTab: React.FC<Props> = ({
  students,
  studentsTotal,
  professors,
  professorsTotal,
  adminUsers,
  currentUserId,
  searchPeople,
  onSearchChange,
  newAdminName,
  newAdminEmail,
  newAdminPassword,
  creatingAdminUser,
  onNewAdminNameChange,
  onNewAdminEmailChange,
  onNewAdminPasswordChange,
  onCreateAdmin,
  onToggleAdminActive,
  onEditProfessorCapacity,
  onDownloadCsv,
}) => {
  const PAGE_SIZE = 25;
  const [studentPage, setStudentPage] = useState(1);
  const [profPage, setProfPage] = useState(1);

  useEffect(() => {
    setStudentPage(1);
    setProfPage(1);
  }, [searchPeople]);

  const qLower = searchPeople.toLowerCase().trim();
  const filteredStudents = students.filter(
    (s) =>
      !qLower ||
      (s.full_name || '').toLowerCase().includes(qLower) ||
      (s.student_number || '').toLowerCase().includes(qLower) ||
      (s.specialization || '').toLowerCase().includes(qLower) ||
      (s.email || '').toLowerCase().includes(qLower)
  );
  const filteredProfs = professors.filter(
    (p) =>
      !qLower ||
      (p.full_name || '').toLowerCase().includes(qLower) ||
      (p.academic_specialization || '').toLowerCase().includes(qLower) ||
      (p.email || '').toLowerCase().includes(qLower)
  );

  const profTotalPages = Math.max(1, Math.ceil(filteredProfs.length / PAGE_SIZE));
  const safeProfPage = Math.min(profPage, profTotalPages);
  const pagedProfs = filteredProfs.slice((safeProfPage - 1) * PAGE_SIZE, safeProfPage * PAGE_SIZE);

  const studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safeStudentPage = Math.min(studentPage, studentTotalPages);
  const pagedStudents = filteredStudents.slice((safeStudentPage - 1) * PAGE_SIZE, safeStudentPage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          value={searchPeople}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un étudiant ou un enseignant (nom, matricule, spécialité)..."
          className="input-field max-w-md"
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            onDownloadCsv(
              '/reporting/all-projects-complete.xlsx?level=ALL',
              'etat_projets_pfe_complet_L3_M2.xlsx'
            )
          }
        >
          <Download className="h-3.5 w-3.5" /> Exporter synthèse encadrements (Excel)
        </Button>
      </div>

      <Card title={`Administrateurs du département (${adminUsers.length})`}>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="p-2.5">Administrateur</th>
                  <th className="p-2.5">E-mail</th>
                  <th className="p-2.5">Statut</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {adminUsers.map((au) => (
                  <tr key={au.id} className="hover:bg-[#F8FAFC]">
                    <td className="p-2.5 font-semibold text-[#2C4B7C]">
                      {au.full_name}
                      {au.id === currentUserId && (
                        <span className="ml-1.5 text-[10px] font-bold text-[#0D6EFD]">(Vous)</span>
                      )}
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-600">{au.email}</td>
                    <td className="p-2.5">
                      <Badge variant={au.is_active ? 'green' : 'red'}>
                        {au.is_active ? 'Actif' : 'Désactivé'}
                      </Badge>
                    </td>
                    <td className="p-2.5 text-right">
                      {au.id !== currentUserId ? (
                        <Button size="sm" variant="secondary" onClick={() => onToggleAdminActive(au.id)}>
                          {au.is_active ? 'Désactiver' : 'Réactiver'}
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Session active</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form
            onSubmit={onCreateAdmin}
            className="lg:col-span-5 space-y-3 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5"
          >
            <div className="text-xs font-bold text-[#2C4B7C]">+ Ajouter un administrateur / responsable</div>
            <input
              required
              minLength={3}
              value={newAdminName}
              onChange={(e) => onNewAdminNameChange(e.target.value)}
              placeholder="Nom complet (ex. Chef Département)"
              className="input-field text-xs"
            />
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => onNewAdminEmailChange(e.target.value)}
              placeholder="E-mail officiel"
              className="input-field text-xs"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newAdminPassword}
              onChange={(e) => onNewAdminPasswordChange(e.target.value)}
              placeholder="Mot de passe initial (min. 6 car.)"
              className="input-field text-xs"
            />
            <Button type="submit" size="sm" disabled={creatingAdminUser} className="w-full">
              <Plus className="h-3.5 w-3.5" />
              {creatingAdminUser ? 'Création...' : 'Créer le compte administrateur'}
            </Button>
          </form>
        </div>
      </Card>

      <Card
        title={`Enseignants du département (${filteredProfs.length}${professorsTotal && professorsTotal > professors.length ? ` / ${professorsTotal}` : ''})`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-2.5">Enseignant</th>
                <th className="p-2.5">Spécialisation</th>
                <th className="p-2.5">Encadrement</th>
                <th className="p-2.5">Jurys</th>
                <th className="p-2.5">Statut</th>
                <th className="p-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pagedProfs.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-2.5">
                    <div className="font-semibold text-[#2C4B7C]">{p.full_name}</div>
                    <div className="text-[11px] text-slate-500">{p.academic_grade}</div>
                  </td>
                  <td className="p-2.5 text-slate-700">{p.academic_specialization}</td>
                  <td className="p-2.5">
                    <Badge
                      variant={
                        p.current_supervision_count >= p.maximum_supervision_capacity ? 'red' : 'green'
                      }
                    >
                      {p.current_supervision_count} / {p.maximum_supervision_capacity}
                    </Badge>
                  </td>
                  <td className="p-2.5">
                    {p.current_jury_count} / {p.maximum_jury_capacity}
                  </td>
                  <td className="p-2.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant={p.availability ? 'teal' : 'neutral'}>
                        {p.availability ? 'Disponible' : 'Indisponible'}
                      </Badge>
                      {!p.is_jury_eligible && <Badge variant="amber">Hors jury</Badge>}
                    </div>
                  </td>
                  <td className="p-2.5 text-right">
                    <Button size="sm" variant="secondary" onClick={() => onEditProfessorCapacity(p)}>
                      <SlidersHorizontal className="h-3 w-3" /> Capacités
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {profTotalPages > 1 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Affichage {(safeProfPage - 1) * PAGE_SIZE + 1}–{Math.min(safeProfPage * PAGE_SIZE, filteredProfs.length)} sur {filteredProfs.length}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={safeProfPage <= 1} onClick={() => setProfPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="h-3.5 w-3.5" /> Précédent
              </Button>
              <span className="font-medium text-[#2C4B7C]">Page {safeProfPage} / {profTotalPages}</span>
              <Button size="sm" variant="secondary" disabled={safeProfPage >= profTotalPages} onClick={() => setProfPage((p) => Math.min(profTotalPages, p + 1))}>
                Suivant <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card
        title={`Étudiants inscrits (${filteredStudents.length}${studentsTotal && studentsTotal > students.length ? ` / ${studentsTotal}` : ''})`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-2.5">Étudiant</th>
                <th className="p-2.5">Matricule</th>
                <th className="p-2.5">Parcours</th>
                <th className="p-2.5">Projets</th>
                <th className="p-2.5">Encadrement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pagedStudents.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-2.5">
                    <div className="font-semibold text-[#2C4B7C]">{s.full_name}</div>
                    <div className="text-[11px] text-slate-500">{s.email}</div>
                  </td>
                  <td className="p-2.5 font-mono">{s.student_number}</td>
                  <td className="p-2.5">{s.specialization}</td>
                  <td className="p-2.5">{s.projects_count}</td>
                  <td className="p-2.5">
                    <Badge variant={s.has_supervisor ? 'green' : 'amber'}>
                      {s.has_supervisor ? 'Encadré' : 'En attente'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {studentTotalPages > 1 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Affichage {(safeStudentPage - 1) * PAGE_SIZE + 1}–{Math.min(safeStudentPage * PAGE_SIZE, filteredStudents.length)} sur {filteredStudents.length}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={safeStudentPage <= 1} onClick={() => setStudentPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="h-3.5 w-3.5" /> Précédent
              </Button>
              <span className="font-medium text-[#2C4B7C]">Page {safeStudentPage} / {studentTotalPages}</span>
              <Button size="sm" variant="secondary" disabled={safeStudentPage >= studentTotalPages} onClick={() => setStudentPage((p) => Math.min(studentTotalPages, p + 1))}>
                Suivant <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
