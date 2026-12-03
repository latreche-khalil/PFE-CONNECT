import React, { useCallback, useEffect, useState } from 'react';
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
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Lock,
  Play,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavGroup, NavItem } from '../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DashboardSkeleton,
  EmptyState,
  Modal,
  ToastNotification,
  statusBadgeVariant,
} from '../../components/ui';
import { PfeCalendarPhase } from '../../components/CampaignCalendarCard';
import {
  DepartmentDocItem,
  downloadDepartmentDoc,
  formatBytes,
} from '../../components/DepartmentDocumentsCard';
import { t } from '../../i18n/fr';
import { cleanDisplayName } from '../../utils/format';
import { AdminAnalytics, CampaignPhasesState, ProjectItem, ScheduleResponse } from '../../types';

const CHART_COLORS = ['#374A67', '#0D6EFD', '#2BA6E0', '#1E6E43', '#D97706', '#2C4B7C', '#64748B'];

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info' | 'warning'; message: string } | null>(null);

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [professors, setProfessors] = useState<any[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [creatingAdminUser, setCreatingAdminUser] = useState(false);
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
  const [showAllAdminProjects, setShowAllAdminProjects] = useState(false);
  const [showAllAdminTeams, setShowAllAdminTeams] = useState(false);
  const [showAllAdminRequests, setShowAllAdminRequests] = useState(false);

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
  const [licenceEvalCount, setLicenceEvalCount] = useState<number>(1);
  const [masterEvalCount, setMasterEvalCount] = useState<number>(2);
  const [excludeSup, setExcludeSup] = useState(true);
  const [timeLimitSec, setTimeLimitSec] = useState(15);

  // Global allocation & Offline Eval & Defense Grading Rubric
  const [allocPreview, setAllocPreview] = useState<any | null>(null);
  const [allocLoading, setAllocLoading] = useState(false);
  const [confirmingAlloc, setConfirmingAlloc] = useState(false);
  const [evalReport, setEvalReport] = useState<any | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [showEvalBenchmark, setShowEvalBenchmark] = useState(false);
  const [rubricLevel, setRubricLevel] = useState<'M2' | 'L3'>('M2');
  const [rubricCriteria, setRubricCriteria] = useState<{ key: string; label: string; weight: number }[]>([]);
  const [allEvaluations, setAllEvaluations] = useState<any[]>([]);
  const [adminTeams, setAdminTeams] = useState<any[]>([]);
  const [teamAddStudentByTeam, setTeamAddStudentByTeam] = useState<Record<number, number>>({});
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [gradeAuditLogs, setGradeAuditLogs] = useState<any[]>([]);
  const [auditIntegrity, setAuditIntegrity] = useState<{
    is_valid: boolean;
    total_entries: number;
    verified_entries: number;
    message: string;
  } | null>(null);
  const [verifyingAudit, setVerifyingAudit] = useState(false);

  // Academic Settings (Paramètres Académiques — persisted in DB)
  const [acadYear, setAcadYear] = useState('2026/2027');
  const [deptName, setDeptName] = useState("Département d'Informatique");
  const [specsText, setSpecsText] = useState('');
  const [minGroupSize, setMinGroupSize] = useState(1);
  const [maxGroupSize, setMaxGroupSize] = useState(4);
  const [maxProjPerSup, setMaxProjPerSup] = useState(4);
  const [juryCompText, setJuryCompText] = useState('PRESIDENT, EXAMINER');
  const [defenseDuration, setDefenseDuration] = useState(45);
  const [sameSpecTeam, setSameSpecTeam] = useState(true);
  const [supOnlyProgress, setSupOnlyProgress] = useState(true);
  const [adminReadonlyPed, setAdminReadonlyPed] = useState(true);
  const [auditGrades, setAuditGrades] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Official PFE Campaign Calendar (Phases & Date Windows per Level)
  const [calendarLevel, setCalendarLevel] = useState<'M2' | 'L3'>('M2');
  const [calendarPhases, setCalendarPhases] = useState<PfeCalendarPhase[]>([]);
  const [enforceDeadlines, setEnforceDeadlines] = useState(false);
  const [savingCalendar, setSavingCalendar] = useState(false);

  // Active Workflow Phase Toggles
  const [campaignPhases, setCampaignPhases] = useState<CampaignPhasesState>({
    team_formation_open: true,
    topic_selection_open: true,
    supervisor_selection_open: true,
    defense_scheduling_open: true,
    grading_open: true,
  });
  const [savingPhases, setSavingPhases] = useState(false);

  // Batch Defense Slot Generator
  const [batchStartDate, setBatchStartDate] = useState('2027-06-15');
  const [batchEndDate, setBatchEndDate] = useState('2027-06-19');
  const [batchDailyStart, setBatchDailyStart] = useState('09:00');
  const [batchDailyEnd, setBatchDailyEnd] = useState('16:00');
  const [batchDuration, setBatchDuration] = useState(45);
  const [batchBreak, setBatchBreak] = useState(15);
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // Hybrid PV Defense Grade Entry (Admin / Jury Secretary)
  const [pvGradeModalTarget, setPvGradeModalTarget] = useState<{
    project_id: number;
    project_title: string;
    current_score: number | null;
  } | null>(null);
  const [pvScore, setPvScore] = useState('14.5');
  const [pvComments, setPvComments] = useState('');
  const [pvReason, setPvReason] = useState('Saisie officielle du procès-verbal de soutenance');
  const [pvAutoApprove, setPvAutoApprove] = useState(true);
  const [savingPvGrade, setSavingPvGrade] = useState(false);

  // Admin manual pre-assigned project + group creation modal
  const [showAdminProjectModal, setShowAdminProjectModal] = useState(false);
  const [adminProjStudent1, setAdminProjStudent1] = useState<number>(0);
  const [adminProjStudent2, setAdminProjStudent2] = useState<number>(0);
  const [adminProjTitle, setAdminProjTitle] = useState('');
  const [adminProjDesc, setAdminProjDesc] = useState('');
  const [adminProjDomain, setAdminProjDomain] = useState('');
  const [adminProjSkills, setAdminProjSkills] = useState('');
  const [adminProjSupervisorId, setAdminProjSupervisorId] = useState<number>(0);
  const [creatingAdminProject, setCreatingAdminProject] = useState(false);

  // Documents & Data Hub sub-tab, Excel/CSV Import Preview, and Institutional Library
  const [reportsSubTab, setReportsSubTab] = useState<'exports' | 'import' | 'documents'>('exports');
  const [importKind, setImportKind] = useState<
    'students' | 'professors' | 'topics' | 'rooms' | 'groups_topics'
  >('groups_topics');
  const [importPreview, setImportPreview] = useState<{
    kind: string;
    filename: string;
    total_rows: number;
    valid_count: number;
    duplicate_count: number;
    error_count: number;
    rows: { row_number: number; status: 'VALID' | 'DUPLICATE' | 'ERROR'; message: string; normalized: Record<string, any> }[];
  } | null>(null);
  const [previewingImport, setPreviewingImport] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);

  const [deptDocs, setDeptDocs] = useState<DepartmentDocItem[]>([]);
  const [docFilterCat, setDocFilterCat] = useState('ALL');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCat, setNewDocCat] = useState('ACADEMIC_GUIDE');
  const [newDocYear, setNewDocYear] = useState('2026/2027');
  const [newDocVis, setNewDocVis] = useState<'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY'>('ALL_USERS');
  const [newDocFile, setNewDocFile] = useState<File | null>(null);
  const [docInputKey, setDocInputKey] = useState(0);
  const [uploadingDeptDoc, setUploadingDeptDoc] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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
        acadRes,
        auditRes,
        gradeAuditRes,
        teamsRes,
        calRes,
        docsRes,
        phasesRes,
        adminsRes,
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
        api.get('/analytics/academic-settings'),
        api.get('/analytics/audit-logs?limit=60'),
        api.get('/analytics/audit-logs?limit=40&category=grades'),
        api.get('/teams/admin/all'),
        api.get('/analytics/calendar'),
        api.get<DepartmentDocItem[]>('/documents'),
        api.get<CampaignPhasesState>('/analytics/phases'),
        api.get('/users/admins'),
      ]);
      setAdminUsers(adminsRes.data || []);
      if (phasesRes.data) setCampaignPhases(phasesRes.data);
      setRubricCriteria(rubRes.data?.criteria || []);
      setAllEvaluations(evAllRes.data || []);
      setAdminTeams(teamsRes.data || []);
      setCalendarPhases(calRes.data?.phases || []);
      setEnforceDeadlines(Boolean(calRes.data?.enforce_deadlines));
      setDeptDocs(docsRes.data || []);
      setAuditLogs(auditRes.data || []);
      setGradeAuditLogs(gradeAuditRes.data || []);
      const ac = acadRes.data || {};
      setAcadYear(ac.academic_year || '2026/2027');
      setDeptName(ac.department_name || "Département d'Informatique");
      setSpecsText((ac.specializations || []).join(', '));
      setMinGroupSize(Number(ac.min_students_per_group ?? 1));
      setMaxGroupSize(Number(ac.max_students_per_group ?? 3));
      setMaxProjPerSup(Number(ac.max_projects_per_supervisor ?? 4));
      setJuryCompText((ac.jury_composition || ['PRESIDENT', 'EXAMINER']).join(', '));
      setDefenseDuration(Number(ac.defense_duration_minutes ?? 45));
      setSameSpecTeam(Boolean(ac.enforce_same_specialization_team ?? true));
      setSupOnlyProgress(Boolean(ac.supervisor_only_milestone_progress ?? true));
      setAdminReadonlyPed(Boolean(ac.admin_pedagogical_readonly ?? true));
      setAuditGrades(Boolean(ac.require_audit_log_for_grades ?? true));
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
      setLicenceEvalCount(Number(jcRes.data.licence_evaluators_count ?? 1));
      setMasterEvalCount(Number(jcRes.data.master_evaluators_count ?? 2));
      setExcludeSup(Boolean(jcRes.data.exclude_supervisor));
      setTimeLimitSec(Number(jcRes.data.default_time_limit_seconds || 15));
      setJobs(jbRes.data);
      setWeights(wtRes.data);
      setConflictProjId((prev) => prev || (pjRes.data[0]?.id ?? 0));
      setConflictProfId((prev) => prev || ((prRes.data.items || [])[0]?.id ?? 0));
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveJuryConfig = async () => {
    const roles = rolesInput
      .split(',')
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
    try {
      await api.put('/jury/config', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: Math.max(1, Math.min(4, Number(licenceEvalCount) || 1)),
        master_evaluators_count: Math.max(1, Math.min(4, Number(masterEvalCount) || 2)),
        exclude_supervisor: excludeSup,
        check_supervisor_slot_conflict: true,
        enforce_department_match: false,
        default_time_limit_seconds: timeLimitSec,
        weight_compatibility: juryConfig?.weight_compatibility ?? 100,
        weight_workload_balance: juryConfig?.weight_workload_balance ?? 40,
        weight_slot_compactness: juryConfig?.weight_slot_compactness ?? 5,
      });
      setBanner({
        type: 'success',
        message: `Configuration enregistrée : Licence 3 = ${licenceEvalCount} évaluateur(s), Master 2 = ${masterEvalCount} évaluateur(s).`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRunSolver = async () => {
    const roles = rolesInput
      .split(',')
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
    const l3Count = Math.max(1, Math.min(4, Number(licenceEvalCount) || 1));
    const m2Count = Math.max(1, Math.min(4, Number(masterEvalCount) || 2));
    setSolving(true);
    setBanner(null);
    try {
      await api.put('/jury/config', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: l3Count,
        master_evaluators_count: m2Count,
        exclude_supervisor: excludeSup,
        check_supervisor_slot_conflict: true,
        enforce_department_match: false,
        default_time_limit_seconds: timeLimitSec,
        weight_compatibility: juryConfig?.weight_compatibility ?? 100,
        weight_workload_balance: juryConfig?.weight_workload_balance ?? 40,
        weight_slot_compactness: juryConfig?.weight_slot_compactness ?? 5,
      });
      const res = await api.post('/jury/optimize', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: l3Count,
        master_evaluators_count: m2Count,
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
          message: `Planification automatique terminée (${result.solver_status}) en ${result.execution_time_seconds}s : ${result.scheduled_count} soutenance(s) planifiée(s). Validation indépendante : ${
            result.validation_report.is_valid ? 'CONFORME (0 conflit)' : 'CONFLITS DÉTECTÉS'
          }.`,
        });
      } else {
        setBanner({
          type: 'warning',
          message: `Planification automatique : ${result.solver_status}. Consultez le diagnostic des contraintes ci-dessous.`,
        });
      }
      await loadAll(true);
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
      await loadAll(true);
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
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleBatchGenerateSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingSlots(true);
    try {
      const res = await api.post('/scheduling/slots/generate', {
        start_date: batchStartDate,
        end_date: batchEndDate,
        daily_start_time: `${batchDailyStart}:00`,
        daily_end_time: `${batchDailyEnd}:00`,
        slot_duration_minutes: Number(batchDuration),
        break_minutes: Number(batchBreak),
      });
      setBanner({
        type: 'success',
        message: `${res.data.created_count} créneau(x) généré(s) automatiquement (${res.data.skipped_count} déjà existant(s)).`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setGeneratingSlots(false);
    }
  };

  const handleSavePhases = async (nextPhases: CampaignPhasesState) => {
    setSavingPhases(true);
    try {
      const res = await api.put<CampaignPhasesState>('/analytics/phases', {
        team_formation_open: nextPhases.team_formation_open,
        topic_selection_open: nextPhases.topic_selection_open,
        supervisor_selection_open: nextPhases.supervisor_selection_open,
        defense_scheduling_open: nextPhases.defense_scheduling_open,
        grading_open: nextPhases.grading_open,
      });
      setCampaignPhases(res.data);
      setBanner({
        type: 'success',
        message: 'Phases actives mises à jour et appliquées immédiatement à la plateforme.',
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingPhases(false);
    }
  };

  const handleSavePvGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pvGradeModalTarget) return;
    setSavingPvGrade(true);
    try {
      const res = await api.post(`/evaluations/projects/${pvGradeModalTarget.project_id}/admin-record`, {
        direct_final_score: Number(pvScore),
        comments: pvComments.trim(),
        reason: pvReason.trim(),
        auto_approve: pvAutoApprove,
      });
      setBanner({
        type: 'success',
        message: `Note PV enregistrée pour « ${pvGradeModalTarget.project_title} » : ${res.data.final_score.toFixed(2)}/20 (${res.data.mention}).`,
      });
      setPvGradeModalTarget(null);
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingPvGrade(false);
    }
  };

  const handleOpenGroupsTopicsImport = () => {
    setImportKind('groups_topics');
    setImportPreview(null);
    setReportsSubTab('import');
    setActiveTab('reports');
  };

  const handleCreateAdminProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminProjStudent1) {
      setBanner({ type: 'error', message: 'Veuillez sélectionner au moins un étudiant disponible.' });
      return;
    }
    const studentIds =
      adminProjStudent2 && adminProjStudent2 !== adminProjStudent1
        ? [adminProjStudent1, adminProjStudent2]
        : [adminProjStudent1];
    setCreatingAdminProject(true);
    try {
      await api.post('/projects/admin', {
        student_ids: studentIds,
        title: adminProjTitle.trim(),
        description: adminProjDesc.trim(),
        domain: adminProjDomain.trim() || null,
        extracted_skills: adminProjSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        supervisor_id: adminProjSupervisorId > 0 ? adminProjSupervisorId : null,
      });
      setShowAdminProjectModal(false);
      setAdminProjTitle('');
      setAdminProjDesc('');
      setAdminProjDomain('');
      setAdminProjSkills('');
      setAdminProjStudent1(0);
      setAdminProjStudent2(0);
      setAdminProjSupervisorId(0);
      setBanner({ type: 'success', message: 'Projet & groupe enregistrés avec succès.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingAdminProject(false);
    }
  };

  const handleMarkAllSupervisedEligible = async () => {
    try {
      const res = await api.post('/projects/admin/mark-supervised-defense-eligible');
      setBanner({
        type: 'success',
        message: `${res.data.updated_count} projet(s) encadré(s) marqué(s) éligible(s) pour la planification des soutenances.`,
      });
      await loadAll(true);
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
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDeleteConflict = async (id: number) => {
    try {
      await api.delete(`/scheduling/conflicts/${id}`);
      setBanner({ type: 'info', message: "Restriction de conflit d'intérêt supprimée." });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleToggleProjectDefense = async (p: ProjectItem) => {
    try {
      const next = !p.defense_eligible;
      await api.patch(`/projects/${p.id}/status`, {
        status: next ? 'READY_FOR_DEFENSE' : 'IN_PROGRESS',
        defense_eligible: next,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleArchiveProject = async (p: ProjectItem) => {
    try {
      await api.post(`/projects/${p.id}/archive`);
      setBanner({
        type: 'success',
        message: `Projet « ${p.title} » archivé officiellement dans les archives du département.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleAdminRemoveMember = async (teamId: number, studentId: number) => {
    try {
      await api.delete(`/teams/admin/${teamId}/members/${studentId}`);
      setBanner({
        type: 'info',
        message: 'Membre retiré du groupe (action validée et journalisée dans l’Audit Log).',
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleAdminAddMember = async (teamId: number) => {
    const sid = teamAddStudentByTeam[teamId];
    if (!sid) return;
    try {
      await api.post(`/teams/admin/${teamId}/members`, {
        student_id: sid,
        reason: 'Affectation validée par le responsable du département',
      });
      setTeamAddStudentByTeam((prev) => ({ ...prev, [teamId]: 0 }));
      setBanner({
        type: 'success',
        message: 'Étudiant ajouté au groupe et notifié (journalisé dans l’Audit Log).',
      });
      await loadAll(true);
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
      window.URL.revokeObjectURL(url);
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
    setConfirmingAlloc(true);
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
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setConfirmingAlloc(false);
    }
  };

  const handleSwitchRubricLevel = async (lvl: 'M2' | 'L3') => {
    setRubricLevel(lvl);
    try {
      const res = await api.get(`/evaluations/rubric?level=${lvl}`);
      setRubricCriteria(res.data?.criteria || []);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalWeight = rubricCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    if (totalWeight !== 100) {
      setBanner({
        type: 'error',
        message: `La somme des poids de la grille officielle doit être exactement égale à 100% (actuellement ${totalWeight}%).`,
      });
      return;
    }
    try {
      const res = await api.put('/evaluations/rubric', {
        level: rubricLevel,
        criteria: rubricCriteria,
      });
      setRubricCriteria(res.data.criteria);
      setBanner({
        type: 'success',
        message: `Grille d'évaluation ${rubricLevel === 'L3' ? 'Licence 3' : 'Master 2'} (100%) mise à jour.`,
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleVerifyAuditIntegrity = async () => {
    setVerifyingAudit(true);
    try {
      const res = await api.get('/analytics/audit-logs/verify');
      setAuditIntegrity(res.data);
      setBanner({
        type: res.data.is_valid ? 'success' : 'error',
        message: res.data.message,
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setVerifyingAudit(false);
    }
  };

  const handlePreviewImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingImport(true);
    setBanner(null);
    setImportPreview(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post(`/reporting/import/${importKind}/preview`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportPreview(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setPreviewingImport(false);
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.rows
      .filter((r) => r.status === 'VALID')
      .map((r) => r.normalized);
    if (validRows.length === 0) {
      setBanner({ type: 'warning', message: 'Aucune ligne valide à importer.' });
      return;
    }
    setConfirmingImport(true);
    setBanner(null);
    try {
      const res = await api.post(`/reporting/import/${importPreview.kind}/confirm`, {
        filename: importPreview.filename,
        rows: validRows,
      });
      setBanner({
        type: 'success',
        message: `Import « ${res.data.filename} » confirmé : ${res.data.imported_count} importé(s), ${res.data.skipped_count} ignoré(s).`,
      });
      setImportPreview(null);
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setConfirmingImport(false);
    }
  };

  const handleUploadDeptDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocFile || newDocTitle.trim().length < 3) return;
    setUploadingDeptDoc(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append('title', newDocTitle.trim());
      fd.append('category', newDocCat);
      fd.append('academic_year', newDocYear.trim() || acadYear);
      fd.append('visibility', newDocVis);
      fd.append('file', newDocFile);
      const res = await api.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setNewDocTitle('');
      setNewDocFile(null);
      setDocInputKey((k) => k + 1);
      setBanner({
        type: 'success',
        message: `Document « ${res.data.title} » (v${res.data.version_number}) publié.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setUploadingDeptDoc(false);
    }
  };

  const handleChangeDeptDocVis = async (
    docId: number,
    visibility: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY'
  ) => {
    try {
      await api.patch(`/documents/${docId}/visibility`, { visibility });
      setBanner({ type: 'success', message: 'Visibilité du document mise à jour.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDeleteDeptDoc = async (docId: number) => {
    try {
      await api.delete(`/documents/${docId}`);
      setBanner({ type: 'info', message: 'Document supprimé.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleApproveResult = async (projectId: number) => {
    try {
      const res = await api.post(`/evaluations/projects/${projectId}/approve`);
      setBanner({
        type: 'success',
        message: `Résultat officiel approuvé et publié : ${res.data.final_score.toFixed(2)}/20 (${res.data.mention}). Action enregistrée dans le journal d'audit.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveAcademicSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const specs = specsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const juryRoles = juryCompText
      .split(',')
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
    if (specs.length === 0) {
      setBanner({ type: 'error', message: 'Veuillez renseigner au moins une spécialité.' });
      return;
    }
    if (juryRoles.length === 0) {
      setBanner({ type: 'error', message: 'Veuillez renseigner au moins un rôle de jury.' });
      return;
    }
    setSavingSettings(true);
    try {
      await api.put('/analytics/academic-settings', {
        academic_year: acadYear.trim(),
        department_name: deptName.trim(),
        specializations: specs,
        min_students_per_group: Number(minGroupSize),
        max_students_per_group: Number(maxGroupSize),
        max_projects_per_supervisor: Number(maxProjPerSup),
        jury_composition: juryRoles,
        defense_duration_minutes: Number(defenseDuration),
        enforce_same_specialization_team: sameSpecTeam,
        supervisor_only_milestone_progress: supOnlyProgress,
        admin_pedagogical_readonly: adminReadonlyPed,
        require_audit_log_for_grades: auditGrades,
      });
      setBanner({
        type: 'success',
        message: 'Paramètres académiques enregistrés et journalisés dans l’Audit Log.',
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSwitchCalendarLevel = async (lvl: 'M2' | 'L3') => {
    setCalendarLevel(lvl);
    try {
      const res = await api.get(`/analytics/calendar?level=${lvl}`);
      setCalendarPhases(res.data?.phases || []);
      setEnforceDeadlines(Boolean(res.data?.enforce_deadlines));
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const ph of calendarPhases) {
      if (ph.end_date < ph.start_date) {
        setBanner({
          type: 'error',
          message: `La date de fin ne peut pas précéder la date de début pour « ${ph.label} ».`,
        });
        return;
      }
    }
    setSavingCalendar(true);
    try {
      const res = await api.put('/analytics/calendar', {
        level: calendarLevel,
        enforce_deadlines: enforceDeadlines,
        phases: calendarPhases.map((p) => ({
          key: p.key,
          label: p.label,
          start_date: p.start_date,
          end_date: p.end_date,
          description: p.description || '',
        })),
      });
      setCalendarPhases(res.data?.phases || []);
      setEnforceDeadlines(Boolean(res.data?.enforce_deadlines));
      setBanner({
        type: 'success',
        message: `Calendrier ${calendarLevel === 'L3' ? 'Licence 3' : 'Master 2'} enregistré.`,
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingCalendar(false);
    }
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdminUser(true);
    try {
      await api.post('/users/admins', {
        full_name: newAdminName.trim(),
        email: newAdminEmail.trim(),
        password: newAdminPassword,
      });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setBanner({ type: 'success', message: 'Nouveau compte administrateur créé avec succès.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingAdminUser(false);
    }
  };

  const handleToggleAdminActive = async (adminId: number) => {
    try {
      await api.patch(`/users/admins/${adminId}/toggle-active`);
      setBanner({ type: 'info', message: 'Statut du compte administrateur mis à jour.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const navGroups: NavGroup[] = [
    {
      section: 'PILOTAGE',
      items: [
        { id: 'analytics', label: 'Analytiques', icon: <BarChart3 className="h-4 w-4" /> },
        { id: 'reports', label: 'Documents & Données', icon: <FileSpreadsheet className="h-4 w-4" /> },
      ],
    },
    {
      section: 'GESTION',
      items: [
        { id: 'people', label: 'Étudiants & Enseignants', icon: <Users className="h-4 w-4" /> },
        {
          id: 'projects',
          label: 'Projets & Groupes',
          icon: <FolderKanban className="h-4 w-4" />,
          badge: projects.length,
        },
      ],
    },
    {
      section: 'INTELLIGENCE',
      items: [
        { id: 'allocation', label: 'Affectation Intelligente', icon: <Sparkles className="h-4 w-4" /> },
      ],
    },
    {
      section: 'SOUTENANCES',
      items: [
        {
          id: 'jury',
          label: 'Jurys & Planification',
          icon: <Calendar className="h-4 w-4" />,
          badge: schedule?.scheduled_count || 0,
        },
      ],
    },
    {
      section: 'ÉVALUATION',
      items: [
        {
          id: 'evaluations',
          label: 'Notes & Résultats',
          icon: <Award className="h-4 w-4" />,
          badge: allEvaluations.filter((e) => e.result_status === 'DRAFT').length,
        },
      ],
    },
    {
      section: 'CONFIGURATION',
      items: [
        { id: 'settings', label: 'Paramètres Académiques', icon: <Settings className="h-4 w-4" /> },
        { id: 'permissions', label: 'Règles & Permissions', icon: <ShieldCheck className="h-4 w-4" /> },
      ],
    },
  ];

  const navItems: NavItem[] = navGroups.flatMap((g) => g.items);

  const sectionHeaders: Record<string, { title: string; subtitle?: string }> = {
    analytics: {
      title: 'Analytiques du Département',
      subtitle: `${deptName} · ${acadYear}`,
    },
    reports: {
      title: 'Documents & Données',
    },
    people: {
      title: 'Étudiants & Enseignants',
      subtitle: `${professors.length} enseignants · ${students.length} étudiants`,
    },
    projects: {
      title: 'Projets & Groupes PFE',
    },
    allocation: {
      title: 'Affectation Intelligente',
    },
    jury: {
      title: 'Jurys & Planification',
    },
    evaluations: {
      title: 'Notes & Résultats',
    },
    settings: {
      title: 'Paramètres Académiques',
    },
    permissions: {
      title: 'Règles & Permissions',
    },
  };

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
      navGroups={navGroups}
      roleSubtitle="Responsable du département"
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle={sectionHeaders[activeTab]?.title || 'Responsable du département — PFE CONNECT'}
      pageSubtitle={
        sectionHeaders[activeTab]?.subtitle ||
        `Session : ${cleanDisplayName(user?.full_name || '')}`
      }
    >
      {banner && (
        <ToastNotification
          type={banner.type}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {loading || !analytics ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* TAB 1: REAL DB ANALYTICS DASHBOARD */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              {!campaignPhases.team_formation_open && !campaignPhases.topic_selection_open && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[#0D6EFD] shrink-0" />
                    <span>
                      <strong>Mode Campagne Actif :</strong> Formation des groupes &amp; choix des sujets{' '}
                      <strong>clôturés</strong> · <strong>Encadrement, Soutenances &amp; Notes actifs</strong>.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => setActiveTab('allocation')}>
                      Affecter Encadrants
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setActiveTab('jury')}>
                      Créneaux &amp; Jurys
                    </Button>
                    <Button size="sm" onClick={() => setActiveTab('evaluations')}>
                      Saisir Notes PV
                    </Button>
                  </div>
                </div>
              )}
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Étudiants inscrits', value: analytics.kpis.total_students, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]' },
                  { label: 'Enseignants', value: analytics.kpis.total_professors, color: 'text-[#2C4B7C]', border: 'border-t-[#374A67]' },
                  { label: 'Projets enregistrés', value: analytics.kpis.registered_projects, color: 'text-[#0D6EFD]', border: 'border-t-[#0D6EFD]' },
                  {
                    label: 'Capacité disponible',
                    value: `${analytics.kpis.available_supervision_capacity} / ${analytics.kpis.total_supervision_capacity}`,
                    color: 'text-emerald-700',
                    border: 'border-t-emerald-600',
                  },
                  { label: 'Demandes en attente', value: analytics.kpis.pending_supervision_requests, color: 'text-amber-700', border: 'border-t-amber-500' },
                  { label: 'Demandes acceptées', value: analytics.kpis.accepted_supervision_requests, color: 'text-emerald-700', border: 'border-t-emerald-600' },
                  { label: 'Projets sans encadrant', value: analytics.kpis.projects_awaiting_supervisor, color: 'text-amber-700', border: 'border-t-amber-500' },
                  { label: 'Prêts pour soutenance', value: analytics.kpis.projects_ready_for_defense, color: 'text-[#0D6EFD]', border: 'border-t-[#2BA6E0]' },
                  { label: 'Soutenances planifiées', value: analytics.kpis.scheduled_defenses, color: 'text-emerald-700', border: 'border-t-emerald-600' },
                  {
                    label: 'Soutenances non planifiées',
                    value: analytics.kpis.unscheduled_defenses,
                    color: analytics.kpis.unscheduled_defenses > 0 ? 'text-red-700' : 'text-slate-500',
                    border: analytics.kpis.unscheduled_defenses > 0 ? 'border-t-red-500' : 'border-t-slate-300',
                  },
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`rounded-[6px] border border-[#D8DEE6] border-t-[3px] ${k.border} bg-white px-4 py-3.5 shadow-[0_1px_3px_rgba(34,50,71,0.04)] transition-shadow hover:shadow-md`}
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {k.label}
                    </div>
                    <div className={`mt-1.5 text-2xl font-extrabold tracking-tight ${k.color}`}>
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Projets par domaine">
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

                <Card title="Statuts des projets">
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

                <Card title="Charge d'encadrement (Top 15)">
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...analytics.charts.supervision_workload]
                          .sort((a, b) => b.current - a.current)
                          .slice(0, 15)}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={75} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="current" name="Encadrements actuels" fill="#374A67" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="remaining" name="Capacité libre" fill="#0D6EFD" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card title="Compétences demandées (Top 12)">
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.skill_demand}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="skill" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" name="Occurrences projets" fill="#2BA6E0" />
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
                  onClick={() =>
                    handleDownloadCsv(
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
                              {au.id === user?.id && (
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
                              {au.id !== user?.id ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleToggleAdminActive(au.id)}
                                >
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
                  <form onSubmit={handleCreateAdminUser} className="lg:col-span-5 space-y-3 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
                    <div className="text-xs font-bold text-[#2C4B7C]">
                      + Ajouter un administrateur / responsable
                    </div>
                    <input
                      required
                      minLength={3}
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Nom complet (ex. Chef Département)"
                      className="input-field text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="E-mail officiel (ex. chef.dept@univ-skikda.dz)"
                      className="input-field text-xs"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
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
              <Card
                title={`Projets PFE (${projects.length})`}
                actions={
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={handleOpenGroupsTopicsImport}>
                      <Upload className="h-3.5 w-3.5" /> Importer Excel (Groupes &amp; Sujets)
                    </Button>
                    <Button size="sm" onClick={() => setShowAdminProjectModal(true)}>
                      <Plus className="h-3.5 w-3.5" /> Ajouter Projet &amp; Groupe
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        handleDownloadCsv(
                          '/reporting/all-projects-complete.xlsx?level=ALL',
                          'etat_projets_pfe_complet_L3_M2.xlsx'
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" /> Exporter Excel
                    </Button>
                  </div>
                }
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
                      {(showAllAdminProjects ? projects : projects.slice(0, 4)).map((p) => (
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
                              {p.supervisor_id && p.status !== 'ARCHIVED' ? (
                                <Button
                                  size="sm"
                                  variant={p.defense_eligible ? 'secondary' : 'ghost'}
                                  onClick={() => handleToggleProjectDefense(p)}
                                >
                                  {p.defense_eligible ? 'Éligible ✓' : 'Rendre éligible'}
                                </Button>
                              ) : p.status === 'ARCHIVED' ? (
                                <Badge variant="navy">Archivé</Badge>
                              ) : (
                                <span className="text-slate-400">Encadrant requis</span>
                              )}
                              {p.status === 'DEFENDED' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleArchiveProject(p)}
                                >
                                  Archiver
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {projects.length > 4 && (
                  <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowAllAdminProjects((v) => !v)}
                    >
                      {showAllAdminProjects
                        ? 'Afficher moins (4 premiers)'
                        : `Voir tout (${projects.length})`}
                    </Button>
                  </div>
                )}
              </Card>

              {/* Official Team / Group Management by Department Head (hidden when empty & team phase closed) */}
              {(campaignPhases.team_formation_open || adminTeams.length > 0) && (
              <Card title={`Groupes PFE (${adminTeams.length})`}>
                {adminTeams.length === 0 ? (
                  <EmptyState
                    title="Aucun groupe formel créé pour le moment"
                    description="Les binômes et trinômes créés par les étudiants apparaîtront ici pour suivi et validation."
                  />
                ) : (
                  <>
                    <div className="space-y-3">
                      {(showAllAdminTeams ? adminTeams : adminTeams.slice(0, 4)).map((tm) => {
                      const busyIds = new Set(
                        adminTeams.flatMap((x) => (x.members || []).map((m: any) => m.student_id))
                      );
                      const freeStudents = students.filter(
                        (s) => !busyIds.has(s.id) && (s.projects_count || 0) === 0
                      );
                      return (
                        <div
                          key={tm.id}
                          className="rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 text-xs space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-sm text-[#2C4B7C]">{tm.name}</span>
                              <span className="ml-2 text-slate-500">
                                ({tm.current_size}/{tm.max_size} membres)
                              </span>
                              {tm.shared_project_title && (
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  Projet partagé : <strong>{tm.shared_project_title}</strong>
                                </div>
                              )}
                            </div>
                            <Badge variant={tm.is_full ? 'green' : 'teal'}>
                              {tm.is_full ? 'Complet' : 'Place disponible'}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {(tm.members || []).map((m: any) => (
                              <div
                                key={m.student_id}
                                className="inline-flex items-center gap-2 rounded border border-[#D8DEE6] bg-white px-2.5 py-1.5"
                              >
                                <Badge variant={m.role === 'LEADER' ? 'navy' : 'neutral'}>
                                  {m.role === 'LEADER' ? 'Chef' : 'Membre'}
                                </Badge>
                                <span className="font-semibold text-[#223247]">
                                  {cleanDisplayName(m.full_name)}
                                </span>
                                {tm.members.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleAdminRemoveMember(tm.id, m.student_id)}
                                    className="text-[11px] font-semibold text-red-600 hover:underline ml-1"
                                  >
                                    Retirer
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>

                          {!tm.is_full && freeStudents.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
                              <select
                                value={teamAddStudentByTeam[tm.id] || ''}
                                onChange={(e) =>
                                  setTeamAddStudentByTeam((prev) => ({
                                    ...prev,
                                    [tm.id]: Number(e.target.value),
                                  }))
                                }
                                className="input-field w-auto text-xs max-w-xs"
                              >
                                <option value="">Ajouter un étudiant disponible...</option>
                                {freeStudents.map((fs) => (
                                  <option key={fs.id} value={fs.id}>
                                    {cleanDisplayName(fs.full_name)} ({fs.student_number} · {fs.specialization})
                                  </option>
                                ))}
                              </select>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!teamAddStudentByTeam[tm.id]}
                                onClick={() => handleAdminAddMember(tm.id)}
                              >
                                <Plus className="h-3.5 w-3.5" /> Ajouter au groupe
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    </div>
                    {adminTeams.length > 4 && (
                      <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setShowAllAdminTeams((v) => !v)}
                        >
                          {showAllAdminTeams
                            ? 'Afficher moins (4 premiers)'
                            : `Voir tout (${adminTeams.length})`}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </Card>
              )}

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
                      {(showAllAdminRequests ? requests : requests.slice(0, 4)).map((r) => (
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
                {requests.length > 4 && (
                  <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowAllAdminRequests((v) => !v)}
                    >
                      {showAllAdminRequests
                        ? 'Afficher moins (4 premiers)'
                        : `Voir tout (${requests.length})`}
                    </Button>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* TAB 4: OR-TOOLS JURY ASSIGNMENT & DEFENSE SCHEDULING */}
          {activeTab === 'jury' && (
            <div className="space-y-5">
              {/* Control Bar + Config */}
              <Card
                title="Planification des soutenances"
                actions={
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={handleOpenGroupsTopicsImport}>
                      <Upload className="h-3.5 w-3.5" /> Importer CSV (Étudiant + Projet + Encadrant)
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleSaveJuryConfig}>
                      Enregistrer
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        handleDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')
                      }
                    >
                      <Download className="h-3.5 w-3.5" /> Exporter planning
                    </Button>
                    <Button disabled={solving} onClick={handleRunSolver}>
                      <Play className="h-4 w-4" />
                      {solving ? 'Planification...' : 'Lancer la planification'}
                    </Button>
                  </div>
                }
              >
                {(() => {
                  const eligibleCount = projects.filter((p) => p.defense_eligible).length;
                  const supervisedNotEligible = projects.filter(
                    (p) => Boolean(p.supervisor_id) && !p.defense_eligible && p.status !== 'ARCHIVED'
                  );
                  return (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#B6D4FE] bg-[#EFF6FF]/70 px-3.5 py-2.5 text-xs text-[#1E3A5F]">
                      <span>
                        <strong>{eligibleCount}</strong> projet(s) prêt(s) pour soutenance ·{' '}
                        <strong>{professors.length}</strong> enseignants (jurys sur les autres projets,{' '}
                        {excludeSup ? 'exclus de leurs propres projets' : 'sans exclusion'}) ·{' '}
                        <strong>{slots.length}</strong> créneau(x) · <strong>{rooms.length}</strong> salle(s)
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {supervisedNotEligible.length > 0 && (
                          <Button size="sm" variant="secondary" onClick={handleMarkAllSupervisedEligible}>
                            Rendre tous éligibles ({supervisedNotEligible.length})
                          </Button>
                        )}
                        {projects.length === 0 && (
                          <Button size="sm" onClick={handleOpenGroupsTopicsImport}>
                            <Upload className="h-3.5 w-3.5" /> Importer CSV maintenant
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="label-field">Évaluateurs Licence 3</label>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={licenceEvalCount}
                      onChange={(e) => setLicenceEvalCount(Number(e.target.value))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Évaluateurs Master 2</label>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={masterEvalCount}
                      onChange={(e) => setMasterEvalCount(Number(e.target.value))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Temps limite (s)</label>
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
                  title="Validation des contraintes"
                  actions={
                    <Badge variant={schedule.validation_report.is_valid ? 'green' : 'red'}>
                      {schedule.validation_report.is_valid ? 'Conforme' : 'Conflits détectés'}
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
              <Card title={`Planning des soutenances (${schedule?.scheduled_count || 0})`}>
                {!schedule || schedule.scheduled_defenses.length === 0 ? (
                  <EmptyState
                    title="Aucun planning généré pour le moment"
                    description="Cliquez sur « Lancer la planification automatique » ci-dessus pour affecter automatiquement les jurys, salles et créneaux sans conflit."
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
                              <Badge variant={(d as any).academic_level === 'L3' ? 'amber' : 'teal'}>
                                {(d as any).academic_level === 'L3' ? 'Licence 3' : 'Master 2'} ·{' '}
                                {d.jury_members.length} évaluateur(s)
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
                <Card title="Charge de jurys (Top 15)">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...schedule.workload_distribution]
                          .sort((a, b) => b.assigned_jury_count - a.assigned_jury_count)
                          .slice(0, 15)}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="full_name"
                          tick={{ fontSize: 10 }}
                          tickFormatter={(v: string) => v.replace(' [Fictif]', '')}
                          angle={-25}
                          textAnchor="end"
                          height={75}
                        />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="assigned_jury_count" name="Jurys affectés" fill="#0D7377" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="maximum_jury_capacity" name="Capacité maximale" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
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

                  <form onSubmit={handleBatchGenerateSlots} className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#2C4B7C]">
                      Génération rapide en lot
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        required
                        aria-label="Date début lot"
                        value={batchStartDate}
                        onChange={(e) => setBatchStartDate(e.target.value)}
                        className="input-field text-xs"
                      />
                      <input
                        type="date"
                        required
                        aria-label="Date fin lot"
                        value={batchEndDate}
                        onChange={(e) => setBatchEndDate(e.target.value)}
                        className="input-field text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        required
                        aria-label="Heure début"
                        value={batchDailyStart}
                        onChange={(e) => setBatchDailyStart(e.target.value)}
                        className="input-field text-xs"
                      />
                      <input
                        type="time"
                        required
                        aria-label="Heure fin"
                        value={batchDailyEnd}
                        onChange={(e) => setBatchDailyEnd(e.target.value)}
                        className="input-field text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={15}
                        max={180}
                        aria-label="Durée (min)"
                        value={batchDuration}
                        onChange={(e) => setBatchDuration(Number(e.target.value))}
                        placeholder="Durée (min)"
                        className="input-field text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        max={60}
                        aria-label="Pause (min)"
                        value={batchBreak}
                        onChange={(e) => setBatchBreak(Number(e.target.value))}
                        placeholder="Pause (min)"
                        className="input-field text-xs"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={generatingSlots} className="w-full">
                      <Calendar className="h-3.5 w-3.5" />
                      {generatingSlots ? 'Génération...' : 'Générer tous les créneaux'}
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
                <Card title="Historique des planifications">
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
                <Card title="Pondérations du Matching IA">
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
                      Enregistrer
                    </Button>
                  </form>
                </Card>

                <Card
                  title="Évaluation du moteur IA (Avancé)"
                  actions={
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowEvalBenchmark((v) => !v)}
                      >
                        {showEvalBenchmark ? 'Masquer' : 'Afficher métriques'}
                      </Button>
                      {showEvalBenchmark && (
                        <Button size="sm" variant="secondary" disabled={evalLoading} onClick={handleRunEval}>
                          {evalLoading ? 'Calcul...' : 'Évaluer'}
                        </Button>
                      )}
                    </div>
                  }
                >
                  {!showEvalBenchmark ? (
                    <p className="text-xs text-slate-500">
                      Métriques internes (Precision@3, Recall@3, NDCG@3) masquées pour alléger l&apos;interface.
                    </p>
                  ) : evalReport ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <Badge variant="navy">
                          {evalReport.dataset_size} requêtes × {evalReport.professor_corpus_size || professors.length} enseignants
                        </Badge>
                        {evalReport.semantic_backend && (
                          <Badge variant="teal">{evalReport.semantic_backend}</Badge>
                        )}
                      </div>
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
                            {Object.entries(evalReport.metrics_by_strategy)
                              .filter(([k]) => k !== 'semantic_only')
                              .map(([k, m]: [string, any]) => (
                                <tr key={k} className={k === 'combined' ? 'bg-[#EFF6FF] font-semibold' : ''}>
                                  <td className="p-2 font-mono">
                                    {k === 'combined' ? 'combined (Hybride)' : k}
                                  </td>
                                  <td className="p-2">{m['precision@3']}</td>
                                  <td className="p-2">{m['recall@3']}</td>
                                  <td className="p-2">{m['hit_rate@3']}</td>
                                  <td className="p-2">{m['ndcg@3']}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>

                      {evalReport.ablation_by_scenario && (
                        <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
                          <div className="mb-1.5 text-[11px] font-bold text-[#2C4B7C]">
                            Étude d&apos;ablation (NDCG@3 / Hit@3 selon complétude des tags)
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500">
                                  <th className="py-1 pr-2">Scénario</th>
                                  <th className="py-1 px-1.5">Structuré</th>
                                  <th className="py-1 px-1.5">TF-IDF</th>
                                  <th className="py-1 px-1.5 text-[#0D6EFD]">Hybride</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {evalReport.ablation_by_scenario.map((sc: any) => (
                                  <tr key={sc.scenario}>
                                    <td className="py-1.5 pr-2 font-medium text-slate-700">{sc.label}</td>
                                    <td className="py-1.5 px-1.5">
                                      {sc.structured_skills_only?.['ndcg@3']}{' '}
                                      <span className="text-slate-400">
                                        ({Math.round((sc.structured_skills_only?.['hit_rate@3'] || 0) * 100)}%)
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-1.5">
                                      {sc.tfidf_only?.['ndcg@3']}{' '}
                                      <span className="text-slate-400">
                                        ({Math.round((sc.tfidf_only?.['hit_rate@3'] || 0) * 100)}%)
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-1.5 font-bold text-[#0D6EFD]">
                                      {sc.combined?.['ndcg@3']}{' '}
                                      <span className="font-normal text-slate-500">
                                        ({Math.round((sc.combined?.['hit_rate@3'] || 0) * 100)}%)
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {evalReport.note && (
                        <p className="text-[11px] leading-relaxed text-slate-500">{evalReport.note}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Cliquez sur « Évaluer » pour mesurer Precision@3, Recall@3 et NDCG@3.
                    </p>
                  )}
                </Card>
              </div>

              <Card
                title="Allocation Étudiants–Encadrants"
                actions={
                  <Button disabled={allocLoading} onClick={handlePreviewGlobalAllocation}>
                    <Sparkles className="h-4 w-4" />
                    {allocLoading ? 'Analyse...' : 'Simuler l’allocation'}
                  </Button>
                }
              >
                {projects.filter((p) => !p.supervisor_id).length === 0 && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
                    <span>
                      <strong>Aucun projet en attente d&apos;encadrant</strong> ({projects.length} projet(s) au total,{' '}
                      {professors.length} enseignants disponibles). Importez vos groupes et sujets validés ou ajoutez-en un pour lancer la répartition.
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={handleOpenGroupsTopicsImport}>
                        <Upload className="h-3.5 w-3.5" /> Importer Excel (Groupes &amp; Sujets)
                      </Button>
                      <Button size="sm" onClick={() => setShowAdminProjectModal(true)}>
                        <Plus className="h-3.5 w-3.5" /> Ajouter manuellement
                      </Button>
                    </div>
                  </div>
                )}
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
                          <Button disabled={confirmingAlloc} onClick={handleConfirmGlobalAllocation}>
                            {confirmingAlloc
                              ? 'Confirmation...'
                              : `Confirmer ces ${allocPreview.suggestions.length} affectation(s)`}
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

          {/* TAB 6: EVALUATION RUBRIC & FINAL GRADE APPROVAL */}
          {activeTab === 'evaluations' && (
            <div className="space-y-5">
              <Card
                title={`Grille d'évaluation ${rubricLevel === 'L3' ? 'Licence 3' : 'Master 2'} (100%)`}
                actions={
                  <div className="inline-flex rounded-[5px] border border-[#D8DEE6] bg-[#F1F5F9] p-0.5 text-xs">
                    {(['L3', 'M2'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => handleSwitchRubricLevel(lvl)}
                        className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                          rubricLevel === lvl
                            ? 'bg-[#374A67] text-white'
                            : 'text-[#374A67] hover:bg-white'
                        }`}
                      >
                        {lvl === 'L3' ? 'Licence 3' : 'Master 2'}
                      </button>
                    ))}
                  </div>
                }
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
                title={`Évaluations & Validation (${allEvaluations.length})`}
                actions={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Exporter PV Notes
                  </Button>
                }
              >
                {allEvaluations.length === 0 ? (
                  <EmptyState
                    title="Aucune soutenance planifiée à évaluer"
                    description="Générez d'abord le planning des soutenances dans l'onglet « Jurys & Planification »."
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
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[#2C4B7C]">{ev.project_title}</span>
                                {ev.academic_level && (
                                  <Badge variant={ev.academic_level === 'L3' ? 'amber' : 'navy'}>
                                    {ev.academic_level}
                                  </Badge>
                                )}
                              </div>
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
                              <Badge
                                variant={
                                  ev.result_status === 'APPROVED'
                                    ? 'green'
                                    : ev.result_status === 'PRESIDENT_VERIFIED'
                                    ? 'teal'
                                    : statusBadgeVariant(ev.result_status)
                                }
                              >
                                {ev.result_status === 'APPROVED'
                                  ? 'Publié & Validé'
                                  : ev.result_status === 'PRESIDENT_VERIFIED'
                                  ? 'Vérifié Président ✓'
                                  : ev.result_status === 'DRAFT'
                                  ? ev.has_president
                                    ? 'Attente Président'
                                    : 'Prêt validation'
                                  : 'En attente'}
                              </Badge>
                            </td>
                            <td className="p-3 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setPvGradeModalTarget({
                                      project_id: ev.project_id,
                                      project_title: ev.project_title,
                                      current_score: ev.final_score,
                                    });
                                    setPvScore(ev.final_score !== null ? String(ev.final_score) : '14.5');
                                    setPvComments('');
                                    setPvReason('Saisie officielle du procès-verbal de soutenance');
                                    setPvAutoApprove(true);
                                  }}
                                >
                                  {ev.final_score !== null ? 'Modifier PV' : 'Saisir Note PV'}
                                </Button>
                                {ev.final_score !== null && ev.result_status !== 'APPROVED' ? (
                                  <Button size="sm" onClick={() => handleApproveResult(ev.project_id)}>
                                    Approuver &amp; Publier
                                  </Button>
                                ) : ev.result_status === 'APPROVED' ? (
                                  <span className="text-xs font-semibold text-emerald-700">Validé ✓</span>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Evaluation & Grade Audit History */}
              <Card title={`Historique des notes (${gradeAuditLogs.length})`}>
                {gradeAuditLogs.length === 0 ? (
                  <EmptyState
                    title="Aucune modification enregistrée sur les évaluations"
                    description="Chaque saisie de note par un membre du jury, modification de la grille ou publication officielle apparaîtra ici avec son auteur et son horodatage."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="univ-table-head text-white">
                          <th className="p-2.5">Date &amp; Heure</th>
                          <th className="p-2.5">Auteur</th>
                          <th className="p-2.5">Action</th>
                          <th className="p-2.5">Détails</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D8DEE6]">
                        {gradeAuditLogs.map((log, idx) => (
                          <tr key={log.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/60' : 'bg-white'}>
                            <td className="p-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                              {new Date(log.created_at).toLocaleString('fr-FR')}
                            </td>
                            <td className="p-2.5 font-semibold text-[#2C4B7C]">
                              {cleanDisplayName(log.user_name)}
                              <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                                ({log.user_role})
                              </span>
                            </td>
                            <td className="p-2.5">
                              <Badge
                                variant={
                                  log.action === 'DEFENSE_RESULT_APPROVED'
                                    ? 'green'
                                    : log.action === 'EVALUATION_RUBRIC_UPDATED'
                                    ? 'amber'
                                    : 'teal'
                                }
                              >
                                {log.action}
                              </Badge>
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-slate-600">
                              {log.details ? JSON.stringify(log.details) : '—'}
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

          {/* TAB: DOCUMENTS & DONNÉES (EXPORTS + IMPORT PREVIEW + LIBRARY/ARCHIVE) */}
          {activeTab === 'reports' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2 border-b border-[#D8DEE6] pb-3">
                {[
                  { id: 'exports', label: 'Exports' },
                  { id: 'import', label: 'Import Excel / CSV' },
                  { id: 'documents', label: `Documents & Archives (${deptDocs.length})` },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setReportsSubTab(st.id as 'exports' | 'import' | 'documents')}
                    className={`rounded-[5px] px-3.5 py-2 text-xs font-semibold transition-colors ${
                      reportsSubTab === st.id
                        ? 'bg-[#374A67] text-white shadow-sm'
                        : 'border border-[#D8DEE6] bg-white text-[#374A67] hover:bg-slate-50'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {reportsSubTab === 'exports' && (
                <Card title="Exports du département">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[#B6D4FE] bg-[#EFF6FF]/60 p-4">
                      <div>
                        <div className="font-bold text-sm text-[#2C4B7C]">
                          Projets PFE (L3 &amp; M2) + Charge enseignants
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          {projects.length} projets · {professors.length} enseignants
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={() =>
                            handleDownloadCsv(
                              '/reporting/all-projects-complete.xlsx?level=ALL',
                              'etat_projets_pfe_complet_L3_M2.xlsx'
                            )
                          }
                        >
                          <Download className="h-4 w-4" /> Tout exporter (L3 + M2)
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            handleDownloadCsv(
                              '/reporting/all-projects-complete.xlsx?level=L3',
                              'etat_projets_pfe_L3.xlsx'
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" /> Licence 3
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            handleDownloadCsv(
                              '/reporting/all-projects-complete.xlsx?level=M2',
                              'etat_projets_pfe_M2.xlsx'
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" /> Master 2
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-[#2C4B7C]">Planning des soutenances</div>
                          <div className="mt-0.5 text-xs text-slate-600">
                            Dates, salles, projets et jurys
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            handleDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')
                          }
                        >
                          <Download className="h-3.5 w-3.5" /> Télécharger
                        </Button>
                      </div>

                      <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-[#2C4B7C]">Procès-verbal des notes</div>
                          <div className="mt-0.5 text-xs text-slate-600">
                            Notes finales, mentions et validation
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            handleDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')
                          }
                        >
                          <Download className="h-3.5 w-3.5" /> Télécharger
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {reportsSubTab === 'import' && (
                <div className="space-y-5">
                  <Card title="Importer un fichier Excel ou CSV">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[200px]">
                        <label className="label-field">Type de données</label>
                        <select
                          value={importKind}
                          onChange={(e) => {
                            setImportKind(
                              e.target.value as 'students' | 'professors' | 'topics' | 'rooms' | 'groups_topics'
                            );
                            setImportPreview(null);
                          }}
                          className="input-field"
                        >
                          <option value="groups_topics">Groupes, Projets &amp; Encadrants (CSV / Excel)</option>
                          <option value="students">Étudiants (L3 / M2)</option>
                          <option value="professors">Enseignants</option>
                          <option value="topics">Sujets PFE</option>
                          <option value="rooms">Salles de soutenance</option>
                        </select>
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]">
                        <Upload className="h-3.5 w-3.5" />
                        {previewingImport ? 'Analyse...' : 'Choisir un fichier (.xlsx / .csv)'}
                        <input
                          type="file"
                          accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                          disabled={previewingImport}
                          onChange={handlePreviewImportFile}
                          className="hidden"
                        />
                      </label>

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleDownloadCsv(
                            `/reporting/templates/${importKind}.csv`,
                            `modele_import_${importKind}.csv`
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle CSV (.csv)
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleDownloadCsv(
                            `/reporting/templates/${importKind}.xlsx`,
                            `modele_import_${importKind}.xlsx`
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle Excel (.xlsx)
                      </Button>
                    </div>
                  </Card>

                  {importPreview && (
                    <Card
                      title={`Aperçu avant import — ${importPreview.filename}`}
                      actions={
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="green">Valides : {importPreview.valid_count}</Badge>
                          <Badge variant="amber">Doublons : {importPreview.duplicate_count}</Badge>
                          {importPreview.error_count > 0 && (
                            <Badge variant="red">Erreurs : {importPreview.error_count}</Badge>
                          )}
                        </div>
                      }
                    >
                      <div className="space-y-4">
                        <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="univ-table-head text-white">
                                <th className="p-2.5 w-16">Ligne</th>
                                <th className="p-2.5 w-28">État</th>
                                <th className="p-2.5">Données détectées</th>
                                <th className="p-2.5">Diagnostic</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#D8DEE6]">
                              {importPreview.rows.slice(0, 60).map((row) => (
                                <tr
                                  key={row.row_number}
                                  className={
                                    row.status === 'ERROR'
                                      ? 'bg-red-50/50'
                                      : row.status === 'DUPLICATE'
                                      ? 'bg-amber-50/50'
                                      : 'bg-white'
                                  }
                                >
                                  <td className="p-2.5 font-mono text-slate-500">#{row.row_number}</td>
                                  <td className="p-2.5">
                                    <Badge
                                      variant={
                                        row.status === 'VALID'
                                          ? 'green'
                                          : row.status === 'DUPLICATE'
                                          ? 'amber'
                                          : 'red'
                                      }
                                    >
                                      {row.status === 'VALID'
                                        ? 'Valide'
                                        : row.status === 'DUPLICATE'
                                        ? 'Doublon'
                                        : 'Erreur'}
                                    </Badge>
                                  </td>
                                  <td className="p-2.5 text-[#223247]">
                                    {importPreview.kind === 'students' && (
                                      <span>
                                        <strong>{row.normalized.full_name || '—'}</strong> ·{' '}
                                        {row.normalized.student_number || '—'} ·{' '}
                                        {row.normalized.email || '—'} · {row.normalized.specialization}
                                      </span>
                                    )}
                                    {importPreview.kind === 'professors' && (
                                      <span>
                                        <strong>{row.normalized.full_name || '—'}</strong> ·{' '}
                                        {row.normalized.email || '—'} ·{' '}
                                        {row.normalized.academic_specialization}
                                      </span>
                                    )}
                                    {importPreview.kind === 'topics' && (
                                      <span>
                                        <strong>{row.normalized.title || '—'}</strong> ·{' '}
                                        {row.normalized.domain}
                                      </span>
                                    )}
                                    {importPreview.kind === 'rooms' && (
                                      <span>
                                        <strong>{row.normalized.name || '—'}</strong> · Capacité{' '}
                                        {row.normalized.capacity} · {row.normalized.location}
                                      </span>
                                    )}
                                    {importPreview.kind === 'groups_topics' && (
                                      <span>
                                        <strong>{row.normalized.project_title || '—'}</strong> ·{' '}
                                        {row.normalized.students ||
                                          `${row.normalized.student1_name || ''}${
                                            row.normalized.student2_name ? ` & ${row.normalized.student2_name}` : ''
                                          }`}{' '}
                                        · <span className="text-slate-500">{row.normalized.domain}</span>
                                        {row.normalized.level && (
                                          <Badge variant={row.normalized.level === 'L3' ? 'amber' : 'navy'} className="ml-1.5">
                                            {row.normalized.level}
                                          </Badge>
                                        )}
                                        {(row.normalized.supervisor || row.normalized.supervisor_name || row.normalized.supervisor_email) && (
                                          <span className="ml-1.5 font-semibold text-[#0D6EFD]">
                                            · Encadrant :{' '}
                                            {row.normalized.supervisor || row.normalized.supervisor_name || row.normalized.supervisor_email}
                                          </span>
                                        )}
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-2.5 text-slate-600">{row.message}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={confirmingImport}
                            onClick={() => setImportPreview(null)}
                          >
                            Annuler
                          </Button>
                          <Button
                            disabled={confirmingImport || importPreview.valid_count === 0}
                            onClick={handleConfirmImport}
                          >
                            {confirmingImport
                              ? 'Importation...'
                              : `Confirmer l'import (${importPreview.valid_count})`}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {reportsSubTab === 'documents' && (
                <div className="space-y-5">
                  <Card title="Publier un document ou une archive">
                    <form onSubmit={handleUploadDeptDoc} className="grid gap-3 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-4">
                        <label className="label-field">Titre *</label>
                        <input
                          required
                          minLength={3}
                          value={newDocTitle}
                          onChange={(e) => setNewDocTitle(e.target.value)}
                          placeholder="Ex. Guide PFE 2026/2027"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="label-field">Catégorie</label>
                        <select
                          value={newDocCat}
                          onChange={(e) => setNewDocCat(e.target.value)}
                          className="input-field"
                        >
                          <option value="ACADEMIC_GUIDE">Guide PFE</option>
                          <option value="REGULATION">Règlement</option>
                          <option value="TEMPLATE">Modèle officiel</option>
                          <option value="DEFENSE_DOC">Soutenance</option>
                          <option value="EVALUATION_FORM">Grille / PV</option>
                          <option value="ARCHIVE">Archive académique</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="label-field">Année</label>
                        <input
                          value={newDocYear}
                          onChange={(e) => setNewDocYear(e.target.value)}
                          placeholder="2026/2027"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="label-field">Accès</label>
                        <select
                          value={newDocVis}
                          onChange={(e) =>
                            setNewDocVis(
                              e.target.value as 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY'
                            )
                          }
                          className="input-field"
                        >
                          <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                          <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                          <option value="ADMIN_ONLY">Administration uniquement</option>
                        </select>
                      </div>
                      <div className="sm:col-span-9">
                        <label className="label-field">Fichier (PDF, DOCX, XLSX, CSV) *</label>
                        <input
                          key={docInputKey}
                          type="file"
                          required
                          accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.pptx,.txt"
                          onChange={(e) => setNewDocFile(e.target.files?.[0] || null)}
                          className="input-field py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-[#EFF6FF] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#0D6EFD]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Button type="submit" disabled={uploadingDeptDoc} className="w-full">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingDeptDoc ? 'Envoi...' : 'Publier'}
                        </Button>
                      </div>
                    </form>
                  </Card>

                  <Card
                    title={`Bibliothèque & Archives (${deptDocs.filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat).length})`}
                    actions={
                      <select
                        aria-label="Filtrer par catégorie"
                        value={docFilterCat}
                        onChange={(e) => setDocFilterCat(e.target.value)}
                        className="input-field w-auto text-xs py-1.5"
                      >
                        <option value="ALL">Toutes les catégories</option>
                        <option value="ACADEMIC_GUIDE">Guide PFE</option>
                        <option value="REGULATION">Règlement</option>
                        <option value="TEMPLATE">Modèle officiel</option>
                        <option value="DEFENSE_DOC">Soutenance</option>
                        <option value="EVALUATION_FORM">Grille / PV</option>
                        <option value="ARCHIVE">Archive académique</option>
                      </select>
                    }
                  >
                    {deptDocs.filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat).length === 0 ? (
                      <EmptyState
                        title="Aucun document dans cette catégorie"
                        description="Publiez un guide, modèle ou document d'archive ci-dessus."
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="univ-table-head text-white">
                              <th className="p-2.5">Document</th>
                              <th className="p-2.5">Catégorie &amp; Année</th>
                              <th className="p-2.5">Accès</th>
                              <th className="p-2.5">Publié par</th>
                              <th className="p-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#D8DEE6]">
                            {deptDocs
                              .filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat)
                              .map((doc, idx) => (
                                <tr key={doc.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                                  <td className="p-2.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-semibold text-[#2C4B7C]">{doc.title}</span>
                                      <Badge variant="navy">v{doc.version_number}</Badge>
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {doc.file_name} · {formatBytes(doc.file_size_bytes)}
                                    </div>
                                  </td>
                                  <td className="p-2.5 whitespace-nowrap">
                                    <Badge variant="teal">{doc.category_label}</Badge>
                                    <div className="mt-1 text-[11px] text-slate-500">{doc.academic_year}</div>
                                  </td>
                                  <td className="p-2.5">
                                    <select
                                      aria-label={`Visibilité de ${doc.title}`}
                                      value={doc.visibility}
                                      onChange={(e) =>
                                        handleChangeDeptDocVis(
                                          doc.id,
                                          e.target.value as 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY'
                                        )
                                      }
                                      className="input-field py-1 text-[11px] max-w-[180px]"
                                    >
                                      <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                                      <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                                      <option value="ADMIN_ONLY">Admin uniquement</option>
                                    </select>
                                  </td>
                                  <td className="p-2.5 text-slate-600 whitespace-nowrap">
                                    <div>{doc.uploaded_by_name}</div>
                                    <div className="text-[11px] text-slate-400">
                                      {new Date(doc.created_at).toLocaleDateString('fr-FR')}
                                    </div>
                                  </td>
                                  <td className="p-2.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => downloadDepartmentDoc(doc)}
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDeleteDeptDoc(doc.id)}
                                      >
                                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                                      </Button>
                                    </div>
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
            </div>
          )}

          {/* TAB: PARAMÈTRES ACADÉMIQUES (CONFIGURATION) */}
          {activeTab === 'settings' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-12">
                <Card
                  title="Pilotage des phases actives de la campagne PFE"
                  actions={
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingPhases}
                      onClick={() =>
                        handleSavePhases({
                          team_formation_open: false,
                          topic_selection_open: false,
                          supervisor_selection_open: true,
                          defense_scheduling_open: true,
                          grading_open: true,
                        })
                      }
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Activer : Encadrants + Soutenances + Notes
                    </Button>
                  }
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {[
                      { key: 'team_formation_open' as const, label: '1. Formation des groupes' },
                      { key: 'topic_selection_open' as const, label: '2. Choix / dépôt des sujets' },
                      { key: 'supervisor_selection_open' as const, label: "3. Choix de l'encadrant" },
                      { key: 'defense_scheduling_open' as const, label: '4. Dates & Jurys' },
                      { key: 'grading_open' as const, label: '5. Saisie des notes' },
                    ].map((item) => {
                      const checked = Boolean(campaignPhases[item.key]);
                      return (
                        <label
                          key={item.key}
                          className={`flex items-center justify-between gap-2 rounded-[5px] border p-3 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                              : 'border-amber-200 bg-amber-50/70 text-amber-950'
                          }`}
                        >
                          <span className="font-semibold">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={savingPhases}
                            onChange={(e) =>
                              handleSavePhases({
                                ...campaignPhases,
                                [item.key]: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[#0D6EFD]"
                          />
                        </label>
                      );
                    })}
                  </div>
                </Card>
              </div>
              <div className="lg:col-span-8">
                <Card title="Paramètres académiques">
                  <form onSubmit={handleSaveAcademicSettings} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Année universitaire *</label>
                        <input
                          required
                          value={acadYear}
                          onChange={(e) => setAcadYear(e.target.value)}
                          placeholder="Ex. 2026/2027"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Nom du département *</label>
                        <input
                          required
                          value={deptName}
                          onChange={(e) => setDeptName(e.target.value)}
                          placeholder="Ex. Département d'Informatique"
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label-field">
                        Spécialités / Parcours ouverts (séparés par des virgules) *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={specsText}
                        onChange={(e) => setSpecsText(e.target.value)}
                        placeholder="Ex. Licence 3 — ISIL, Licence 3 — SI, Master 2 — IA, Master 2 — Sécurité"
                        className="input-field"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="label-field">Étudiants min / groupe</label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={minGroupSize}
                          onChange={(e) => setMinGroupSize(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Étudiants max / groupe</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={maxGroupSize}
                          onChange={(e) => setMaxGroupSize(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Projets max / encadrant</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={maxProjPerSup}
                          onChange={(e) => setMaxProjPerSup(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Composition officielle du jury *</label>
                        <input
                          required
                          value={juryCompText}
                          onChange={(e) => setJuryCompText(e.target.value)}
                          placeholder="PRESIDENT, EXAMINER"
                          className="input-field"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Exemples : <code>PRESIDENT, EXAMINER</code> ou{' '}
                          <code>PRESIDENT, EXAMINER, RAPPORTEUR</code>
                        </p>
                      </div>
                      <div>
                        <label className="label-field">Durée d&apos;une soutenance (minutes)</label>
                        <input
                          type="number"
                          min={15}
                          max={120}
                          step={5}
                          value={defenseDuration}
                          onChange={(e) => setDefenseDuration(Number(e.target.value))}
                          className="input-field"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Plage recommandée : 30 à 60 minutes.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 space-y-2.5">
                      <div className="text-xs font-bold text-[#2C4B7C]">
                        Politiques pédagogiques et d&apos;intégrité actives
                      </div>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameSpecTeam}
                          onChange={(e) => setSameSpecTeam(e.target.checked)}
                          className="h-4 w-4 accent-[#0D6EFD]"
                        />
                        Imposer la même spécialité et le même niveau au sein d&apos;un groupe (Binôme/Trinôme)
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={supOnlyProgress}
                          onChange={(e) => setSupOnlyProgress(e.target.checked)}
                          className="h-4 w-4 accent-[#0D6EFD]"
                        />
                        Réserver la définition du pourcentage d&apos;avancement du mémoire à l&apos;encadrant
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={adminReadonlyPed}
                          onChange={(e) => setAdminReadonlyPed(e.target.checked)}
                          className="h-4 w-4 accent-[#0D6EFD]"
                        />
                        Maintenir le responsable du département en lecture seule sur les tâches et échanges étudiant–encadrant
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={auditGrades}
                          onChange={(e) => setAuditGrades(e.target.checked)}
                          className="h-4 w-4 accent-[#0D6EFD]"
                        />
                        Journaliser obligatoirement chaque saisie, révision ou validation de note dans l&apos;Audit Log
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setActiveTab('evaluations')}
                      >
                        Configurer la grille d&apos;évaluation (100%)
                      </Button>
                      <Button type="submit" disabled={savingSettings}>
                        {savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres académiques'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              <div className="space-y-4 lg:col-span-4">
                <Card title="Résumé de la configuration active">
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <dt className="text-slate-500">Année universitaire</dt>
                      <dd className="font-bold text-[#2C4B7C]">{acadYear}</dd>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <dt className="text-slate-500">Département</dt>
                      <dd className="font-semibold text-[#223247] text-right">{deptName}</dd>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <dt className="text-slate-500">Taille des groupes</dt>
                      <dd className="font-semibold text-[#223247]">
                        {minGroupSize} à {maxGroupSize} étudiant(s)
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <dt className="text-slate-500">Max projets / encadrant</dt>
                      <dd className="font-semibold text-[#223247]">{maxProjPerSup}</dd>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <dt className="text-slate-500">Durée soutenance</dt>
                      <dd className="font-semibold text-[#223247]">{defenseDuration} min</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Critères d&apos;évaluation</dt>
                      <dd className="font-semibold text-[#0D6EFD]">
                        {rubricCriteria.length} critères (100%)
                      </dd>
                    </div>
                  </dl>
                </Card>
              </div>

              {/* Official PFE Campaign Calendar Editor (Start & End Dates per Phase & Level) */}
              <div className="lg:col-span-12">
                <Card
                  title={`Calendrier PFE — ${calendarLevel === 'L3' ? 'Licence 3' : 'Master 2'}`}
                  actions={
                    <div className="flex flex-wrap items-center gap-2">
                      {enforceDeadlines && <Badge variant="amber">Mode strict</Badge>}
                      <div className="inline-flex rounded-[5px] border border-[#D8DEE6] bg-[#F1F5F9] p-0.5 text-xs">
                        {(['L3', 'M2'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => handleSwitchCalendarLevel(lvl)}
                            className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                              calendarLevel === lvl
                                ? 'bg-[#374A67] text-white'
                                : 'text-[#374A67] hover:bg-white'
                            }`}
                          >
                            {lvl === 'L3' ? 'Licence 3' : 'Master 2'}
                          </button>
                        ))}
                      </div>
                    </div>
                  }
                >
                  <form onSubmit={handleSaveCalendar} className="space-y-4">
                    <div className="overflow-x-auto rounded-[5px] border border-[#D8DEE6]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="univ-table-head text-white">
                            <th className="p-3">Phase</th>
                            <th className="p-3 w-44">Début</th>
                            <th className="p-3 w-44">Fin</th>
                            <th className="p-3 w-36 text-center">État</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D8DEE6]">
                          {calendarPhases.map((ph, idx) => (
                            <tr key={ph.key} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                              <td className="p-3 font-semibold text-[#2C4B7C]">
                                {idx + 1}. {ph.label}
                              </td>
                              <td className="p-3">
                                <input
                                  type="date"
                                  required
                                  value={ph.start_date}
                                  onChange={(e) => {
                                    const next = [...calendarPhases];
                                    next[idx] = { ...next[idx], start_date: e.target.value };
                                    setCalendarPhases(next);
                                  }}
                                  className="input-field text-xs"
                                />
                              </td>
                              <td className="p-3">
                                <input
                                  type="date"
                                  required
                                  value={ph.end_date}
                                  onChange={(e) => {
                                    const next = [...calendarPhases];
                                    next[idx] = { ...next[idx], end_date: e.target.value };
                                    setCalendarPhases(next);
                                  }}
                                  className="input-field text-xs"
                                />
                              </td>
                              <td className="p-3 text-center">
                                <Badge
                                  variant={
                                    ph.status === 'OPEN'
                                      ? 'green'
                                      : ph.status === 'CLOSED'
                                      ? 'red'
                                      : 'teal'
                                  }
                                >
                                  {ph.status === 'OPEN'
                                    ? `Ouverte (J-${ph.days_remaining})`
                                    : ph.status === 'CLOSED'
                                    ? 'Clôturée'
                                    : `Dans ${ph.days_until_start} j`}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
                      <label className="flex items-center gap-2.5 text-xs font-medium text-[#223247] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enforceDeadlines}
                          onChange={(e) => setEnforceDeadlines(e.target.checked)}
                          className="h-4 w-4 accent-[#0D6EFD]"
                        />
                        <span>
                          <strong>Mode strict :</strong> bloquer les actions hors période
                        </span>
                      </label>
                      <Button type="submit" disabled={savingCalendar}>
                        {savingCalendar ? 'Enregistrement...' : 'Enregistrer le calendrier'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            </div>
          )}

          {/* TAB: RÈGLES & PERMISSIONS */}
          {activeTab === 'permissions' && (
            <div className="space-y-5">
              <Card title="Matrice des permissions">
                <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full border-collapse text-left text-xs">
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
                        ['Suivi du projet (7 étapes)', 'Son projet (livrables)', 'Ses projets (avancement %)', 'Tous les projets (lecture seule pédagogique)'],
                        ['Formation du jury', 'Non', 'Participation selon rôle', 'Responsable de l’affectation'],
                        ['Saisie des notes (/20)', 'Non', 'Selon son rôle dans le jury', 'Contrôle & validation (sans édition silencieuse)'],
                        ['Publication des résultats', 'Consultation après publication', 'Consultation selon rôle', 'Approbation & publication officielle'],
                      ].map(([op, st, pr, ad], idx) => (
                        <tr key={op} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/60' : 'bg-white'}>
                          <td className="p-3 font-bold text-[#2C4B7C]">{op}</td>
                          <td className="p-3 text-slate-700">{st}</td>
                          <td className="p-3 text-slate-700">{pr}</td>
                          <td className="p-3 font-medium text-[#223247]">{ad}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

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
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={verifyingAudit}
                      onClick={handleVerifyAuditIntegrity}
                    >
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
                  <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                    <table className="w-full border-collapse text-left text-xs">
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
                            <td className="p-2.5 font-semibold text-[#2C4B7C]">
                              {cleanDisplayName(log.user_name)}
                            </td>
                            <td className="p-2.5">
                              <Badge variant="navy">{log.action}</Badge>
                            </td>
                            <td className="p-2.5 text-slate-600">
                              {log.entity_type}
                              {log.entity_id ? ` #${log.entity_id}` : ''}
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
                )}
              </Card>
            </div>
          )}
        </>
      )}

      <Modal
        open={showAdminProjectModal}
        onClose={() => setShowAdminProjectModal(false)}
        title="Ajouter un Projet & Groupe validés"
      >
        {(() => {
          const busyIds = new Set(
            adminTeams.flatMap((tm) => (tm.members || []).map((m: any) => m.student_id))
          );
          const freeStudents = students.filter(
            (s) => !busyIds.has(s.id) && (s.projects_count || 0) === 0
          );
          return (
            <form onSubmit={handleCreateAdminProject} className="space-y-3.5">
              {freeStudents.length === 0 ? (
                <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
                  <p>
                    Aucun étudiant libre sans projet dans la base. Utilisez l&apos;import Excel/CSV{' '}
                    <strong>Groupes &amp; Sujets validés</strong> pour créer automatiquement les étudiants, leurs groupes et leurs sujets en un seul fichier.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setShowAdminProjectModal(false);
                      handleOpenGroupsTopicsImport();
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" /> Ouvrir l&apos;import Excel Groupes &amp; Sujets
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label-field">Étudiant 1 (Chef de groupe) *</label>
                      <select
                        required
                        value={adminProjStudent1}
                        onChange={(e) => setAdminProjStudent1(Number(e.target.value))}
                        className="input-field text-xs"
                      >
                        <option value={0}>-- Sélectionner --</option>
                        {freeStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name} ({s.student_number})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label-field">Coéquipier (facultatif)</label>
                      <select
                        value={adminProjStudent2}
                        onChange={(e) => setAdminProjStudent2(Number(e.target.value))}
                        className="input-field text-xs"
                      >
                        <option value={0}>Aucun (Monôme)</option>
                        {freeStudents
                          .filter((s) => s.id !== adminProjStudent1)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.full_name} ({s.student_number})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="label-field">Titre du sujet validé *</label>
                    <input
                      required
                      minLength={5}
                      value={adminProjTitle}
                      onChange={(e) => setAdminProjTitle(e.target.value)}
                      placeholder="Ex. Diagnostic médical par Deep Learning explicable"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Description du projet *</label>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={adminProjDesc}
                      onChange={(e) => setAdminProjDesc(e.target.value)}
                      placeholder="Contexte, objectifs et technologies..."
                      className="input-field"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label-field">Domaine (optionnel — auto IA si vide)</label>
                      <input
                        value={adminProjDomain}
                        onChange={(e) => setAdminProjDomain(e.target.value)}
                        placeholder="Ex. Intelligence Artificielle"
                        className="input-field text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">Compétences (séparées par virgules)</label>
                      <input
                        value={adminProjSkills}
                        onChange={(e) => setAdminProjSkills(e.target.value)}
                        placeholder="Python, Deep Learning, FastAPI"
                        className="input-field text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-field">Encadrant (laisser vide pour le Matching / Allocation)</label>
                    <select
                      value={adminProjSupervisorId}
                      onChange={(e) => setAdminProjSupervisorId(Number(e.target.value))}
                      className="input-field text-xs"
                    >
                      <option value={0}>Non affecté (à répartir via IA / OR-Tools)</option>
                      {professors.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.current_supervision_count}/{p.maximum_supervision_capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={() => setShowAdminProjectModal(false)}>
                      Annuler
                    </Button>
                    <Button type="submit" disabled={creatingAdminProject}>
                      {creatingAdminProject ? 'Enregistrement...' : 'Créer le projet & groupe'}
                    </Button>
                  </div>
                </>
              )}
            </form>
          );
        })()}
      </Modal>

      <Modal
        open={Boolean(pvGradeModalTarget)}
        onClose={() => setPvGradeModalTarget(null)}
        title={`Saisie / Correction Note PV — ${pvGradeModalTarget?.project_title || ''}`}
      >
        <form onSubmit={handleSavePvGrade} className="space-y-4">
          <div>
            <label className="label-field">Note finale de soutenance (/20) *</label>
            <input
              type="number"
              required
              min={0}
              max={20}
              step={0.25}
              value={pvScore}
              onChange={(e) => setPvScore(e.target.value)}
              className="input-field font-bold"
            />
          </div>
          <div>
            <label className="label-field">Observations du jury / PV</label>
            <textarea
              rows={2}
              value={pvComments}
              onChange={(e) => setPvComments(e.target.value)}
              placeholder="Appréciation générale ou remarques du procès-verbal..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Motif d&apos;audit obligatoire *</label>
            <input
              required
              minLength={3}
              value={pvReason}
              onChange={(e) => setPvReason(e.target.value)}
              className="input-field"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[#223247] cursor-pointer">
            <input
              type="checkbox"
              checked={pvAutoApprove}
              onChange={(e) => setPvAutoApprove(e.target.checked)}
              className="h-4 w-4 accent-[#0D6EFD]"
            />
            Approuver et publier immédiatement aux étudiants concernés
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPvGradeModalTarget(null)}>
              Annuler
            </Button>
            <Button type="submit" disabled={savingPvGrade}>
              {savingPvGrade ? 'Enregistrement...' : 'Enregistrer la note PV'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
};
