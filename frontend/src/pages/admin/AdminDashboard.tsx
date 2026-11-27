import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FolderKanban,
  Play,
  Plus,
  ShieldAlert,
  Sliders,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api, API_BASE_URL, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavItem } from '../../components/layout/AppShell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Spinner,
  statusBadgeVariant,
} from '../../components/ui';
import { t } from '../../i18n/fr';
import { AdminAnalytics, ProjectItem, ScheduleResponse } from '../../types';

const CHART_COLORS = ['#374A67', '#0D6EFD', '#2BA6E0', '#1E6E43', '#D97706', '#2C4B7C', '#64748B'];

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info' | 'warning'; message: string } | null>(null);

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [professors, setProfessors] = useState<any[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [juryConfig, setJuryConfig] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [weights, setWeights] = useState({
    technical_skills: 0.45,
    semantic_similarity: 0.25,
    academic_domain: 0.2,
    research_interests: 0.1,
  });

  // Search filters
  const [searchPeople, setSearchPeople] = useState('');

  // Resource creation forms
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCap, setNewRoomCap] = useState(35);
  const [newRoomLoc, setNewRoomLoc] = useState('Bloc Informatique');

  const [newSlotDate, setNewSlotDate] = useState('2027-06-17');
  const [newSlotStart, setNewSlotStart] = useState('09:00');
  const [newSlotEnd, setNewSlotEnd] = useState('10:30');
  const [newSlotLabel, setNewSlotLabel] = useState('Jour 3 — Matin 1');

  const [conflictProjId, setConflictProjId] = useState<number>(0);
  const [conflictProfId, setConflictProfId] = useState<number>(0);
  const [conflictReason, setConflictReason] = useState('');

  // Solver execution state
  const [solving, setSolving] = useState(false);
  const [lastSolveResult, setLastSolveResult] = useState<any | null>(null);
  const [rolesInput, setRolesInput] = useState('PRESIDENT, EXAMINER');
  const [excludeSup, setExcludeSup] = useState(true);
  const [timeLimitSec, setTimeLimitSec] = useState(15);

  // Global allocation & Offline Eval & Defense Grading Rubric
  const [allocPreview, setAllocPreview] = useState<any | null>(null);
  const [allocLoading, setAllocLoading] = useState(false);
  const [evalReport, setEvalReport] = useState<any | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [rubricCriteria, setRubricCriteria] = useState<{ key: string; label: string; weight: number }[]>([]);
  const [allEvaluations, setAllEvaluations] = useState<any[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        anRes,
        stRes,
        prRes,
        pjRes,
        rqRes,
        rmRes,
        slRes,
        cfRes,
        scRes,
        jcRes,
        jbRes,
        wtRes,
        rubRes,
        evAllRes,
      ] = await Promise.all([
        api.get<AdminAnalytics>('/analytics/admin-dashboard'),
        api.get('/users/students'),
        api.get('/users/professors'),
        api.get<ProjectItem[]>('/projects'),
        api.get('/supervision-requests'),
        api.get('/scheduling/rooms'),
        api.get('/scheduling/slots'),
        api.get('/scheduling/conflicts'),
        api.get<ScheduleResponse>('/jury/schedule'),
        api.get('/jury/config'),
        api.get('/jury/jobs'),
        api.get('/matching/weights'),
        api.get('/evaluations/rubric'),
        api.get('/evaluations/all'),
      ]);
      setRubricCriteria(rubRes.data?.criteria || []);
      setAllEvaluations(evAllRes.data || []);
      setAnalytics(anRes.data);
      setStudents(stRes.data.items || []);
      setProfessors(prRes.data.items || []);
      setProjects(pjRes.data);
      setRequests(rqRes.data);
      setRooms(rmRes.data);
      setSlots(slRes.data);
      setConflicts(cfRes.data);
      setSchedule(scRes.data);
      setJuryConfig(jcRes.data);
      setRolesInput((jcRes.data.required_roles || ['PRESIDENT', 'EXAMINER']).join(', '));
      setExcludeSup(Boolean(jcRes.data.exclude_supervisor));
      setTimeLimitSec(Number(jcRes.data.default_time_limit_seconds || 15));
      setJobs(jbRes.data);
      setWeights(wtRes.data);
      if (pjRes.data.length > 0 && !conflictProjId) setConflictProjId(pjRes.data[0].id);
      if ((prRes.data.items || []).length > 0 && !conflictProfId) {
        setConflictProfId(prRes.data.items[0].id);
      }
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [conflictProjId, conflictProfId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveJuryConfig = async () => {
    const roles = rolesInput
      .split(',')
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
    if (roles.length === 0) {
      setBanner({ type: 'error', message: 'Indiquez au moins un rôle de jury (ex. PRESIDENT, EXAMINER).' });
      return;
    }
    try {
      await api.put('/jury/config', {
        required_roles: roles,
        exclude_supervisor: excludeSup,
        check_supervisor_slot_conflict: true,
        enforce_department_match: false,
        default_time_limit_seconds: timeLimitSec,
        weight_compatibility: juryConfig?.weight_compatibility ?? 100,
        weight_workload_balance: juryConfig?.weight_workload_balance ?? 40,
        weight_slot_compactness: juryConfig?.weight_slot_compactness ?? 5,
      });
      setBanner({ type: 'success', message: 'Configuration du jury enregistrée.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRunSolver = async () => {
    setSolving(true);
    setBanner(null);
    const roles = rolesInput
      .split(',')
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
    try {
      await handleSaveJuryConfig();
      const res = await api.post('/jury/optimize', {
        required_roles: roles,
        exclude_supervisor: excludeSup,
        time_limit_seconds: timeLimitSec,
        persist: true,
        run_async: false,
      });
      const result = res.data.result;
      setLastSolveResult(result);
      if (result.solver_status === 'OPTIMAL' || result.solver_status === 'FEASIBLE') {
        setBanner({
          type: 'success',
          message: `Solveur OR-Tools terminé (${result.solver_status}) en ${result.execution_time_seconds}s : ${result.scheduled_count} soutenance(s) planifiée(s). Validation indépendante : ${
            result.validation_report.is_valid ? 'CONFORME (0 violation)' : 'VIOLATIONS DÉTECTÉES'
          }.`,
        });
      } else {
        setBanner({
          type: 'warning',
          message: `Solveur OR-Tools : ${result.solver_status}. Consultez le diagnostic des contraintes ci-dessous.`,
        });
      }
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSolving(false);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/scheduling/rooms', {
        name: newRoomName,
        capacity: Number(newRoomCap),
        location: newRoomLoc,
      });
      setNewRoomName('');
      setBanner({ type: 'success', message: 'Salle ajoutée.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/scheduling/slots', {
        date: newSlotDate,
        start_time: `${newSlotStart}:00`,
        end_time: `${newSlotEnd}:00`,
        label: newSlotLabel,
      });
      setBanner({ type: 'success', message: 'Créneau de soutenance ajouté.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleAddConflict = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/scheduling/conflicts', {
        project_id: Number(conflictProjId),
        professor_id: Number(conflictProfId),
        reason: conflictReason,
      });
      setConflictReason('');
      setBanner({ type: 'success', message: "Restriction de conflit d'intérêt ajoutée." });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDeleteConflict = async (id: number) => {
    await api.delete(`/scheduling/conflicts/${id}`);
    await loadAll();
  };

  const handleToggleProjectDefense = async (p: ProjectItem) => {
    try {
      const next = !p.defense_eligible;
      await api.patch(`/projects/${p.id}/status`, {
        status: next ? 'READY_FOR_DEFENSE' : 'IN_PROGRESS',
        defense_eligible: next,
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDownloadCsv = async (path: string, filename: string) => {
    try {
      const res = await api.get(path, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.put('/matching/weights', weights);
      setWeights(res.data);
      setBanner({ type: 'success', message: 'Pondérations du moteur IA mises à jour et normalisées.' });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRunEval = async () => {
    setEvalLoading(true);
    try {
      const res = await api.get('/matching/evaluate?k=3');
      setEvalReport(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setEvalLoading(false);
    }
  };

  const handlePreviewGlobalAllocation = async () => {
    setAllocLoading(true);
    try {
      const res = await api.post('/optimization/global-allocation/preview');
      setAllocPreview(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setAllocLoading(false);
    }
  };

  const handleConfirmGlobalAllocation = async () => {
    if (!allocPreview || !allocPreview.suggestions?.length) return;
    try {
      const assignments = allocPreview.suggestions.map((s: any) => ({
        project_id: s.project_id,
        professor_id: s.suggested_professor_id,
      }));
      const res = await api.post('/optimization/global-allocation/confirm', { assignments });
      setBanner({
        type: 'success',
        message: `${res.data.confirmed_count} affectation(s) confirmée(s). Les encadrements existants ont été strictement préservés.`,
      });
      setAllocPreview(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.put('/evaluations/rubric', { criteria: rubricCriteria });
      setRubricCriteria(res.data.criteria);
      setBanner({ type: 'success', message: "Grille officielle d'évaluation (100%) mise à jour." });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const [importingCsv, setImportingCsv] = useState(false);

  const handleImportCsvFile = async (
    kind: 'topics' | 'students',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingCsv(true);
    setBanner(null);
    try {
      const csv_content = await file.text();
      const endpoint =
        kind === 'topics' ? '/reporting/import/topics-csv' : '/reporting/import/students-csv';
      const res = await api.post(endpoint, { filename: file.name, csv_content });
      setBanner({
        type: 'success',
        message: `Import CSV « ${res.data.filename} » terminé : ${res.data.imported_count} importé(s), ${res.data.skipped_count} ignoré(s).`,
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setImportingCsv(false);
      e.target.value = '';
    }
  };

  const handleApproveResult = async (projectId: number) => {
    try {
      const res = await api.post(`/evaluations/projects/${projectId}/approve`);
      setBanner({
        type: 'success',
        message: `Résultat officiel approuvé et publié : ${res.data.final_score.toFixed(2)}/20 (${res.data.mention}).`,
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const navItems: NavItem[] = [
    { id: 'analytics', label: 'Analytique', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'people', label: 'Étudiants & Profs', icon: <Users className="h-4 w-4" /> },
    { id: 'projects', label: 'Projets', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'jury', label: 'Jurys (OR-Tools)', icon: <Cpu className="h-4 w-4" /> },
    { id: 'evaluations', label: 'Notes & Résultats', icon: <CheckCircle2 className="h-4 w-4" /> },
    { id: 'allocation', label: 'IA & Allocation', icon: <Sliders className="h-4 w-4" /> },
  ];

  const qLower = searchPeople.toLowerCase().trim();
  const filteredStudents = students.filter(
    (s) =>
      !qLower ||
      s.full_name.toLowerCase().includes(qLower) ||
      s.student_number.toLowerCase().includes(qLower)
  );
  const filteredProfs = professors.filter(
    (p) =>
      !qLower ||
      p.full_name.toLowerCase().includes(qLower) ||
      p.academic_specialization.toLowerCase().includes(qLower)
  );

  return (
    <AppShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle="Administration PFE — Département d'Informatique"
      pageSubtitle={`Session administrateur : ${user?.full_name || ''}`}
    >
      {banner && (
        <AlertBanner type={banner.type} message={banner.message} onDismiss={() => setBanner(null)} />
      )}

      {loading || !analytics ? (
        <Spinner label="Chargement des données académiques..." />
      ) : (
        <>
          {/* TAB 1: REAL DB ANALYTICS DASHBOARD */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Étudiants inscrits', value: analytics.kpis.total_students, color: 'text-[#2C4B7C]' },
                  { label: 'Enseignants', value: analytics.kpis.total_professors, color: 'text-[#2C4B7C]' },
                  { label: 'Projets enregistrés', value: analytics.kpis.registered_projects, color: 'text-[#0D6EFD]' },
                  {
                    label: 'Capacité disponible',
                    value: `${analytics.kpis.available_supervision_capacity} / ${analytics.kpis.total_supervision_capacity}`,
                    color: 'text-emerald-700',
                  },
                  { label: 'Demandes en attente', value: analytics.kpis.pending_supervision_requests, color: 'text-amber-700' },
                  { label: 'Demandes acceptées', value: analytics.kpis.accepted_supervision_requests, color: 'text-emerald-700' },
                  { label: 'Projets sans encadrant', value: analytics.kpis.projects_awaiting_supervisor, color: 'text-amber-700' },
                  { label: 'Prêts pour soutenance', value: analytics.kpis.projects_ready_for_defense, color: 'text-[#0D6EFD]' },
                  { label: 'Soutenances planifiées', value: analytics.kpis.scheduled_defenses, color: 'text-emerald-700' },
                  { label: 'Soutenances non planifiées', value: analytics.kpis.unscheduled_defenses, color: analytics.kpis.unscheduled_defenses > 0 ? 'text-red-700' : 'text-slate-500' },
                ].map((k) => (
                  <Card key={k.label} className="p-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {k.label}
                    </div>
                    <div className={`mt-1.5 text-2xl font-bold ${k.color}`}>{k.value}</div>
                  </Card>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Projets par domaine technique" subtitle="Agrégation directe depuis la base de données">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.projects_by_domain} layout="vertical" margin={{ left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis dataKey="domain" type="category" width={145} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Projets" fill="#0D7377" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card title="Répartition des statuts de projets">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.charts.projects_by_status}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          outerRadius={85}
                          label
                        >
                          {analytics.charts.projects_by_status.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card title="Distribution de la charge d'encadrement par enseignant">
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.supervision_workload}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="current" name="Encadrements actuels" fill="#0F2537" />
                        <Bar dataKey="remaining" name="Capacité libre" fill="#0D7377" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card title="Demande en compétences techniques (Top 12)">
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.skill_demand}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="skill" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" name="Occurrences projets" fill="#214969" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TAB 2: STUDENTS & PROFESSORS */}
          {activeTab === 'people' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  value={searchPeople}
                  onChange={(e) => setSearchPeople(e.target.value)}
                  placeholder="Rechercher un étudiant ou un enseignant (nom, matricule, spécialité)..."
                  className="input-field max-w-md"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleDownloadCsv('/reporting/supervision-summary.csv', 'synthese_encadrements_pfe.csv')}
                >
                  <Download className="h-3.5 w-3.5" /> Exporter synthèse encadrements (CSV)
                </Button>
              </div>

              <Card title={`Enseignants du département (${filteredProfs.length})`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Enseignant</th>
                        <th className="p-2.5">Spécialisation</th>
                        <th className="p-2.5">Encadrement</th>
                        <th className="p-2.5">Jurys</th>
                        <th className="p-2.5">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredProfs.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]">
                          <td className="p-2.5">
                            <div className="font-semibold text-[#2C4B7C]">{p.full_name}</div>
                            <div className="text-[11px] text-slate-500">{p.academic_grade}</div>
                          </td>
                          <td className="p-2.5 text-slate-700">{p.academic_specialization}</td>
                          <td className="p-2.5">
                            <Badge
                              variant={
                                p.current_supervision_count >= p.maximum_supervision_capacity
                                  ? 'red'
                                  : 'green'
                              }
                            >
                              {p.current_supervision_count} / {p.maximum_supervision_capacity}
                            </Badge>
                          </td>
                          <td className="p-2.5">
                            {p.current_jury_count} / {p.maximum_jury_capacity}
                          </td>
                          <td className="p-2.5">
                            <Badge variant={p.availability ? 'teal' : 'neutral'}>
                              {p.availability ? 'Disponible' : 'Indisponible'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card title={`Étudiants inscrits (${filteredStudents.length})`}>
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
                      {filteredStudents.map((s) => (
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
              </Card>
            </div>
          )}

          {/* TAB 3: PROJECTS & REQUESTS */}
          {activeTab === 'projects' && (
            <div className="space-y-5">
              {/* Zero-Redesign CSV / Excel Integration Card */}
              <Card
                title="Intégration sans refonte — Import / Export CSV (Excel du département)"
                subtitle="Branchez directement vos fichiers CSV/Excel existants (sujets ou promotions d'étudiants) sans modifier les systèmes universitaires en place."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 text-xs space-y-2.5">
                    <div className="font-bold text-[#2C4B7C]">
                      1. Importer une liste de sujets PFE (CSV / Excel)
                    </div>
                    <p className="text-slate-600">
                      Importez en un clic les sujets proposés par les enseignants (séparateur <code>;</code> ou <code>,</code>). Les doublons sont automatiquement ignorés.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0B5ED7]">
                        <Upload className="h-3.5 w-3.5" />
                        {importingCsv ? 'Import...' : 'Importer Sujets (.csv)'}
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          disabled={importingCsv}
                          onChange={(e) => handleImportCsvFile('topics', e)}
                          className="hidden"
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleDownloadCsv('/reporting/templates/topics.csv', 'modele_import_sujets_pfe.csv')
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle CSV Sujets
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 text-xs space-y-2.5">
                    <div className="font-bold text-[#2C4B7C]">
                      2. Importer une promotion d&apos;étudiants (CSV / Excel)
                    </div>
                    <p className="text-slate-600">
                      Intégrez rapidement une liste L3 / M2 depuis Excel sans ressaisie manuelle. Exports compatibles Excel UTF-8.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#374A67] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2C3E57]">
                        <Upload className="h-3.5 w-3.5" />
                        {importingCsv ? 'Import...' : 'Importer Étudiants (.csv)'}
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          disabled={importingCsv}
                          onChange={(e) => handleImportCsvFile('students', e)}
                          className="hidden"
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleDownloadCsv(
                            '/reporting/templates/students.csv',
                            'modele_import_etudiants_pfe.csv'
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle CSV Étudiants
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>

              <Card
                title={`Projets PFE enregistrés (${projects.length})`}
                subtitle="Activez l'éligibilité soutenance pour inclure un projet encadré dans le solveur OR-Tools."
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Projet</th>
                        <th className="p-2.5">Étudiant</th>
                        <th className="p-2.5">Domaine</th>
                        <th className="p-2.5">Encadrant</th>
                        <th className="p-2.5">Statut</th>
                        <th className="p-2.5">Soutenance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {projects.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]">
                          <td className="p-2.5 font-semibold text-[#2C4B7C] max-w-xs">{p.title}</td>
                          <td className="p-2.5">{p.student_name}</td>
                          <td className="p-2.5">
                            <Badge variant="teal">{p.domain}</Badge>
                          </td>
                          <td className="p-2.5">{p.supervisor_name || '—'}</td>
                          <td className="p-2.5">
                            <Badge variant={statusBadgeVariant(p.status)}>
                              {t.projectStatus[p.status] || p.status}
                            </Badge>
                          </td>
                          <td className="p-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => navigate(`/projects/${p.id}`)}
                              >
                                <ExternalLink className="h-3 w-3" /> Workspace
                              </Button>
                              {p.supervisor_id ? (
                                <Button
                                  size="sm"
                                  variant={p.defense_eligible ? 'secondary' : 'ghost'}
                                  onClick={() => handleToggleProjectDefense(p)}
                                >
                                  {p.defense_eligible ? 'Éligible ✓' : 'Rendre éligible'}
                                </Button>
                              ) : (
                                <span className="text-slate-400">Encadrant requis</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card title={`Historique des demandes d'encadrement (${requests.length})`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Projet</th>
                        <th className="p-2.5">Étudiant</th>
                        <th className="p-2.5">Enseignant</th>
                        <th className="p-2.5">Score IA</th>
                        <th className="p-2.5">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {requests.map((r) => (
                        <tr key={r.id}>
                          <td className="p-2.5 font-medium text-[#2C4B7C]">{r.project_title}</td>
                          <td className="p-2.5">{r.student_name}</td>
                          <td className="p-2.5">{r.professor_name}</td>
                          <td className="p-2.5">
                            {r.compatibility_score !== null ? `${r.compatibility_score.toFixed(0)}%` : '—'}
                          </td>
                          <td className="p-2.5">
                            <Badge variant={statusBadgeVariant(r.status)}>
                              {t.requestStatus[r.status] || r.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 4: OR-TOOLS JURY ASSIGNMENT & DEFENSE SCHEDULING */}
          {activeTab === 'jury' && (
            <div className="space-y-5">
              {/* Control Bar + Config */}
              <Card
                title="Moteur d'Affectation Automatique des Jurys & Planification (Google OR-Tools CP-SAT)"
                subtitle="Contraintes dures séparées de la fonction objectif pondérée, suivies d'une validation indépendante."
                actions={
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        handleDownloadCsv('/reporting/schedule.csv', 'planning_soutenances_pfe.csv')
                      }
                    >
                      <Download className="h-3.5 w-3.5" /> Exporter planning CSV
                    </Button>
                    <Button disabled={solving} onClick={handleRunSolver}>
                      <Play className="h-4 w-4" />
                      {solving ? 'Résolution OR-Tools...' : 'Lancer le solveur OR-Tools'}
                    </Button>
                  </div>
                }
              >
                <div className="grid gap-4 md:grid-cols-4">
                  <div className="md:col-span-2">
                    <label className="label-field">Rôles obligatoires du jury (virgules)</label>
                    <input
                      value={rolesInput}
                      onChange={(e) => setRolesInput(e.target.value)}
                      placeholder="PRESIDENT, EXAMINER"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Temps limite solveur (s)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={timeLimitSec}
                      onChange={(e) => setTimeLimitSec(Number(e.target.value))}
                      className="input-field"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#2C4B7C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={excludeSup}
                        onChange={(e) => setExcludeSup(e.target.checked)}
                        className="h-4 w-4 accent-[#0D6EFD]"
                      />
                      Exclure l&apos;encadrant du jury
                    </label>
                  </div>
                </div>

                {/* Solver Metrics & Diagnostics */}
                {lastSolveResult && (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <Badge variant={statusBadgeVariant(lastSolveResult.solver_status)}>
                        Statut Solveur : {lastSolveResult.solver_status}
                      </Badge>
                      <Badge variant="navy">Temps : {lastSolveResult.execution_time_seconds} s</Badge>
                      <Badge variant="teal">
                        Planifiés : {lastSolveResult.scheduled_count} · Non planifiés :{' '}
                        {lastSolveResult.unscheduled_count}
                      </Badge>
                      {lastSolveResult.objective_breakdown?.average_jury_compatibility_pct !== undefined && (
                        <Badge variant="green">
                          Compatibilité moyenne jurys :{' '}
                          {lastSolveResult.objective_breakdown.average_jury_compatibility_pct}%
                        </Badge>
                      )}
                      {lastSolveResult.objective_breakdown?.workload_spread !== undefined && (
                        <Badge variant="neutral">
                          Écart max-min charge : {lastSolveResult.objective_breakdown.workload_spread}
                        </Badge>
                      )}
                    </div>

                    {lastSolveResult.diagnostics && lastSolveResult.diagnostics.length > 0 && (
                      <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-4 w-4" /> Diagnostics d&apos;infaisabilité :
                        </div>
                        <ul className="mt-1 list-disc pl-5 space-y-1">
                          {lastSolveResult.diagnostics.map((d: string, i: number) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {lastSolveResult.schedule_diff?.had_previous_schedule && (
                      <div className="rounded border border-slate-200 bg-[#F1F5F9] p-3 text-xs text-slate-700">
                        <strong>Comparaison avec le planning précédent :</strong>{' '}
                        {lastSolveResult.schedule_diff.modified_count} modifié(s),{' '}
                        {lastSolveResult.schedule_diff.added_count} ajouté(s),{' '}
                        {lastSolveResult.schedule_diff.unchanged_count} inchangé(s).
                      </div>
                    )}
                  </div>
                )}
              </Card>

              {/* Independent Hard-Constraint Validation Report */}
              {schedule && schedule.scheduled_count > 0 && (
                <Card
                  title="Rapport de Validation Indépendante des Contraintes Dures"
                  subtitle="Vérification effectuée hors du solveur CP-SAT sur le planning persisté en base."
                  actions={
                    <Badge variant={schedule.validation_report.is_valid ? 'green' : 'red'}>
                      {schedule.validation_report.is_valid
                        ? 'TOUTES LES CONTRAINTES RESPECTÉES'
                        : 'VIOLATIONS DÉTECTÉES'}
                    </Badge>
                  }
                >
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {schedule.validation_report.checks.map((c) => (
                      <div
                        key={c.rule_code}
                        className={`rounded border p-3 text-xs ${
                          c.passed
                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                            : 'border-red-200 bg-red-50 text-red-900'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold">
                          {c.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5 text-red-700 shrink-0" />
                          )}
                          <span>{c.passed ? 'Validé' : 'Échec'}</span>
                        </div>
                        <div className="mt-1 text-[11px]">{c.rule_name}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Generated Defense Schedule with Grounded Explanations */}
              <Card
                title={`Planning des Soutenances & Jurys Expliqués (${schedule?.scheduled_count || 0})`}
                subtitle="Chaque affectation présente ses justifications mathématiques issues des données réelles."
              >
                {!schedule || schedule.scheduled_defenses.length === 0 ? (
                  <EmptyState
                    title="Aucun planning généré pour le moment"
                    description="Cliquez sur « Lancer le solveur OR-Tools » ci-dessus pour affecter automatiquement les jurys, salles et créneaux."
                    action={<Button onClick={handleRunSolver}>Générer le planning maintenant</Button>}
                  />
                ) : (
                  <div className="space-y-3">
                    {schedule.scheduled_defenses.map((d) => (
                      <div key={d.project_id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="navy">
                                {d.date} · {d.start_time}–{d.end_time}
                              </Badge>
                              <Badge variant="teal">{d.room_name}</Badge>
                              <Badge variant="neutral">{d.domain}</Badge>
                            </div>
                            <h4 className="mt-2 text-sm font-bold text-[#2C4B7C]">{d.project_title}</h4>
                            <div className="mt-0.5 text-xs text-slate-600">
                              Étudiant : <strong>{d.student_name}</strong> · Encadrant :{' '}
                              <strong>{d.supervisor_name || '—'}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                          {d.jury_members.map((m) => (
                            <div
                              key={`${d.project_id}-${m.professor_id}`}
                              className="rounded border border-slate-200 bg-white p-3 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <Badge variant={m.role === 'PRESIDENT' ? 'navy' : 'teal'}>
                                    {t.juryRole[m.role] || m.role}
                                  </Badge>
                                  <span className="ml-2 font-bold text-[#2C4B7C]">{m.professor_name}</span>
                                </div>
                                <span className="font-semibold text-[#0D6EFD]">
                                  {m.compatibility_score.toFixed(0)}%
                                </span>
                              </div>
                              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                                {m.explanation.map((ex, i) => (
                                  <li key={i}>{ex}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Jury Workload Distribution Chart */}
              {schedule && schedule.workload_distribution.length > 0 && (
                <Card title="Distribution de la charge de jurys par enseignant">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={schedule.workload_distribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="full_name"
                          tick={{ fontSize: 10 }}
                          tickFormatter={(v: string) => v.replace(' [Fictif]', '')}
                          angle={-25}
                          textAnchor="end"
                          height={70}
                        />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="assigned_jury_count" name="Jurys affectés" fill="#0D7377" />
                        <Bar dataKey="maximum_jury_capacity" name="Capacité maximale" fill="#CBD5E1" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              )}

              {/* Resource Management: Rooms, Defense Slots, Conflicts */}
              <div className="grid gap-5 lg:grid-cols-3">
                <Card title={`Salles de soutenance (${rooms.length})`}>
                  <div className="space-y-2 mb-3">
                    {rooms.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#2C4B7C]">{r.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {r.location} · {r.capacity} places
                          </div>
                        </div>
                        <Badge variant={r.is_active ? 'green' : 'neutral'}>
                          {r.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddRoom} className="space-y-2 border-t border-slate-200 pt-3">
                    <input
                      required
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      placeholder="Nom de la salle (ex. Salle C4)"
                      className="input-field text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={5}
                        value={newRoomCap}
                        onChange={(e) => setNewRoomCap(Number(e.target.value))}
                        className="input-field text-xs"
                      />
                      <input
                        value={newRoomLoc}
                        onChange={(e) => setNewRoomLoc(e.target.value)}
                        className="input-field text-xs"
                      />
                    </div>
                    <Button type="submit" size="sm" variant="secondary" className="w-full">
                      <Plus className="h-3.5 w-3.5" /> Ajouter une salle
                    </Button>
                  </form>
                </Card>

                <Card title={`Créneaux de soutenance (${slots.length})`}>
                  <div className="space-y-2 mb-3 max-h-52 overflow-y-auto">
                    {slots.map((s) => (
                      <div
                        key={s.id}
                        className="rounded border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div className="font-semibold text-[#2C4B7C]">
                          {s.date} · {s.start_time}–{s.end_time}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.label}</div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddSlot} className="space-y-2 border-t border-slate-200 pt-3">
                    <input
                      type="date"
                      required
                      value={newSlotDate}
                      onChange={(e) => setNewSlotDate(e.target.value)}
                      className="input-field text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        required
                        value={newSlotStart}
                        onChange={(e) => setNewSlotStart(e.target.value)}
                        className="input-field text-xs"
                      />
                      <input
                        type="time"
                        required
                        value={newSlotEnd}
                        onChange={(e) => setNewSlotEnd(e.target.value)}
                        className="input-field text-xs"
                      />
                    </div>
                    <input
                      value={newSlotLabel}
                      onChange={(e) => setNewSlotLabel(e.target.value)}
                      placeholder="Libellé du créneau"
                      className="input-field text-xs"
                    />
                    <Button type="submit" size="sm" variant="secondary" className="w-full">
                      <Plus className="h-3.5 w-3.5" /> Ajouter un créneau
                    </Button>
                  </form>
                </Card>

                <Card title={`Conflits d'intérêt (${conflicts.length})`}>
                  <div className="space-y-2 mb-3 max-h-52 overflow-y-auto">
                    {conflicts.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-2 rounded border border-red-200 bg-red-50/40 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#2C4B7C] truncate">{c.professor_name}</div>
                          <div className="text-[11px] text-slate-600 truncate">{c.project_title}</div>
                          <div className="text-[11px] text-red-800">{c.reason}</div>
                        </div>
                        <button
                          onClick={() => handleDeleteConflict(c.id)}
                          className="text-slate-400 hover:text-red-700"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddConflict} className="space-y-2 border-t border-slate-200 pt-3">
                    <select
                      value={conflictProjId}
                      onChange={(e) => setConflictProjId(Number(e.target.value))}
                      className="input-field text-xs"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.id} {p.title.slice(0, 42)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={conflictProfId}
                      onChange={(e) => setConflictProfId(Number(e.target.value))}
                      className="input-field text-xs"
                    >
                      {professors.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      minLength={3}
                      value={conflictReason}
                      onChange={(e) => setConflictReason(e.target.value)}
                      placeholder="Motif du conflit d'intérêt..."
                      className="input-field text-xs"
                    />
                    <Button type="submit" size="sm" variant="secondary" className="w-full">
                      <Plus className="h-3.5 w-3.5" /> Déclarer une restriction
                    </Button>
                  </form>
                </Card>
              </div>

              {/* Recent Optimization Jobs */}
              {jobs.length > 0 && (
                <Card title="Historique des tâches d'optimisation (OptimizationJobs)">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-[#F1F5F9] text-slate-600">
                          <th className="p-2">Job #</th>
                          <th className="p-2">Type</th>
                          <th className="p-2">Statut</th>
                          <th className="p-2">Statut Solveur</th>
                          <th className="p-2">Planifiés</th>
                          <th className="p-2">Durée</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {jobs.slice(0, 8).map((j) => (
                          <tr key={j.id}>
                            <td className="p-2 font-mono">#{j.id}</td>
                            <td className="p-2">{j.job_type}</td>
                            <td className="p-2">
                              <Badge variant={statusBadgeVariant(j.status)}>{j.status}</Badge>
                            </td>
                            <td className="p-2">{j.solver_status || '—'}</td>
                            <td className="p-2">{j.scheduled_count ?? '—'}</td>
                            <td className="p-2">{j.execution_time !== null ? `${j.execution_time}s` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* TAB 5: MATCHING WEIGHTS, EVALUATION & GLOBAL ALLOCATION */}
          {activeTab === 'allocation' && (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <Card
                  title="Configuration des pondérations du Matching IA"
                  subtitle="Les poids sont normalisés automatiquement afin de totaliser 100%."
                >
                  <form onSubmit={handleSaveWeights} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label-field">Compétences techniques</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={weights.technical_skills}
                          onChange={(e) =>
                            setWeights({ ...weights, technical_skills: Number(e.target.value) })
                          }
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Similarité sémantique</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={weights.semantic_similarity}
                          onChange={(e) =>
                            setWeights({ ...weights, semantic_similarity: Number(e.target.value) })
                          }
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Domaine académique</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={weights.academic_domain}
                          onChange={(e) =>
                            setWeights({ ...weights, academic_domain: Number(e.target.value) })
                          }
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Intérêts de recherche</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={weights.research_interests}
                          onChange={(e) =>
                            setWeights({ ...weights, research_interests: Number(e.target.value) })
                          }
                          className="input-field"
                        />
                      </div>
                    </div>
                    <Button type="submit" size="sm">
                      Enregistrer les pondérations
                    </Button>
                  </form>
                </Card>

                <Card
                  title="Évaluation objective du moteur de recommandation"
                  subtitle="Comparaison mesurée sur 8 cas de référence (Precision@3, Recall@3, HitRate@3, NDCG@3)."
                  actions={
                    <Button size="sm" variant="secondary" disabled={evalLoading} onClick={handleRunEval}>
                      {evalLoading ? 'Calcul...' : "Lancer l'évaluation"}
                    </Button>
                  }
                >
                  {evalReport ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-[#F1F5F9] text-slate-600">
                            <th className="p-2">Stratégie</th>
                            <th className="p-2">P@3</th>
                            <th className="p-2">R@3</th>
                            <th className="p-2">Hit@3</th>
                            <th className="p-2">NDCG@3</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {Object.entries(evalReport.metrics_by_strategy).map(([k, m]: [string, any]) => (
                            <tr key={k} className={k === 'combined' ? 'bg-[#EFF6FF] font-semibold' : ''}>
                              <td className="p-2 font-mono">{k}</td>
                              <td className="p-2">{m['precision@3']}</td>
                              <td className="p-2">{m['recall@3']}</td>
                              <td className="p-2">{m['hit_rate@3']}</td>
                              <td className="p-2">{m['ndcg@3']}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Cliquez sur « Lancer l&apos;évaluation » pour mesurer les métriques en temps réel sur les profils enseignants actuels.
                    </p>
                  )}
                </Card>
              </div>

              <Card
                title="Allocation Globale Étudiants–Encadrants (OR-Tools CP-SAT)"
                subtitle="Prévisualise une affectation optimale pour les projets sans encadrant sans jamais écraser les accords déjà confirmés."
                actions={
                  <Button disabled={allocLoading} onClick={handlePreviewGlobalAllocation}>
                    <Cpu className="h-4 w-4" />
                    {allocLoading ? 'Calcul CP-SAT...' : 'Simuler une allocation globale'}
                  </Button>
                }
              >
                {allocPreview ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant={statusBadgeVariant(allocPreview.solver_status)}>
                        {allocPreview.solver_status}
                      </Badge>
                      <Badge variant="green">
                        Encadrements confirmés préservés : {allocPreview.preserved_confirmed_count}
                      </Badge>
                      <Badge variant="teal">
                        Nouvelles propositions : {allocPreview.suggested_count}
                      </Badge>
                      <Badge variant="neutral">Temps : {allocPreview.execution_time_seconds}s</Badge>
                    </div>
                    <p className="text-xs text-slate-600">{allocPreview.objective_explanation}</p>

                    {allocPreview.suggestions.length > 0 ? (
                      <>
                        <div className="space-y-2">
                          {allocPreview.suggestions.map((s: any) => (
                            <div
                              key={s.project_id}
                              className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <strong className="text-[#2C4B7C]">{s.project_title}</strong> ({s.student_name})
                                  <span className="mx-2 text-slate-400">→</span>
                                  <strong className="text-[#0D6EFD]">{s.suggested_professor_name}</strong>
                                </div>
                                <Badge variant="teal">{s.compatibility_score}%</Badge>
                              </div>
                              <div className="mt-1 text-[11px] text-slate-600">
                                {s.reasons.join(' · ')}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button variant="secondary" onClick={() => setAllocPreview(null)}>
                            Fermer la simulation
                          </Button>
                          <Button onClick={handleConfirmGlobalAllocation}>
                            Confirmer ces {allocPreview.suggestions.length} affectation(s)
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Aucun projet non affecté à traiter actuellement.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Lancez une simulation pour obtenir des propositions d&apos;affectation globales explicables avant toute confirmation administrative.
                  </p>
                )}
              </Card>
            </div>
          )}

          {/* TAB 6: EVALUATION RUBRIC & FINAL GRADE APPROVAL (HEAD OF DEPARTMENT / ADMIN) */}
          {activeTab === 'evaluations' && (
            <div className="space-y-5">
              <Card
                title="Grille officielle d'évaluation des soutenances (Configurable — Total 100%)"
                subtitle="L'IA ne décide jamais de la note : les membres du jury saisissent les critères et le système calcule le score pondéré officiel."
              >
                <form onSubmit={handleSaveRubric} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {rubricCriteria.map((c, idx) => (
                      <div key={c.key} className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                        <label className="label-field">{c.label}</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            value={c.weight}
                            onChange={(e) => {
                              const next = [...rubricCriteria];
                              next[idx] = { ...next[idx], weight: Number(e.target.value) };
                              setRubricCriteria(next);
                            }}
                            className="input-field font-bold"
                          />
                          <span className="text-xs font-bold text-[#374A67]">%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <span className="text-xs font-semibold text-[#374A67]">
                      Somme actuelle :{' '}
                      <strong>
                        {rubricCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0)}%
                      </strong>{' '}
                      (doit être égale à 100%)
                    </span>
                    <Button type="submit" size="sm">
                      Enregistrer la grille officielle
                    </Button>
                  </div>
                </form>
              </Card>

              <Card
                title={`Suivi des évaluations & Approbation des résultats (${allEvaluations.length})`}
                subtitle="Validation finale par l'administration / Chef de département avant publication aux étudiants."
                actions={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleDownloadCsv('/reporting/grades.csv', 'pv_notes_soutenances_pfe.csv')
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Exporter PV Notes (CSV)
                  </Button>
                }
              >
                {allEvaluations.length === 0 ? (
                  <EmptyState
                    title="Aucune soutenance planifiée à évaluer"
                    description="Générez d'abord le planning des jurys via OR-Tools dans l'onglet « Jurys (OR-Tools) »."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="univ-table-head text-white">
                          <th className="p-3">Projet &amp; Étudiant</th>
                          <th className="p-3">Date &amp; Salle</th>
                          <th className="p-3">Notes saisies</th>
                          <th className="p-3">Moyenne &amp; Mention</th>
                          <th className="p-3">Statut</th>
                          <th className="p-3 text-right">Approbation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D8DEE6]">
                        {allEvaluations.map((ev, idx) => (
                          <tr key={ev.project_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                            <td className="p-3">
                              <div className="font-semibold text-[#2C4B7C]">{ev.project_title}</div>
                              <div className="text-[11px] text-slate-600">{ev.student_name}</div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {ev.date} · {ev.start_time} ({ev.room_name})
                            </td>
                            <td className="p-3">
                              <div>
                                <strong>{ev.evaluations_count}</strong> / {ev.jury_count} membre(s)
                              </div>
                              {ev.evaluations.map((m: any, i: number) => (
                                <div key={i} className="text-[11px] text-slate-600">
                                  {t.juryRole[m.jury_role] || m.jury_role} :{' '}
                                  <strong>{m.weighted_score}/20</strong>
                                </div>
                              ))}
                            </td>
                            <td className="p-3">
                              {ev.final_score !== null ? (
                                <div>
                                  <span className="text-sm font-extrabold text-[#0D6EFD]">
                                    {ev.final_score.toFixed(2)} / 20
                                  </span>
                                  <div>
                                    <Badge variant="navy">{ev.mention}</Badge>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400">En attente</span>
                              )}
                            </td>
                            <td className="p-3">
                              <Badge variant={statusBadgeVariant(ev.result_status)}>
                                {ev.result_status === 'APPROVED'
                                  ? 'Publié & Validé'
                                  : ev.result_status === 'DRAFT'
                                  ? 'Prêt pour validation'
                                  : 'En attente'}
                              </Badge>
                            </td>
                            <td className="p-3 text-right">
                              {ev.final_score !== null && ev.result_status !== 'APPROVED' ? (
                                <Button size="sm" onClick={() => handleApproveResult(ev.project_id)}>
                                  Approuver &amp; Publier
                                </Button>
                              ) : ev.result_status === 'APPROVED' ? (
                                <span className="text-xs font-semibold text-emerald-700">Validé ✓</span>
                              ) : (
                                <span className="text-[11px] text-slate-400">Attente notes jury</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
};
