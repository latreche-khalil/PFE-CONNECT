import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';
import { cleanDisplayName } from '../../../utils/format';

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
  onCreateProfessor: () => void;
  onEditProfessor: (prof: any) => void;
  onCreateStudent: () => void;
  onEditStudent: (student: any) => void;
  onDownloadCsv: (path: string, filename: string) => void;
  forcedSection?: PeopleSection;
}

type PeopleSection = 'students' | 'professors' | 'admins';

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
  onCreateProfessor,
  onEditProfessor,
  onCreateStudent,
  onEditStudent,
  onDownloadCsv,
  forcedSection,
}) => {
  const PAGE_SIZE = 25;
  const [activeSection, setActiveSection] = useState<PeopleSection>(forcedSection ?? 'students');
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [specFilter, setSpecFilter] = useState<string>('ALL');
  const [supFilter, setSupFilter] = useState<'ALL' | 'SUPERVISED' | 'PENDING'>('ALL');
  const [studentPage, setStudentPage] = useState(1);
  const [profPage, setProfPage] = useState(1);

  const effectiveSection: PeopleSection = forcedSection ?? activeSection;

  useEffect(() => {
    setStudentPage(1);
    setProfPage(1);
    setShowAddAdmin(false);
  }, [searchPeople, specFilter, supFilter, effectiveSection]);

  const specializationOptions = useMemo(
    () =>
      Array.from(
        new Set(students.map((s) => (s.specialization || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, 'fr')),
    [students]
  );

  const qLower = searchPeople.toLowerCase().trim();

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      !qLower ||
      (s.full_name || '').toLowerCase().includes(qLower) ||
      (s.student_number || '').toLowerCase().includes(qLower) ||
      (s.specialization || '').toLowerCase().includes(qLower) ||
      (s.email || '').toLowerCase().includes(qLower);
    const matchesSpec = specFilter === 'ALL' || s.specialization === specFilter;
    const matchesSup =
      supFilter === 'ALL' ||
      (supFilter === 'SUPERVISED' ? Boolean(s.has_supervisor) : !s.has_supervisor);
    return matchesSearch && matchesSpec && matchesSup;
  });

  const filteredProfs = professors.filter(
    (p) =>
      !qLower ||
      (p.full_name || '').toLowerCase().includes(qLower) ||
      (p.academic_specialization || '').toLowerCase().includes(qLower) ||
      (p.email || '').toLowerCase().includes(qLower)
  );

  const filteredAdmins = adminUsers.filter(
    (au) =>
      !qLower ||
      (au.full_name || '').toLowerCase().includes(qLower) ||
      (au.email || '').toLowerCase().includes(qLower)
  );

  const profTotalPages = Math.max(1, Math.ceil(filteredProfs.length / PAGE_SIZE));
  const safeProfPage = Math.min(profPage, profTotalPages);
  const pagedProfs = filteredProfs.slice((safeProfPage - 1) * PAGE_SIZE, safeProfPage * PAGE_SIZE);

  const studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safeStudentPage = Math.min(studentPage, studentTotalPages);
  const pagedStudents = filteredStudents.slice(
    (safeStudentPage - 1) * PAGE_SIZE,
    safeStudentPage * PAGE_SIZE
  );

  const searchPlaceholder =
    effectiveSection === 'students'
      ? 'Rechercher un étudiant (nom, matricule, e-mail, parcours)...'
      : effectiveSection === 'professors'
      ? 'Rechercher un enseignant (nom, spécialisation, e-mail)...'
      : 'Rechercher un administrateur (nom, e-mail)...';

  const sectionTabs: {
    id: PeopleSection;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'students',
      label: 'Étudiants',
      count: filteredStudents.length,
      icon: <GraduationCap className="h-4 w-4" />,
    },
    {
      id: 'professors',
      label: 'Enseignants',
      count: filteredProfs.length,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'admins',
      label: 'Administrateurs',
      count: filteredAdmins.length,
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  const exportButton =
    effectiveSection === 'students' ? (
      <div className="grid grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
        <Button size="sm" className="w-full justify-center sm:w-auto" onClick={onCreateStudent}>
          <Plus className="h-3.5 w-3.5" /> Ajouter un étudiant
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="w-full justify-center sm:w-auto"
          onClick={() => onDownloadCsv('/reporting/students.xlsx', 'liste_etudiants_pfe.xlsx')}
        >
          <Download className="h-3.5 w-3.5" /> Exporter (Excel)
        </Button>
      </div>
    ) : effectiveSection === 'professors' ? (
      <div className="grid grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
        <Button size="sm" className="w-full justify-center sm:w-auto" onClick={onCreateProfessor}>
          <Plus className="h-3.5 w-3.5" /> Ajouter un enseignant
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="w-full justify-center sm:w-auto"
          onClick={() => onDownloadCsv('/reporting/professors.xlsx', 'liste_enseignants_pfe.xlsx')}
        >
          <Download className="h-3.5 w-3.5" /> Exporter (Excel)
        </Button>
      </div>
    ) : (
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
    );

  return (
    <div className="space-y-4">
      {/* Top Category Switcher + Export (only shown when PeopleTab is used as combined view) */}
      {!forcedSection && (
        <div className="flex flex-col gap-2.5 rounded-[6px] border border-[#D8DEE6] bg-white p-2.5 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="admin-subtabs" role="tablist" aria-label="Catégories d'utilisateurs">
            {sectionTabs.map((tab) => {
              const isActive = effectiveSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSection(tab.id)}
                  className={`admin-subtab-btn ${
                    isActive
                      ? 'bg-[#2E8BC0] text-white shadow-sm'
                      : 'bg-[#F1F5F9] text-[#2E415B] hover:bg-[#E2E8F0]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="shrink-0">{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-100 pt-2.5 lg:border-0 lg:pt-0 flex justify-end">{exportButton}</div>
        </div>
      )}

      {/* Contextual Search & Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <input
            value={searchPeople}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="input-field w-full sm:max-w-md text-xs"
          />
          {effectiveSection === 'students' && (
            <>
              <select
                aria-label="Filtrer par parcours"
                value={specFilter}
                onChange={(e) => setSpecFilter(e.target.value)}
                className="input-field w-full sm:w-auto sm:min-w-[200px] text-xs"
              >
                <option value="ALL">Tous les parcours ({students.length})</option>
                {specializationOptions.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrer par statut d'encadrement"
                value={supFilter}
                onChange={(e) => setSupFilter(e.target.value as 'ALL' | 'SUPERVISED' | 'PENDING')}
                className="input-field w-full sm:w-auto sm:min-w-[155px] text-xs"
              >
                <option value="ALL">Tous les statuts</option>
                <option value="SUPERVISED">Encadrés</option>
                <option value="PENDING">En attente</option>
              </select>
            </>
          )}
        </div>
        {forcedSection && effectiveSection !== 'admins' && (
          <div className="w-full sm:w-auto flex justify-end">{exportButton}</div>
        )}
      </div>

      {/* Section 1: Étudiants */}
      {effectiveSection === 'students' && (
        <Card
          title={`Étudiants inscrits (${filteredStudents.length}${studentsTotal && studentsTotal > students.length ? ` / ${studentsTotal}` : ''})`}
        >
          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {pagedStudents.length === 0 ? (
              <div className="rounded-[5px] border border-slate-200 p-5 text-center text-xs text-slate-500">
                Aucun étudiant ne correspond aux critères de recherche.
              </div>
            ) : (
              pagedStudents.map((s) => (
                <div
                  key={s.id}
                  className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#21385C] leading-snug">{cleanDisplayName(s.full_name)}</div>
                      <div className="text-[11px] text-slate-500 break-all">{s.email}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1 shrink-0">
                      <Badge variant={s.has_supervisor ? 'green' : 'amber'}>
                        {s.has_supervisor ? 'Encadré' : 'En attente'}
                      </Badge>
                      {s.is_active === false && <Badge variant="red">Désactivé</Badge>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Matricule</span>
                      <span className="font-mono font-medium text-[#1E2D44]">{s.student_number}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Projets</span>
                      <span className="font-semibold text-[#1E2D44]">{s.projects_count}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Parcours</span>
                      <span className="text-[#1E2D44]">{s.specialization}</span>
                    </div>
                  </div>
                  <div className="flex justify-end border-t border-slate-100 pt-2">
                    <Button size="sm" variant="secondary" onClick={() => onEditStudent(s)}>
                      <Pencil className="h-3 w-3" /> Modifier
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="p-2.5">Étudiant</th>
                  <th className="p-2.5">Matricule</th>
                  <th className="p-2.5">Parcours</th>
                  <th className="p-2.5">Projets</th>
                  <th className="p-2.5">Encadrement</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pagedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      Aucun étudiant ne correspond aux critères de recherche.
                    </td>
                  </tr>
                ) : (
                  pagedStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8FAFC]">
                      <td className="p-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#21385C]">{cleanDisplayName(s.full_name)}</span>
                          {s.is_active === false && <Badge variant="red">Désactivé</Badge>}
                        </div>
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
                      <td className="p-2.5 text-right whitespace-nowrap">
                        <Button size="sm" variant="secondary" onClick={() => onEditStudent(s)}>
                          <Pencil className="h-3 w-3" /> Modifier
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {studentTotalPages > 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Affichage {(safeStudentPage - 1) * PAGE_SIZE + 1}–{Math.min(safeStudentPage * PAGE_SIZE, filteredStudents.length)} sur {filteredStudents.length}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" disabled={safeStudentPage <= 1} onClick={() => setStudentPage((p) => Math.max(1, p - 1))}>
                  <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                </Button>
                <span className="font-medium text-[#21385C]">Page {safeStudentPage} / {studentTotalPages}</span>
                <Button size="sm" variant="secondary" disabled={safeStudentPage >= studentTotalPages} onClick={() => setStudentPage((p) => Math.min(studentTotalPages, p + 1))}>
                  Suivant <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Section 2: Enseignants */}
      {effectiveSection === 'professors' && (
        <Card
          title={`Enseignants du département (${filteredProfs.length}${professorsTotal && professorsTotal > professors.length ? ` / ${professorsTotal}` : ''})`}
        >
          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {pagedProfs.length === 0 ? (
              <div className="rounded-[5px] border border-slate-200 p-5 text-center text-xs text-slate-500">
                Aucun enseignant ne correspond aux critères de recherche.
              </div>
            ) : (
              pagedProfs.map((p) => (
                <div
                  key={p.id}
                  className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#21385C] leading-snug">{cleanDisplayName(p.full_name)}</div>
                      <div className="text-[11px] text-slate-500">{p.academic_grade}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1 shrink-0">
                      <Badge variant={p.availability ? 'teal' : 'neutral'}>
                        {p.availability ? 'Disponible' : 'Indisponible'}
                      </Badge>
                      {!p.is_jury_eligible && <Badge variant="amber">Hors jury</Badge>}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-700">
                    <span className="text-slate-400">Spécialisation : </span>
                    {p.academic_specialization}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span>
                        <span className="text-slate-500">Encad. </span>
                        <Badge
                          variant={
                            p.current_supervision_count >= p.maximum_supervision_capacity ? 'red' : 'green'
                          }
                        >
                          {p.current_supervision_count}/{p.maximum_supervision_capacity}
                        </Badge>
                      </span>
                      <span className="text-slate-600">
                        <span className="text-slate-400">Jurys : </span>
                        <strong>{p.current_jury_count}/{p.maximum_jury_capacity}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => onEditProfessor(p)}>
                        <Pencil className="h-3 w-3" /> Modifier
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => onEditProfessorCapacity(p)}>
                        <SlidersHorizontal className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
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
                {pagedProfs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      Aucun enseignant ne correspond aux critères de recherche.
                    </td>
                  </tr>
                ) : (
                  pagedProfs.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]">
                      <td className="p-2.5">
                        <div className="font-semibold text-[#21385C]">{cleanDisplayName(p.full_name)}</div>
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
                      <td className="p-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="sm" variant="secondary" onClick={() => onEditProfessor(p)}>
                            <Pencil className="h-3 w-3" /> Modifier
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => onEditProfessorCapacity(p)} title="Capacités rapides">
                            <SlidersHorizontal className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {profTotalPages > 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Affichage {(safeProfPage - 1) * PAGE_SIZE + 1}–{Math.min(safeProfPage * PAGE_SIZE, filteredProfs.length)} sur {filteredProfs.length}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" disabled={safeProfPage <= 1} onClick={() => setProfPage((p) => Math.max(1, p - 1))}>
                  <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                </Button>
                <span className="font-medium text-[#21385C]">Page {safeProfPage} / {profTotalPages}</span>
                <Button size="sm" variant="secondary" disabled={safeProfPage >= profTotalPages} onClick={() => setProfPage((p) => Math.min(profTotalPages, p + 1))}>
                  Suivant <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Section 3: Administrateurs (form collapsed behind "+ Ajouter un administrateur") */}
      {effectiveSection === 'admins' && (
        <Card
          title={`Administrateurs du département (${filteredAdmins.length})`}
          actions={
            <Button
              size="sm"
              variant={showAddAdmin ? 'secondary' : 'primary'}
              onClick={() => setShowAddAdmin((v) => !v)}
            >
              {showAddAdmin ? (
                <>
                  <X className="h-3.5 w-3.5" /> Annuler
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" /> Ajouter un administrateur
                </>
              )}
            </Button>
          }
        >
          <div className="space-y-4">
            {showAddAdmin && (
              <form
                onSubmit={onCreateAdmin}
                className="grid gap-3 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#21385C]">Nom complet</label>
                  <input
                    required
                    minLength={3}
                    value={newAdminName}
                    onChange={(e) => onNewAdminNameChange(e.target.value)}
                    placeholder="ex. Chef Département"
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#21385C]">E-mail officiel</label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => onNewAdminEmailChange(e.target.value)}
                    placeholder="nom@univ-skikda.dz"
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#21385C]">Mot de passe initial</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newAdminPassword}
                    onChange={(e) => onNewAdminPasswordChange(e.target.value)}
                    placeholder="Min. 6 caractères"
                    className="input-field text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="submit" size="sm" disabled={creatingAdminUser} className="w-full">
                    <Plus className="h-3.5 w-3.5" />
                    {creatingAdminUser ? 'Création...' : 'Créer le compte'}
                  </Button>
                </div>
              </form>
            )}

            {/* Mobile Card View (< md) */}
            <div className="space-y-2.5 md:hidden">
              {filteredAdmins.length === 0 ? (
                <div className="rounded-[5px] border border-slate-200 p-5 text-center text-xs text-slate-500">
                  Aucun administrateur ne correspond aux critères de recherche.
                </div>
              ) : (
                filteredAdmins.map((au) => (
                  <div
                    key={au.id}
                    className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#21385C]">
                          {cleanDisplayName(au.full_name)}
                          {au.id === currentUserId && (
                            <span className="ml-1.5 text-[10px] font-bold text-[#1E75AD]">(Vous)</span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 break-all">{au.email}</div>
                      </div>
                      <Badge variant={au.is_active ? 'green' : 'red'}>
                        {au.is_active ? 'Actif' : 'Désactivé'}
                      </Badge>
                    </div>
                    <div className="flex justify-end border-t border-slate-100 pt-2">
                      {au.id !== currentUserId ? (
                        <Button size="sm" variant="secondary" onClick={() => onToggleAdminActive(au.id)}>
                          {au.is_active ? 'Désactiver' : 'Réactiver'}
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Session active</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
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
                  {filteredAdmins.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-500">
                        Aucun administrateur ne correspond aux critères de recherche.
                      </td>
                    </tr>
                  ) : (
                    filteredAdmins.map((au) => (
                      <tr key={au.id} className="hover:bg-[#F8FAFC]">
                        <td className="p-2.5 font-semibold text-[#21385C]">
                          {cleanDisplayName(au.full_name)}
                          {au.id === currentUserId && (
                            <span className="ml-1.5 text-[10px] font-bold text-[#1E75AD]">(Vous)</span>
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
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
