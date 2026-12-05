import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, Award, BookOpen, Calendar, FileSpreadsheet, FolderKanban, GraduationCap, Settings, ShieldCheck, Sparkles, Upload, UserCog, Users } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavGroup, NavItem } from '../../components/layout/AppShell';
import { AlertBanner, Button, ConfirmModal, DashboardSkeleton, Modal, ToastNotification } from '../../components/ui';
import { PfeCalendarPhase } from '../../components/CampaignCalendarCard';
import { DepartmentDocItem } from '../../components/DepartmentDocumentsCard';
import { AdminAnalytics, CampaignPhasesState, ProjectItem, ProjectTopicItem, ScheduleResponse } from '../../types';
import { cleanDisplayName } from '../../utils/format';
import {
  AnalyticsTab, PeopleTab, ProjectsTab, JuryTab,
  AllocationTab, EvaluationsTab, ReportsTab, SettingsTab, PermissionsTab,
} from './tabs';

type ReportsSubTab = 'exports' | 'import' | 'documents';
type ImportKind = 'students' | 'professors' | 'topics' | 'rooms' | 'groups_topics';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info' | 'warning'; message: string } | null>(null);

  // Data state
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [studentsTotal, setStudentsTotal] = useState(0);
  const [professors, setProfessors] = useState<any[]>([]);
  const [professorsTotal, setProfessorsTotal] = useState(0);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [adminTopics, setAdminTopics] = useState<ProjectTopicItem[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [juryConfig, setJuryConfig] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [weights, setWeights] = useState({ technical_skills: 0.45, semantic_similarity: 0.25, academic_domain: 0.2, research_interests: 0.1 });
  const [rubricCriteria, setRubricCriteria] = useState<{ key: string; label: string; weight: number }[]>([]);
  const [allEvaluations, setAllEvaluations] = useState<any[]>([]);
  const [adminTeams, setAdminTeams] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [gradeAuditLogs, setGradeAuditLogs] = useState<any[]>([]);
  const [deptDocs, setDeptDocs] = useState<DepartmentDocItem[]>([]);
  const [calendarPhases, setCalendarPhases] = useState<PfeCalendarPhase[]>([]);
  const [campaignPhases, setCampaignPhases] = useState<CampaignPhasesState>({ team_formation_open: true, topic_selection_open: true, supervisor_selection_open: true, defense_scheduling_open: true, grading_open: true });

  // People tab
  const [searchPeople, setSearchPeople] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [creatingAdminUser, setCreatingAdminUser] = useState(false);

  // Projects tab
  const [showAllAdminProjects, setShowAllAdminProjects] = useState(false);
  const [showAllAdminTeams, setShowAllAdminTeams] = useState(false);
  const [showAllAdminRequests, setShowAllAdminRequests] = useState(false);
  const [teamAddStudentByTeam, setTeamAddStudentByTeam] = useState<Record<number, number>>({});
  const [showAdminProjectModal, setShowAdminProjectModal] = useState(false);
  const [adminProjStudent1, setAdminProjStudent1] = useState<number>(0);
  const [adminProjStudent2, setAdminProjStudent2] = useState<number>(0);
  const [adminProjTitle, setAdminProjTitle] = useState('');
  const [adminProjDesc, setAdminProjDesc] = useState('');
  const [adminProjDomain, setAdminProjDomain] = useState('');
  const [adminProjSkills, setAdminProjSkills] = useState('');
  const [adminProjSupervisorId, setAdminProjSupervisorId] = useState<number>(0);
  const [creatingAdminProject, setCreatingAdminProject] = useState(false);
  const [adminProjectModalError, setAdminProjectModalError] = useState<string | null>(null);
  const [pvGradeModalError, setPvGradeModalError] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);

  // Confirm dialog for destructive & publishing operations
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Modal: Edit Professor Capacity
  const [capModalProf, setCapModalProf] = useState<any | null>(null);
  const [capMaxSup, setCapMaxSup] = useState(4);
  const [capMaxJury, setCapMaxJury] = useState(6);
  const [capAvail, setCapAvail] = useState(true);
  const [capJuryElig, setCapJuryElig] = useState(true);
  const [savingCap, setSavingCap] = useState(false);
  const [capModalError, setCapModalError] = useState<string | null>(null);

  // Modal: Create / Edit Student
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [stuFullName, setStuFullName] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuNumber, setStuNumber] = useState('');
  const [stuSpec, setStuSpec] = useState('');
  const [stuCustomSpec, setStuCustomSpec] = useState('');
  const [stuAcadYear, setStuAcadYear] = useState('2026/2027');
  const [stuSkills, setStuSkills] = useState('');
  const [stuPassword, setStuPassword] = useState('');
  const [stuActive, setStuActive] = useState(true);
  const [savingStudent, setSavingStudent] = useState(false);
  const [studentModalError, setStudentModalError] = useState<string | null>(null);

  // Modal: Create / Edit Professor
  const [profModalOpen, setProfModalOpen] = useState(false);
  const [editingProf, setEditingProf] = useState<any | null>(null);
  const [profFullName, setProfFullName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profGrade, setProfGrade] = useState('MCA');
  const [profSpec, setProfSpec] = useState('');
  const [profDomains, setProfDomains] = useState('');
  const [profSkills, setProfSkills] = useState('');
  const [profMaxSup, setProfMaxSup] = useState(4);
  const [profMaxJury, setProfMaxJury] = useState(6);
  const [profAvail, setProfAvail] = useState(true);
  const [profJuryElig, setProfJuryElig] = useState(true);
  const [profActive, setProfActive] = useState(true);
  const [profPassword, setProfPassword] = useState('');
  const [savingProf, setSavingProf] = useState(false);
  const [profModalError, setProfModalError] = useState<string | null>(null);

  // Modal: Edit Project
  const [editProjectTarget, setEditProjectTarget] = useState<ProjectItem | null>(null);
  const [editProjTitle, setEditProjTitle] = useState('');
  const [editProjDesc, setEditProjDesc] = useState('');
  const [editProjDomain, setEditProjDomain] = useState('');
  const [editProjSubdomain, setEditProjSubdomain] = useState('');
  const [editProjSkills, setEditProjSkills] = useState('');
  const [editProjTechs, setEditProjTechs] = useState('');
  const [editProjResearch, setEditProjResearch] = useState('');
  const [editProjVis, setEditProjVis] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [savingEditProj, setSavingEditProj] = useState(false);
  const [editProjError, setEditProjError] = useState<string | null>(null);

  // Modal: Edit Topic
  const [editTopicTarget, setEditTopicTarget] = useState<ProjectTopicItem | null>(null);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicDesc, setEditTopicDesc] = useState('');
  const [editTopicDomain, setEditTopicDomain] = useState('');
  const [editTopicSkills, setEditTopicSkills] = useState('');
  const [editTopicTechs, setEditTopicTechs] = useState('');
  const [editTopicStatus, setEditTopicStatus] = useState<'OPEN' | 'FILLED' | 'CLOSED'>('OPEN');
  const [editTopicCap, setEditTopicCap] = useState(2);
  const [savingEditTopic, setSavingEditTopic] = useState(false);
  const [editTopicError, setEditTopicError] = useState<string | null>(null);

  // Modal: Manual Jury & Defense Schedule Override
  const [editDefenseTarget, setEditDefenseTarget] = useState<any | null>(null);
  const [editDefRoomId, setEditDefRoomId] = useState(0);
  const [editDefSlotId, setEditDefSlotId] = useState(0);
  const [editDefMembers, setEditDefMembers] = useState<{ professor_id: number; role: string }[]>([]);
  const [savingEditDef, setSavingEditDef] = useState(false);
  const [editDefError, setEditDefError] = useState<string | null>(null);

  const rubricLevelRef = useRef<'M2' | 'L3'>('M2');
  const calendarLevelRef = useRef<'M2' | 'L3'>('M2');

  // Jury tab
  const [solving, setSolving] = useState(false);
  const [lastSolveResult, setLastSolveResult] = useState<any | null>(null);
  const [rolesInput, setRolesInput] = useState('PRESIDENT, EXAMINER');
  const [licenceEvalCount, setLicenceEvalCount] = useState<number>(1);
  const [masterEvalCount, setMasterEvalCount] = useState<number>(2);
  const [maxDefensesPerRoomSlot, setMaxDefensesPerRoomSlot] = useState<number>(1);
  const [excludeSup, setExcludeSup] = useState(true);
  const [timeLimitSec, setTimeLimitSec] = useState(15);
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
  const [batchStartDate, setBatchStartDate] = useState('2027-06-15');
  const [batchEndDate, setBatchEndDate] = useState('2027-06-19');
  const [batchDailyStart, setBatchDailyStart] = useState('09:00');
  const [batchDailyEnd, setBatchDailyEnd] = useState('16:00');
  const [batchDuration, setBatchDuration] = useState(45);
  const [batchBreak, setBatchBreak] = useState(15);
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // Allocation tab
  const [allocPreview, setAllocPreview] = useState<any | null>(null);
  const [allocLoading, setAllocLoading] = useState(false);
  const [confirmingAlloc, setConfirmingAlloc] = useState(false);
  const [evalReport, setEvalReport] = useState<any | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [showEvalBenchmark, setShowEvalBenchmark] = useState(false);

  // Evaluations tab
  const [rubricLevel, setRubricLevel] = useState<'M2' | 'L3'>('M2');
  const [pvGradeModalTarget, setPvGradeModalTarget] = useState<{ project_id: number; project_title: string; current_score: number | null } | null>(null);
  const [pvScore, setPvScore] = useState('14.5');
  const [pvComments, setPvComments] = useState('');
  const [pvReason, setPvReason] = useState('Saisie officielle du procès-verbal de soutenance');
  const [pvAutoApprove, setPvAutoApprove] = useState(true);
  const [savingPvGrade, setSavingPvGrade] = useState(false);

  // Reports tab
  const [reportsSubTab, setReportsSubTab] = useState<ReportsSubTab>('exports');
  const [importKind, setImportKind] = useState<ImportKind>('groups_topics');
  const [importPreview, setImportPreview] = useState<any | null>(null);
  const [previewingImport, setPreviewingImport] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [docFilterCat, setDocFilterCat] = useState('ALL');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCat, setNewDocCat] = useState('ACADEMIC_GUIDE');
  const [newDocYear, setNewDocYear] = useState('2026/2027');
  const [newDocVis, setNewDocVis] = useState<'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY'>('ALL_USERS');
  const [newDocFile, setNewDocFile] = useState<File | null>(null);
  const [docInputKey, setDocInputKey] = useState(0);
  const [uploadingDeptDoc, setUploadingDeptDoc] = useState(false);

  // Settings tab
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
  const [calendarLevel, setCalendarLevel] = useState<'M2' | 'L3'>('M2');
  const [enforceDeadlines, setEnforceDeadlines] = useState(false);
  const [savingCalendar, setSavingCalendar] = useState(false);
  const [savingPhases, setSavingPhases] = useState(false);

  // Permissions tab
  const [auditIntegrity, setAuditIntegrity] = useState<{ is_valid: boolean; total_entries: number; verified_entries: number; message: string } | null>(null);
  const [verifyingAudit, setVerifyingAudit] = useState(false);

  // ─── Data loading ────────────────────────────────────────────────────────────

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [
        anRes, stRes, prRes, pjRes, tpRes, rqRes, rmRes, slRes, cfRes,
        scRes, jcRes, jbRes, wtRes, rubRes, evAllRes, acadRes,
        auditRes, gradeAuditRes, teamsRes, calRes, docsRes, phasesRes, adminsRes,
      ] = await Promise.all([
        api.get<AdminAnalytics>('/analytics/admin-dashboard'),
        api.get('/users/students?limit=500'),
        api.get('/users/professors?limit=500'),
        api.get<ProjectItem[]>('/projects'),
        api.get<ProjectTopicItem[]>('/topics?only_open=false'),
        api.get('/supervision-requests'),
        api.get('/scheduling/rooms'),
        api.get('/scheduling/slots'),
        api.get('/scheduling/conflicts'),
        api.get<ScheduleResponse>('/jury/schedule'),
        api.get('/jury/config'),
        api.get('/jury/jobs'),
        api.get('/matching/weights'),
        api.get(`/evaluations/rubric?level=${rubricLevelRef.current}`),
        api.get('/evaluations/all'),
        api.get('/analytics/academic-settings'),
        api.get('/analytics/audit-logs?limit=60'),
        api.get('/analytics/audit-logs?limit=40&category=grades'),
        api.get('/teams/admin/all'),
        api.get(`/analytics/calendar?level=${calendarLevelRef.current}`),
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
      const firstStudentPage = stRes.data.items || [];
      const totalStudentsCount = Number(stRes.data.total ?? firstStudentPage.length);
      let allStudents = firstStudentPage;
      if (totalStudentsCount > firstStudentPage.length) {
        const extraRequests: Promise<any>[] = [];
        for (let offset = firstStudentPage.length; offset < totalStudentsCount; offset += 500) {
          extraRequests.push(api.get(`/users/students?limit=500&offset=${offset}`));
        }
        const extraPages = await Promise.all(extraRequests);
        allStudents = [
          ...firstStudentPage,
          ...extraPages.flatMap((res) => res.data?.items || []),
        ];
      }
      setStudents(allStudents);
      setStudentsTotal(totalStudentsCount);
      setProfessors(prRes.data.items || []);
      setProfessorsTotal(Number(prRes.data.total ?? (prRes.data.items || []).length));
      setProjects(pjRes.data);
      setAdminTopics(tpRes.data || []);
      setRequests(rqRes.data);
      setRooms(rmRes.data);
      setSlots(slRes.data);
      setConflicts(cfRes.data);
      setSchedule(scRes.data);
      setJuryConfig(jcRes.data);
      setRolesInput((jcRes.data.required_roles || ['PRESIDENT', 'EXAMINER']).join(', '));
      setLicenceEvalCount(Number(jcRes.data.licence_evaluators_count ?? 1));
      setMasterEvalCount(Number(jcRes.data.master_evaluators_count ?? 2));
      setMaxDefensesPerRoomSlot(Math.max(1, Math.min(3, Number(jcRes.data.max_defenses_per_room_slot ?? 1))));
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

  useEffect(() => { loadAll(); }, [loadAll]);

  // ─── Handlers ────────────────────────────────────────────────────────────────

  const handleSaveJuryConfig = async () => {
    const roles = rolesInput.split(',').map((r) => r.trim().toUpperCase()).filter(Boolean);
    try {
      await api.put('/jury/config', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: Math.max(1, Math.min(4, licenceEvalCount)),
        master_evaluators_count: Math.max(1, Math.min(4, masterEvalCount)),
        max_defenses_per_room_slot: Math.max(1, Math.min(3, maxDefensesPerRoomSlot)),
        exclude_supervisor: excludeSup,
        check_supervisor_slot_conflict: juryConfig?.check_supervisor_slot_conflict ?? true,
        enforce_department_match: juryConfig?.enforce_department_match ?? false,
        default_time_limit_seconds: timeLimitSec,
        weight_compatibility: juryConfig?.weight_compatibility ?? 100,
        weight_workload_balance: juryConfig?.weight_workload_balance ?? 40,
        weight_slot_compactness: juryConfig?.weight_slot_compactness ?? 5,
      });
      setBanner({
        type: 'success',
        message: `Configuration enregistrée : L3 = ${licenceEvalCount}, M2 = ${masterEvalCount} évaluateur(s), max ${maxDefensesPerRoomSlot} soutenance(s)/salle.`,
      });
      await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleRunSolver = async (persist = false) => {
    const roles = rolesInput.split(',').map((r) => r.trim().toUpperCase()).filter(Boolean);
    setSolving(true); setBanner(null);
    try {
      await api.put('/jury/config', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: licenceEvalCount,
        master_evaluators_count: masterEvalCount,
        max_defenses_per_room_slot: maxDefensesPerRoomSlot,
        exclude_supervisor: excludeSup,
        check_supervisor_slot_conflict: juryConfig?.check_supervisor_slot_conflict ?? true,
        enforce_department_match: juryConfig?.enforce_department_match ?? false,
        default_time_limit_seconds: timeLimitSec,
        weight_compatibility: juryConfig?.weight_compatibility ?? 100,
        weight_workload_balance: juryConfig?.weight_workload_balance ?? 40,
        weight_slot_compactness: juryConfig?.weight_slot_compactness ?? 5,
      });
      const res = await api.post('/jury/optimize', {
        required_roles: roles.length > 0 ? roles : ['PRESIDENT', 'EXAMINER'],
        licence_evaluators_count: licenceEvalCount,
        master_evaluators_count: masterEvalCount,
        max_defenses_per_room_slot: maxDefensesPerRoomSlot,
        exclude_supervisor: excludeSup,
        time_limit_seconds: timeLimitSec,
        persist,
        run_async: false,
      });
      const result = { ...res.data.result, is_preview: !persist };
      setLastSolveResult(result);
      if (result.solver_status === 'OPTIMAL' || result.solver_status === 'FEASIBLE') {
        setBanner({
          type: 'success',
          message: persist
            ? `Planning publié (${result.solver_status}) en ${result.execution_time_seconds}s : ${result.scheduled_count} soutenance(s) enregistrée(s).`
            : `Simulation prête (${result.solver_status}) en ${result.execution_time_seconds}s : ${result.scheduled_count} soutenance(s). Vérifiez puis cliquez sur « Publier le planning ».`,
        });
      } else {
        setBanner({ type: 'warning', message: `Planification : ${result.solver_status}. Consultez le diagnostic.` });
      }
      await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSolving(false); }
  };

  const askConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    onConfirm: () => Promise<void>,
    variant: 'danger' | 'primary' = 'danger'
  ) => {
    setConfirmState({ title, message, confirmLabel, variant, onConfirm });
  };

  const runConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleToggleRoom = async (roomId: number) => {
    try { await api.patch(`/scheduling/rooms/${roomId}/toggle`); setBanner({ type: 'info', message: 'Statut de la salle mis à jour.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleDeleteRoom = (roomId: number) => {
    askConfirm(
      'Supprimer cette salle',
      'Voulez-vous vraiment supprimer cette salle de soutenance ? Cette action est irréversible.',
      'Supprimer la salle',
      async () => {
        try { await api.delete(`/scheduling/rooms/${roomId}`); setBanner({ type: 'info', message: 'Salle supprimée.' }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleDeleteSlot = (slotId: number) => {
    askConfirm(
      'Supprimer ce créneau',
      'Voulez-vous vraiment supprimer ce créneau horaire ? Cette action est irréversible.',
      'Supprimer le créneau',
      async () => {
        try { await api.delete(`/scheduling/slots/${slotId}`); setBanner({ type: 'info', message: 'Créneau supprimé.' }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/scheduling/rooms', { name: newRoomName, capacity: Number(newRoomCap), location: newRoomLoc }); setNewRoomName(''); setBanner({ type: 'success', message: 'Salle ajoutée.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/scheduling/slots', { date: newSlotDate, start_time: `${newSlotStart}:00`, end_time: `${newSlotEnd}:00`, label: newSlotLabel }); setBanner({ type: 'success', message: 'Créneau ajouté.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleBatchGenerateSlots = async (e: React.FormEvent) => {
    e.preventDefault(); setGeneratingSlots(true);
    try { const res = await api.post('/scheduling/slots/generate', { start_date: batchStartDate, end_date: batchEndDate, daily_start_time: `${batchDailyStart}:00`, daily_end_time: `${batchDailyEnd}:00`, slot_duration_minutes: Number(batchDuration), break_minutes: Number(batchBreak) }); setBanner({ type: 'success', message: `${res.data.created_count} créneau(x) généré(s).` }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setGeneratingSlots(false); }
  };

  const handleAddConflict = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/scheduling/conflicts', { project_id: Number(conflictProjId), professor_id: Number(conflictProfId), reason: conflictReason }); setConflictReason(''); setBanner({ type: 'success', message: "Restriction de conflit ajoutée." }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleDeleteConflict = (id: number) => {
    askConfirm(
      'Supprimer cette restriction',
      "Voulez-vous vraiment supprimer cette restriction de conflit d'intérêt ?",
      'Supprimer',
      async () => {
        try { await api.delete(`/scheduling/conflicts/${id}`); setBanner({ type: 'info', message: "Restriction supprimée." }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleOpenEditDefense = (d: any) => {
    setEditDefenseTarget(d);
    setEditDefRoomId(Number(d.room_id || rooms[0]?.id || 0));
    setEditDefSlotId(Number(d.slot_id || slots[0]?.id || 0));
    setEditDefMembers(
      (d.jury_members || []).map((m: any) => ({
        professor_id: Number(m.professor_id),
        role: String(m.role || 'EXAMINER'),
      }))
    );
    setEditDefError(null);
  };

  const handleSaveEditDefense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDefenseTarget) return;
    setSavingEditDef(true);
    setEditDefError(null);
    try {
      await api.put(`/jury/projects/${editDefenseTarget.project_id}`, {
        room_id: Number(editDefRoomId),
        defense_slot_id: Number(editDefSlotId),
        jury_members: editDefMembers.map((m) => ({ professor_id: Number(m.professor_id), role: m.role })),
      });
      setEditDefenseTarget(null);
      setBanner({ type: 'success', message: `Jury et créneau mis à jour pour « ${editDefenseTarget.project_title} ».` });
      await loadAll(true);
    } catch (err) {
      setEditDefError(extractErrorMessage(err));
    } finally {
      setSavingEditDef(false);
    }
  };

  const handleMarkAllSupervisedEligible = async () => {
    try { const res = await api.post('/projects/admin/mark-supervised-defense-eligible'); setBanner({ type: 'success', message: `${res.data.updated_count} projet(s) marqué(s) éligibles.` }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleToggleProjectDefense = async (p: ProjectItem) => {
    try { const next = !p.defense_eligible; await api.patch(`/projects/${p.id}/status`, { status: next ? 'READY_FOR_DEFENSE' : 'IN_PROGRESS', defense_eligible: next }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleArchiveProject = (p: ProjectItem) => {
    askConfirm(
      'Archiver le projet PFE',
      `Voulez-vous archiver définitivement « ${p.title} » ?`,
      'Archiver',
      async () => {
        try { await api.post(`/projects/${p.id}/archive`); setBanner({ type: 'success', message: `Projet « ${p.title} » archivé.` }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      },
      'primary'
    );
  };

  const handleOpenEditProject = (p: ProjectItem) => {
    setEditProjectTarget(p);
    setEditProjTitle(p.title || '');
    setEditProjDesc(p.description || '');
    setEditProjDomain(p.domain || '');
    setEditProjSubdomain(p.subdomain || '');
    setEditProjSkills((p.extracted_skills || []).join(', '));
    setEditProjTechs((p.preferred_technologies || []).join(', '));
    setEditProjResearch((p.research_interests || []).join(', '));
    setEditProjVis(p.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC');
    setEditProjError(null);
  };

  const handleSaveEditProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProjectTarget) return;
    setSavingEditProj(true);
    setEditProjError(null);
    const csv = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      await api.put(`/projects/${editProjectTarget.id}`, {
        title: editProjTitle.trim(),
        description: editProjDesc.trim(),
        domain: editProjDomain.trim(),
        subdomain: editProjSubdomain.trim() || null,
        extracted_skills: csv(editProjSkills),
        preferred_technologies: csv(editProjTechs),
        research_interests: csv(editProjResearch),
        visibility: editProjVis,
      });
      setEditProjectTarget(null);
      setBanner({ type: 'success', message: 'Projet PFE mis à jour.' });
      await loadAll(true);
    } catch (err) {
      setEditProjError(extractErrorMessage(err));
    } finally {
      setSavingEditProj(false);
    }
  };

  const handleOpenEditTopic = (tp: ProjectTopicItem) => {
    setEditTopicTarget(tp);
    setEditTopicTitle(tp.title || '');
    setEditTopicDesc(tp.description || '');
    setEditTopicDomain(tp.domain || '');
    setEditTopicSkills((tp.required_skills || []).join(', '));
    setEditTopicTechs((tp.required_technologies || []).join(', '));
    setEditTopicStatus((tp.status as 'OPEN' | 'FILLED' | 'CLOSED') || 'OPEN');
    setEditTopicCap(Number(tp.available_capacity ?? 1));
    setEditTopicError(null);
  };

  const handleSaveEditTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTopicTarget) return;
    setSavingEditTopic(true);
    setEditTopicError(null);
    const csv = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      await api.put(`/topics/${editTopicTarget.id}`, {
        title: editTopicTitle.trim(),
        description: editTopicDesc.trim(),
        domain: editTopicDomain.trim(),
        required_skills: csv(editTopicSkills),
        required_technologies: csv(editTopicTechs),
        status: editTopicStatus,
        available_capacity: Number(editTopicCap),
      });
      setEditTopicTarget(null);
      setBanner({ type: 'success', message: 'Sujet PFE mis à jour.' });
      await loadAll(true);
    } catch (err) {
      setEditTopicError(extractErrorMessage(err));
    } finally {
      setSavingEditTopic(false);
    }
  };

  const handleDeleteTopic = (tp: ProjectTopicItem) => {
    askConfirm(
      'Supprimer ce sujet PFE',
      `Voulez-vous vraiment supprimer le sujet « ${tp.title} » du catalogue ?`,
      'Supprimer le sujet',
      async () => {
        try { await api.delete(`/topics/${tp.id}`); setBanner({ type: 'info', message: `Sujet « ${tp.title} » supprimé.` }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleAdminRemoveMember = (teamId: number, studentId: number) => {
    askConfirm(
      'Retirer un membre du groupe',
      'Voulez-vous retirer cet étudiant du groupe PFE ?',
      'Retirer',
      async () => {
        try { await api.delete(`/teams/admin/${teamId}/members/${studentId}`); setBanner({ type: 'info', message: 'Membre retiré du groupe.' }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleAdminAddMember = async (teamId: number) => {
    const sid = teamAddStudentByTeam[teamId];
    if (!sid) return;
    try { await api.post(`/teams/admin/${teamId}/members`, { student_id: sid, reason: 'Affectation validée par le responsable du département' }); setTeamAddStudentByTeam((prev) => ({ ...prev, [teamId]: 0 })); setBanner({ type: 'success', message: 'Étudiant ajouté au groupe.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleCreateAdminProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminProjectModalError(null);
    if (!adminProjStudent1) { setAdminProjectModalError('Veuillez sélectionner au moins un étudiant.'); return; }
    const studentIds = adminProjStudent2 && adminProjStudent2 !== adminProjStudent1 ? [adminProjStudent1, adminProjStudent2] : [adminProjStudent1];
    setCreatingAdminProject(true);
    try {
      await api.post('/projects/admin', { student_ids: studentIds, title: adminProjTitle.trim(), description: adminProjDesc.trim(), domain: adminProjDomain.trim() || null, extracted_skills: adminProjSkills.split(',').map((s) => s.trim()).filter(Boolean), supervisor_id: adminProjSupervisorId > 0 ? adminProjSupervisorId : null });
      setShowAdminProjectModal(false); setAdminProjectModalError(null); setAdminProjTitle(''); setAdminProjDesc(''); setAdminProjDomain(''); setAdminProjSkills(''); setAdminProjStudent1(0); setAdminProjStudent2(0); setAdminProjSupervisorId(0);
      setBanner({ type: 'success', message: 'Projet & groupe enregistrés.' }); await loadAll(true);
    } catch (err) { setAdminProjectModalError(extractErrorMessage(err)); }
    finally { setCreatingAdminProject(false); }
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    try { const res = await api.put('/matching/weights', weights); setWeights(res.data); setBanner({ type: 'success', message: 'Pondérations IA mises à jour.' }); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleRunEval = async () => {
    setEvalLoading(true);
    try { const res = await api.get('/matching/evaluate?k=3'); setEvalReport(res.data); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setEvalLoading(false); }
  };

  const handlePreviewGlobalAllocation = async () => {
    setAllocLoading(true);
    try { const res = await api.post('/optimization/global-allocation/preview'); setAllocPreview(res.data); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setAllocLoading(false); }
  };

  const handleConfirmGlobalAllocation = async () => {
    if (!allocPreview?.suggestions?.length) return;
    setConfirmingAlloc(true);
    try {
      const assignments = allocPreview.suggestions.map((s: any) => ({ project_id: s.project_id, professor_id: s.suggested_professor_id }));
      const res = await api.post('/optimization/global-allocation/confirm', { assignments });
      const skippedCount = Array.isArray(res.data?.skipped) ? res.data.skipped.length : 0;
      const skippedHint = skippedCount > 0 ? ` (${skippedCount} ignorée(s) : ${res.data.skipped[0]?.reason || 'contrainte métier'})` : '';
      setBanner({ type: skippedCount > 0 && res.data.confirmed_count === 0 ? 'warning' : 'success', message: `${res.data.confirmed_count} affectation(s) confirmée(s)${skippedHint}.` }); setAllocPreview(null); await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setConfirmingAlloc(false); }
  };

  const handleSwitchRubricLevel = async (lvl: 'M2' | 'L3') => {
    rubricLevelRef.current = lvl;
    setRubricLevel(lvl);
    try { const res = await api.get(`/evaluations/rubric?level=${lvl}`); setRubricCriteria(res.data?.criteria || []); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleSaveRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalWeight = rubricCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    if (totalWeight !== 100) { setBanner({ type: 'error', message: `La somme doit être 100% (actuellement ${totalWeight}%).` }); return; }
    try { const res = await api.put('/evaluations/rubric', { level: rubricLevel, criteria: rubricCriteria }); setRubricCriteria(res.data.criteria); setBanner({ type: 'success', message: `Grille ${rubricLevel} mise à jour.` }); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleApproveResult = (projectId: number) => {
    askConfirm(
      'Approuver et publier la note',
      'La note officielle sera immédiatement publiée et notifiée aux étudiants concernés.',
      'Approuver & Publier',
      async () => {
        try { const res = await api.post(`/evaluations/projects/${projectId}/approve`); setBanner({ type: 'success', message: `Résultat approuvé : ${res.data.final_score.toFixed(2)}/20 (${res.data.mention}).` }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      },
      'primary'
    );
  };

  const handleApproveAllResults = () => {
    const pendingCount = allEvaluations.filter((e) => e.final_score !== null && e.result_status !== 'APPROVED').length;
    askConfirm(
      `Approuver toutes les notes (${pendingCount})`,
      `Voulez-vous approuver et publier officiellement les ${pendingCount} résultat(s) en attente aux étudiants ?`,
      'Approuver tout',
      async () => {
        setApprovingAll(true);
        try {
          const res = await api.post('/evaluations/approve-all');
          setBanner({ type: 'success', message: `${res.data.approved_count} résultat(s) approuvé(s) et publié(s).` });
          await loadAll(true);
        } catch (err) {
          setBanner({ type: 'error', message: extractErrorMessage(err) });
        } finally {
          setApprovingAll(false);
        }
      },
      'primary'
    );
  };

  const handleSavePvGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pvGradeModalTarget) return;
    setSavingPvGrade(true);
    setPvGradeModalError(null);
    try { const res = await api.post(`/evaluations/projects/${pvGradeModalTarget.project_id}/admin-record`, { direct_final_score: Number(pvScore), comments: pvComments.trim(), reason: pvReason.trim(), auto_approve: pvAutoApprove }); setBanner({ type: 'success', message: `Note PV enregistrée : ${res.data.final_score.toFixed(2)}/20 (${res.data.mention}).` }); setPvGradeModalTarget(null); setPvGradeModalError(null); await loadAll(true); }
    catch (err) { setPvGradeModalError(extractErrorMessage(err)); }
    finally { setSavingPvGrade(false); }
  };

  const handleVerifyAuditIntegrity = async () => {
    setVerifyingAudit(true);
    try { const res = await api.get('/analytics/audit-logs/verify'); setAuditIntegrity(res.data); setBanner({ type: res.data.is_valid ? 'success' : 'error', message: res.data.message }); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setVerifyingAudit(false); }
  };

  const handleSaveAcademicSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const specs = specsText.split(',').map((s) => s.trim()).filter(Boolean);
    const juryRoles = juryCompText.split(',').map((r) => r.trim().toUpperCase()).filter(Boolean);
    if (!specs.length) { setBanner({ type: 'error', message: 'Veuillez renseigner au moins une spécialité.' }); return; }
    if (!juryRoles.length) { setBanner({ type: 'error', message: 'Veuillez renseigner au moins un rôle de jury.' }); return; }
    setSavingSettings(true);
    try { await api.put('/analytics/academic-settings', { academic_year: acadYear.trim(), department_name: deptName.trim(), specializations: specs, min_students_per_group: Number(minGroupSize), max_students_per_group: Number(maxGroupSize), max_projects_per_supervisor: Number(maxProjPerSup), jury_composition: juryRoles, defense_duration_minutes: Number(defenseDuration), enforce_same_specialization_team: sameSpecTeam, supervisor_only_milestone_progress: supOnlyProgress, admin_pedagogical_readonly: adminReadonlyPed, require_audit_log_for_grades: auditGrades }); setBanner({ type: 'success', message: 'Paramètres académiques enregistrés.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSavingSettings(false); }
  };

  const handleSavePhases = async (nextPhases: CampaignPhasesState) => {
    setSavingPhases(true);
    try { const res = await api.put<CampaignPhasesState>('/analytics/phases', { team_formation_open: nextPhases.team_formation_open, topic_selection_open: nextPhases.topic_selection_open, supervisor_selection_open: nextPhases.supervisor_selection_open, defense_scheduling_open: nextPhases.defense_scheduling_open, grading_open: nextPhases.grading_open }); setCampaignPhases(res.data); setBanner({ type: 'success', message: 'Phases actives mises à jour.' }); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSavingPhases(false); }
  };

  const handleSwitchCalendarLevel = async (lvl: 'M2' | 'L3') => {
    calendarLevelRef.current = lvl;
    setCalendarLevel(lvl);
    try { const res = await api.get(`/analytics/calendar?level=${lvl}`); setCalendarPhases(res.data?.phases || []); setEnforceDeadlines(Boolean(res.data?.enforce_deadlines)); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleSaveCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const ph of calendarPhases) {
      if (ph.label.trim().length < 3) {
        setBanner({ type: 'error', message: 'Chaque phase doit contenir un titre d’au moins 3 caractères.' });
        return;
      }
      if (ph.end_date < ph.start_date) {
        setBanner({ type: 'error', message: `Date de fin avant début pour « ${ph.label} ».` });
        return;
      }
    }
    setSavingCalendar(true);
    try { const res = await api.put('/analytics/calendar', { level: calendarLevel, enforce_deadlines: enforceDeadlines, phases: calendarPhases.map((p) => ({ key: p.key, label: p.label, start_date: p.start_date, end_date: p.end_date, description: p.description || '' })) }); setCalendarPhases(res.data?.phases || []); setEnforceDeadlines(Boolean(res.data?.enforce_deadlines)); setBanner({ type: 'success', message: `Calendrier ${calendarLevel} enregistré.` }); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSavingCalendar(false); }
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault(); setCreatingAdminUser(true);
    try { await api.post('/users/admins', { full_name: newAdminName.trim(), email: newAdminEmail.trim(), password: newAdminPassword }); setNewAdminName(''); setNewAdminEmail(''); setNewAdminPassword(''); setBanner({ type: 'success', message: 'Compte administrateur créé.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setCreatingAdminUser(false); }
  };

  const handleToggleAdminActive = (adminId: number) => {
    askConfirm(
      'Modifier le statut du compte administrateur',
      'Voulez-vous activer ou désactiver ce compte administrateur ?',
      'Confirmer',
      async () => {
        try { await api.patch(`/users/admins/${adminId}/toggle-active`); setBanner({ type: 'info', message: 'Statut mis à jour.' }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      },
      'primary'
    );
  };

  const handleOpenEditProfCapacity = (prof: any) => {
    setCapModalProf(prof);
    setCapMaxSup(Number(prof.maximum_supervision_capacity ?? 4));
    setCapMaxJury(Number(prof.maximum_jury_capacity ?? 6));
    setCapAvail(Boolean(prof.availability));
    setCapJuryElig(Boolean(prof.is_jury_eligible));
    setCapModalError(null);
  };

  const handleSaveProfCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capModalProf) return;
    setSavingCap(true);
    setCapModalError(null);
    try {
      await api.patch(`/users/professors/${capModalProf.id}/capacity`, {
        maximum_supervision_capacity: Number(capMaxSup),
        maximum_jury_capacity: Number(capMaxJury),
        availability: capAvail,
        is_jury_eligible: capJuryElig,
      });
      setCapModalProf(null);
      setBanner({ type: 'success', message: `Capacités mises à jour pour ${capModalProf.full_name}.` });
      await loadAll(true);
    } catch (err) {
      setCapModalError(extractErrorMessage(err));
    } finally {
      setSavingCap(false);
    }
  };

  const studentSpecOptions = Array.from(
    new Set([
      ...specsText.split(',').map((s) => s.trim()).filter(Boolean),
      ...students.map((s) => (s.specialization || '').trim()).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  const handleOpenCreateStudent = () => {
    setEditingStudent(null);
    setStuFullName('');
    setStuEmail('');
    setStuNumber('');
    setStuSpec(studentSpecOptions[0] || '__CUSTOM__');
    setStuCustomSpec('');
    setStuAcadYear(acadYear || '2026/2027');
    setStuSkills('');
    setStuPassword('');
    setStuActive(true);
    setStudentModalError(null);
    setStudentModalOpen(true);
  };

  const handleOpenEditStudent = (st: any) => {
    const existingSpec = (st.specialization || '').trim();
    const isKnownSpec = studentSpecOptions.includes(existingSpec);
    setEditingStudent(st);
    setStuFullName(st.full_name || '');
    setStuEmail(st.email || '');
    setStuNumber(st.student_number || '');
    setStuSpec(isKnownSpec ? existingSpec : '__CUSTOM__');
    setStuCustomSpec(isKnownSpec ? '' : existingSpec);
    setStuAcadYear(st.academic_year || acadYear || '2026/2027');
    setStuSkills(Array.isArray(st.technical_skills) ? st.technical_skills.join(', ') : '');
    setStuPassword('');
    setStuActive(st.is_active !== false);
    setStudentModalError(null);
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentModalError(null);
    const resolvedSpec = (stuSpec === '__CUSTOM__' ? stuCustomSpec : stuSpec).trim();
    if (resolvedSpec.length < 2) {
      setStudentModalError('Veuillez sélectionner ou saisir un parcours / spécialité.');
      return;
    }
    const skillsArr = stuSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSavingStudent(true);
    try {
      if (editingStudent) {
        const body: Record<string, any> = {
          full_name: stuFullName.trim(),
          email: stuEmail.trim(),
          student_number: stuNumber.trim(),
          specialization: resolvedSpec,
          academic_year: stuAcadYear.trim() || acadYear || '2026/2027',
          technical_skills: skillsArr,
          is_active: stuActive,
        };
        if (stuPassword.trim()) {
          body.new_password = stuPassword.trim();
        }
        await api.patch(`/users/students/${editingStudent.id}`, body);
        setBanner({ type: 'success', message: `Étudiant « ${stuFullName.trim()} » mis à jour.` });
      } else {
        const body: Record<string, any> = {
          full_name: stuFullName.trim(),
          email: stuEmail.trim(),
          student_number: stuNumber.trim(),
          specialization: resolvedSpec,
          academic_year: stuAcadYear.trim() || acadYear || '2026/2027',
          technical_skills: skillsArr,
          is_active: stuActive,
        };
        if (stuPassword.trim()) {
          body.password = stuPassword.trim();
        }
        await api.post('/users/students', body);
        setBanner({ type: 'success', message: `Étudiant « ${stuFullName.trim()} » ajouté avec succès.` });
      }
      setStudentModalOpen(false);
      setEditingStudent(null);
      await loadAll(true);
    } catch (err) {
      setStudentModalError(extractErrorMessage(err));
    } finally {
      setSavingStudent(false);
    }
  };

  const handleOpenCreateProfessor = () => {
    setEditingProf(null);
    setProfFullName('');
    setProfEmail('');
    setProfGrade('MCA');
    setProfSpec('');
    setProfDomains('');
    setProfSkills('');
    setProfMaxSup(4);
    setProfMaxJury(6);
    setProfAvail(true);
    setProfJuryElig(true);
    setProfActive(true);
    setProfPassword('');
    setProfModalError(null);
    setProfModalOpen(true);
  };

  const handleOpenEditProfessor = (p: any) => {
    setEditingProf(p);
    setProfFullName(p.full_name || '');
    setProfEmail(p.email || '');
    setProfGrade(p.academic_grade || 'MCA');
    setProfSpec(p.academic_specialization || '');
    setProfDomains(Array.isArray(p.domains) ? p.domains.join(', ') : '');
    setProfSkills(Array.isArray(p.technical_skills) ? p.technical_skills.join(', ') : '');
    setProfMaxSup(Number(p.maximum_supervision_capacity ?? 4));
    setProfMaxJury(Number(p.maximum_jury_capacity ?? 6));
    setProfAvail(Boolean(p.availability));
    setProfJuryElig(Boolean(p.is_jury_eligible));
    setProfActive(p.is_active !== false);
    setProfPassword('');
    setProfModalError(null);
    setProfModalOpen(true);
  };

  const handleSaveProfessor = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfModalError(null);
    setSavingProf(true);
    const csv = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      if (editingProf) {
        const body: Record<string, any> = {
          full_name: profFullName.trim(),
          email: profEmail.trim(),
          academic_grade: profGrade.trim(),
          academic_specialization: profSpec.trim(),
          domains: csv(profDomains),
          technical_skills: csv(profSkills),
          maximum_supervision_capacity: Number(profMaxSup),
          maximum_jury_capacity: Number(profMaxJury),
          availability: profAvail,
          is_jury_eligible: profJuryElig,
          is_active: profActive,
        };
        if (profPassword.trim()) body.new_password = profPassword.trim();
        await api.patch(`/users/professors/${editingProf.id}`, body);
        setBanner({ type: 'success', message: `Enseignant « ${profFullName.trim()} » mis à jour.` });
      } else {
        const body: Record<string, any> = {
          full_name: profFullName.trim(),
          email: profEmail.trim(),
          academic_grade: profGrade.trim(),
          academic_specialization: profSpec.trim(),
          domains: csv(profDomains),
          technical_skills: csv(profSkills),
          maximum_supervision_capacity: Number(profMaxSup),
          maximum_jury_capacity: Number(profMaxJury),
          availability: profAvail,
          is_jury_eligible: profJuryElig,
          is_active: profActive,
        };
        if (profPassword.trim()) body.password = profPassword.trim();
        await api.post('/users/professors', body);
        setBanner({ type: 'success', message: `Enseignant « ${profFullName.trim()} » ajouté avec succès.` });
      }
      setProfModalOpen(false);
      setEditingProf(null);
      await loadAll(true);
    } catch (err) {
      setProfModalError(extractErrorMessage(err));
    } finally {
      setSavingProf(false);
    }
  };

  const handleDownloadCsv = async (path: string, filename: string) => {
    try { const res = await api.get(path, { responseType: 'blob' }); const url = window.URL.createObjectURL(new Blob([res.data])); const link = document.createElement('a'); link.href = url; link.setAttribute('download', filename); document.body.appendChild(link); link.click(); link.remove(); window.URL.revokeObjectURL(url); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handlePreviewImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setPreviewingImport(true); setBanner(null); setImportPreview(null);
    try { const fd = new FormData(); fd.append('file', file); const res = await api.post(`/reporting/import/${importKind}/preview`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); setImportPreview(res.data); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setPreviewingImport(false); e.target.value = ''; }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.rows.filter((r: any) => r.status === 'VALID').map((r: any) => r.normalized);
    if (!validRows.length) { setBanner({ type: 'warning', message: 'Aucune ligne valide à importer.' }); return; }
    setConfirmingImport(true); setBanner(null);
    try { const res = await api.post(`/reporting/import/${importPreview.kind}/confirm`, { filename: importPreview.filename, rows: validRows }); setBanner({ type: 'success', message: `Import confirmé : ${res.data.imported_count} importé(s), ${res.data.skipped_count} ignoré(s).` }); setImportPreview(null); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setConfirmingImport(false); }
  };

  const handleUploadDeptDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocFile || newDocTitle.trim().length < 3) return;
    setUploadingDeptDoc(true); setBanner(null);
    try { const fd = new FormData(); fd.append('title', newDocTitle.trim()); fd.append('category', newDocCat); fd.append('academic_year', newDocYear.trim() || acadYear); fd.append('visibility', newDocVis); fd.append('file', newDocFile); const res = await api.post('/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); setNewDocTitle(''); setNewDocFile(null); setDocInputKey((k) => k + 1); setBanner({ type: 'success', message: `Document « ${res.data.title} » publié.` }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setUploadingDeptDoc(false); }
  };

  const handleChangeDeptDocVis = async (docId: number, visibility: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY') => {
    try { await api.patch(`/documents/${docId}/visibility`, { visibility }); setBanner({ type: 'success', message: 'Visibilité mise à jour.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleDeleteDeptDoc = (docId: number) => {
    askConfirm(
      'Supprimer ce document officiel',
      'Voulez-vous vraiment supprimer ce document du département ?',
      'Supprimer',
      async () => {
        try { await api.delete(`/documents/${docId}`); setBanner({ type: 'info', message: 'Document supprimé.' }); await loadAll(true); }
        catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
      }
    );
  };

  const handleOpenGroupsTopicsImport = () => {
    setImportKind('groups_topics'); setImportPreview(null);
    setReportsSubTab('import'); setActiveTab('reports');
  };

  // ─── Navigation ──────────────────────────────────────────────────────────────

  const navGroups: NavGroup[] = [
    { section: 'PILOTAGE', items: [
      { id: 'analytics', label: 'Analytiques', icon: <BarChart3 className="h-4 w-4" /> },
      { id: 'reports', label: 'Documents & Données', icon: <FileSpreadsheet className="h-4 w-4" /> },
    ]},
    { section: 'ÉTUDIANTS', items: [
      { id: 'students', label: 'Étudiants', icon: <GraduationCap className="h-4 w-4" /> },
    ]},
    { section: 'ENSEIGNANTS', items: [
      { id: 'professors', label: 'Enseignants', icon: <Users className="h-4 w-4" /> },
    ]},
    { section: 'SUJETS', items: [
      { id: 'topics', label: 'Sujets proposés', icon: <BookOpen className="h-4 w-4" />, badge: adminTopics.length },
    ]},
    { section: 'PROJETS', items: [
      { id: 'projects', label: 'Projets & Groupes', icon: <FolderKanban className="h-4 w-4" />, badge: projects.length },
    ]},
    { section: 'INTELLIGENCE', items: [
      { id: 'allocation', label: 'Affectation IA', icon: <Sparkles className="h-4 w-4" /> },
    ]},
    { section: 'SOUTENANCES', items: [
      { id: 'jury', label: 'Jurys', icon: <Calendar className="h-4 w-4" />, badge: schedule?.scheduled_count || 0 },
    ]},
    { section: 'ÉVALUATION', items: [
      { id: 'evaluations', label: 'Notes', icon: <Award className="h-4 w-4" />, badge: allEvaluations.filter((e) => e.final_score !== null && e.result_status !== 'APPROVED').length },
    ]},
    { section: 'CONFIGURATION', items: [
      { id: 'settings', label: 'Paramètres Académiques', icon: <Settings className="h-4 w-4" /> },
      { id: 'permissions', label: 'Règles & Permissions', icon: <ShieldCheck className="h-4 w-4" /> },
      { id: 'admins', label: 'Administrateurs', icon: <UserCog className="h-4 w-4" /> },
    ]},
  ];

  const navItems: NavItem[] = navGroups.flatMap((g) => g.items);

  const sectionHeaders: Record<string, { title: string; subtitle?: string }> = {
    analytics: { title: 'Analytiques du Département', subtitle: `${deptName} · ${acadYear}` },
    reports: { title: 'Documents & Données' },
    students: { title: 'Étudiants inscrits', subtitle: `${studentsTotal || students.length} étudiants · ${deptName}` },
    professors: { title: 'Enseignants du département', subtitle: `${professorsTotal || professors.length} enseignants · ${deptName}` },
    topics: {
      title: 'Sujets proposés par les enseignants',
      subtitle: `${adminTopics.filter((tp) => tp.status === 'OPEN').length} ouverts · ${adminTopics.length} sujets au total`,
    },
    admins: { title: 'Administrateurs du département', subtitle: `${adminUsers.length} comptes administrateurs` },
    projects: { title: 'Projets & Groupes PFE' },
    allocation: { title: 'Affectation Intelligente' },
    jury: { title: 'Jurys & Planification' },
    evaluations: { title: 'Notes & Résultats' },
    settings: { title: 'Paramètres Académiques' },
    permissions: { title: 'Règles & Permissions' },
  };

  const busyIds = new Set(adminTeams.flatMap((tm) => (tm.members || []).map((m: any) => m.student_id)));
  const freeStudents = students.filter((s) => !busyIds.has(s.id) && (s.projects_count || 0) === 0);

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <AppShell
      navItems={navItems}
      navGroups={navGroups}
      roleSubtitle="Responsable du département"
      activeTab={activeTab}
      onSelectTab={(nextTab) => {
        if (nextTab !== activeTab) setSearchPeople('');
        setActiveTab(nextTab);
      }}
      pageTitle={sectionHeaders[activeTab]?.title || 'Responsable du département — PFE CONNECT'}
      pageSubtitle={sectionHeaders[activeTab]?.subtitle || `Session : ${cleanDisplayName(user?.full_name || '')}`}
    >
      {banner && (
        <ToastNotification type={banner.type} message={banner.message} onDismiss={() => setBanner(null)} />
      )}

      {loading || !analytics ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'analytics' && (
            <AnalyticsTab
              analytics={analytics}
              campaignPhases={campaignPhases}
              deptName={deptName}
              acadYear={acadYear}
              pendingApprovalsCount={allEvaluations.filter((e) => e.final_score !== null && e.result_status !== 'APPROVED').length}
              studentsWithoutSupervisorCount={students.filter((s) => !s.has_supervisor).length}
              onNavigate={setActiveTab}
            />
          )}

          {(activeTab === 'students' || activeTab === 'professors' || activeTab === 'admins') && (
            <PeopleTab
              forcedSection={activeTab}
              students={students}
              studentsTotal={studentsTotal}
              professors={professors}
              professorsTotal={professorsTotal}
              adminUsers={adminUsers}
              currentUserId={user?.id}
              searchPeople={searchPeople}
              onSearchChange={setSearchPeople}
              newAdminName={newAdminName}
              newAdminEmail={newAdminEmail}
              newAdminPassword={newAdminPassword}
              creatingAdminUser={creatingAdminUser}
              onNewAdminNameChange={setNewAdminName}
              onNewAdminEmailChange={setNewAdminEmail}
              onNewAdminPasswordChange={setNewAdminPassword}
              onCreateAdmin={handleCreateAdminUser}
              onToggleAdminActive={handleToggleAdminActive}
              onEditProfessorCapacity={handleOpenEditProfCapacity}
              onCreateProfessor={handleOpenCreateProfessor}
              onEditProfessor={handleOpenEditProfessor}
              onCreateStudent={handleOpenCreateStudent}
              onEditStudent={handleOpenEditStudent}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {(activeTab === 'projects' || activeTab === 'topics') && (
            <ProjectsTab
              mode={activeTab === 'topics' ? 'topics' : 'projects_groups'}
              projects={projects}
              topics={adminTopics}
              requests={requests}
              adminTeams={adminTeams}
              students={students}
              campaignPhases={campaignPhases}
              showAllProjects={showAllAdminProjects}
              showAllTeams={showAllAdminTeams}
              showAllRequests={showAllAdminRequests}
              teamAddStudentByTeam={teamAddStudentByTeam}
              onShowAllProjects={() => setShowAllAdminProjects((v) => !v)}
              onShowAllTeams={() => setShowAllAdminTeams((v) => !v)}
              onShowAllRequests={() => setShowAllAdminRequests((v) => !v)}
              onToggleDefense={handleToggleProjectDefense}
              onArchiveProject={handleArchiveProject}
              onEditProject={handleOpenEditProject}
              onEditTopic={handleOpenEditTopic}
              onDeleteTopic={handleDeleteTopic}
              onRemoveMember={handleAdminRemoveMember}
              onAddMember={handleAdminAddMember}
              onTeamStudentSelect={(teamId, studentId) => setTeamAddStudentByTeam((prev) => ({ ...prev, [teamId]: studentId }))}
              onOpenImport={handleOpenGroupsTopicsImport}
              onShowProjectModal={() => setShowAdminProjectModal(true)}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {activeTab === 'jury' && (
            <JuryTab
              projects={projects}
              professors={professors}
              rooms={rooms}
              slots={slots}
              conflicts={conflicts}
              schedule={schedule}
              jobs={jobs}
              solving={solving}
              lastSolveResult={lastSolveResult}
              rolesInput={rolesInput}
              licenceEvalCount={licenceEvalCount}
              masterEvalCount={masterEvalCount}
              maxDefensesPerRoomSlot={maxDefensesPerRoomSlot}
              excludeSup={excludeSup}
              timeLimitSec={timeLimitSec}
              newRoomName={newRoomName}
              newRoomCap={newRoomCap}
              newRoomLoc={newRoomLoc}
              newSlotDate={newSlotDate}
              newSlotStart={newSlotStart}
              newSlotEnd={newSlotEnd}
              newSlotLabel={newSlotLabel}
              conflictProjId={conflictProjId}
              conflictProfId={conflictProfId}
              conflictReason={conflictReason}
              batchStartDate={batchStartDate}
              batchEndDate={batchEndDate}
              batchDailyStart={batchDailyStart}
              batchDailyEnd={batchDailyEnd}
              batchDuration={batchDuration}
              batchBreak={batchBreak}
              generatingSlots={generatingSlots}
              onRolesInputChange={setRolesInput}
              onLicenceEvalChange={setLicenceEvalCount}
              onMasterEvalChange={setMasterEvalCount}
              onMaxDefensesPerRoomSlotChange={setMaxDefensesPerRoomSlot}
              onDismissPreview={() => setLastSolveResult(null)}
              onExcludeSupChange={setExcludeSup}
              onTimeLimitChange={setTimeLimitSec}
              onSaveJuryConfig={handleSaveJuryConfig}
              onRunSolver={() => handleRunSolver(false)}
              onPublishSchedule={() =>
                askConfirm(
                  'Publier le planning des soutenances',
                  'Cette opération remplace le planning enregistré et notifie les jurys et étudiants.',
                  'Publier le planning',
                  async () => { await handleRunSolver(true); },
                  'primary'
                )
              }
              onEditDefenseSchedule={handleOpenEditDefense}
              onAddRoom={handleAddRoom}
              onToggleRoom={handleToggleRoom}
              onDeleteRoom={handleDeleteRoom}
              onAddSlot={handleAddSlot}
              onDeleteSlot={handleDeleteSlot}
              onBatchGenerateSlots={handleBatchGenerateSlots}
              onAddConflict={handleAddConflict}
              onDeleteConflict={handleDeleteConflict}
              onMarkAllEligible={handleMarkAllSupervisedEligible}
              onOpenImport={handleOpenGroupsTopicsImport}
              onDownloadCsv={handleDownloadCsv}
              onNewRoomNameChange={setNewRoomName}
              onNewRoomCapChange={setNewRoomCap}
              onNewRoomLocChange={setNewRoomLoc}
              onNewSlotDateChange={setNewSlotDate}
              onNewSlotStartChange={setNewSlotStart}
              onNewSlotEndChange={setNewSlotEnd}
              onNewSlotLabelChange={setNewSlotLabel}
              onConflictProjIdChange={setConflictProjId}
              onConflictProfIdChange={setConflictProfId}
              onConflictReasonChange={setConflictReason}
              onBatchStartDateChange={setBatchStartDate}
              onBatchEndDateChange={setBatchEndDate}
              onBatchDailyStartChange={setBatchDailyStart}
              onBatchDailyEndChange={setBatchDailyEnd}
              onBatchDurationChange={setBatchDuration}
              onBatchBreakChange={setBatchBreak}
            />
          )}

          {activeTab === 'allocation' && (
            <AllocationTab
              projects={projects}
              professors={professors}
              weights={weights}
              allocPreview={allocPreview}
              allocLoading={allocLoading}
              confirmingAlloc={confirmingAlloc}
              evalReport={evalReport}
              evalLoading={evalLoading}
              showEvalBenchmark={showEvalBenchmark}
              onWeightsChange={setWeights}
              onSaveWeights={handleSaveWeights}
              onPreviewAllocation={handlePreviewGlobalAllocation}
              onConfirmAllocation={handleConfirmGlobalAllocation}
              onCancelAllocation={() => setAllocPreview(null)}
              onRunEval={handleRunEval}
              onToggleEvalBenchmark={() => setShowEvalBenchmark((v) => !v)}
              onOpenImport={handleOpenGroupsTopicsImport}
              onShowProjectModal={() => setShowAdminProjectModal(true)}
            />
          )}

          {activeTab === 'evaluations' && (
            <EvaluationsTab
              allEvaluations={allEvaluations}
              rubricCriteria={rubricCriteria}
              rubricLevel={rubricLevel}
              gradeAuditLogs={gradeAuditLogs}
              approvingAll={approvingAll}
              onSwitchRubricLevel={handleSwitchRubricLevel}
              onRubricChange={setRubricCriteria}
              onSaveRubric={handleSaveRubric}
              onApproveResult={handleApproveResult}
              onApproveAllResults={handleApproveAllResults}
              onOpenPvGradeModal={(ev) => {
                setPvGradeModalTarget({ project_id: ev.project_id, project_title: ev.project_title, current_score: ev.final_score });
                setPvScore(ev.final_score !== null ? String(ev.final_score) : '14.5');
                setPvComments(''); setPvReason('Saisie officielle du procès-verbal de soutenance'); setPvAutoApprove(true);
              }}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsTab
              reportsSubTab={reportsSubTab}
              importKind={importKind}
              importPreview={importPreview}
              previewingImport={previewingImport}
              confirmingImport={confirmingImport}
              deptDocs={deptDocs}
              docFilterCat={docFilterCat}
              newDocTitle={newDocTitle}
              newDocCat={newDocCat}
              newDocYear={newDocYear}
              newDocVis={newDocVis}
              newDocFile={newDocFile}
              docInputKey={docInputKey}
              uploadingDeptDoc={uploadingDeptDoc}
              acadYear={acadYear}
              projects={projects}
              professors={professors}
              onSubTabChange={setReportsSubTab}
              onImportKindChange={(kind) => { setImportKind(kind); setImportPreview(null); }}
              onPreviewImportFile={handlePreviewImportFile}
              onConfirmImport={handleConfirmImport}
              onCancelImport={() => setImportPreview(null)}
              onUploadDeptDoc={handleUploadDeptDoc}
              onChangeDeptDocVis={handleChangeDeptDocVis}
              onDeleteDeptDoc={handleDeleteDeptDoc}
              onDocFilterCatChange={setDocFilterCat}
              onNewDocTitleChange={setNewDocTitle}
              onNewDocCatChange={setNewDocCat}
              onNewDocYearChange={setNewDocYear}
              onNewDocVisChange={setNewDocVis}
              onNewDocFileChange={setNewDocFile}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              acadYear={acadYear}
              deptName={deptName}
              specsText={specsText}
              minGroupSize={minGroupSize}
              maxGroupSize={maxGroupSize}
              maxProjPerSup={maxProjPerSup}
              juryCompText={juryCompText}
              defenseDuration={defenseDuration}
              sameSpecTeam={sameSpecTeam}
              supOnlyProgress={supOnlyProgress}
              adminReadonlyPed={adminReadonlyPed}
              auditGrades={auditGrades}
              savingSettings={savingSettings}
              campaignPhases={campaignPhases}
              savingPhases={savingPhases}
              calendarLevel={calendarLevel}
              calendarPhases={calendarPhases}
              enforceDeadlines={enforceDeadlines}
              savingCalendar={savingCalendar}
              rubricCriteria={rubricCriteria}
              onAcadYearChange={setAcadYear}
              onDeptNameChange={setDeptName}
              onSpecsTextChange={setSpecsText}
              onMinGroupSizeChange={setMinGroupSize}
              onMaxGroupSizeChange={setMaxGroupSize}
              onMaxProjPerSupChange={setMaxProjPerSup}
              onJuryCompTextChange={setJuryCompText}
              onDefenseDurationChange={setDefenseDuration}
              onSameSpecTeamChange={setSameSpecTeam}
              onSupOnlyProgressChange={setSupOnlyProgress}
              onAdminReadonlyPedChange={setAdminReadonlyPed}
              onAuditGradesChange={setAuditGrades}
              onSaveSettings={handleSaveAcademicSettings}
              onSavePhases={handleSavePhases}
              onCalendarLevelChange={handleSwitchCalendarLevel}
              onCalendarPhaseChange={setCalendarPhases}
              onEnforceDeadlinesChange={setEnforceDeadlines}
              onSaveCalendar={handleSaveCalendar}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'permissions' && (
            <PermissionsTab
              auditLogs={auditLogs}
              auditIntegrity={auditIntegrity}
              verifyingAudit={verifyingAudit}
              onVerifyAudit={handleVerifyAuditIntegrity}
            />
          )}
        </>
      )}

      {/* Modal: Ajouter Projet & Groupe */}
      <Modal open={showAdminProjectModal} onClose={() => { setShowAdminProjectModal(false); setAdminProjectModalError(null); }} title="Ajouter un Projet & Groupe validés">
        <form onSubmit={handleCreateAdminProject} className="space-y-3.5">
          {adminProjectModalError && (
            <AlertBanner type="error" message={adminProjectModalError} onDismiss={() => setAdminProjectModalError(null)} />
          )}
          {freeStudents.length === 0 ? (
            <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
              <p>Aucun étudiant libre. Utilisez l&apos;import Excel/CSV <strong>Groupes &amp; Sujets</strong>.</p>
              <Button type="button" size="sm" onClick={() => { setShowAdminProjectModal(false); handleOpenGroupsTopicsImport(); }}>
                <Upload className="h-3.5 w-3.5" /> Ouvrir l&apos;import Excel
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Étudiant 1 (Chef de groupe) *</label>
                  <select required value={adminProjStudent1} onChange={(e) => setAdminProjStudent1(Number(e.target.value))} className="input-field text-xs">
                    <option value={0}>-- Sélectionner --</option>
                    {freeStudents.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.student_number})</option>)}
                  </select>
                </div>
                <div>
                  <label className="label-field">Coéquipier (facultatif)</label>
                  <select value={adminProjStudent2} onChange={(e) => setAdminProjStudent2(Number(e.target.value))} className="input-field text-xs">
                    <option value={0}>Aucun (Monôme)</option>
                    {freeStudents.filter((s) => s.id !== adminProjStudent1).map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.student_number})</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label-field">Titre du sujet validé *</label>
                <input required minLength={5} value={adminProjTitle} onChange={(e) => setAdminProjTitle(e.target.value)} placeholder="Ex. Diagnostic médical par Deep Learning explicable" className="input-field" />
              </div>
              <div>
                <label className="label-field">Description du projet *</label>
                <textarea required minLength={10} rows={3} value={adminProjDesc} onChange={(e) => setAdminProjDesc(e.target.value)} placeholder="Contexte, objectifs et technologies..." className="input-field" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Domaine (optionnel)</label>
                  <input value={adminProjDomain} onChange={(e) => setAdminProjDomain(e.target.value)} placeholder="Ex. Intelligence Artificielle" className="input-field text-xs" />
                </div>
                <div>
                  <label className="label-field">Compétences (séparées par virgules)</label>
                  <input value={adminProjSkills} onChange={(e) => setAdminProjSkills(e.target.value)} placeholder="Python, Deep Learning, FastAPI" className="input-field text-xs" />
                </div>
              </div>
              <div>
                <label className="label-field">Encadrant (laisser vide pour l&apos;allocation IA)</label>
                <select value={adminProjSupervisorId} onChange={(e) => setAdminProjSupervisorId(Number(e.target.value))} className="input-field text-xs">
                  <option value={0}>Non affecté (à répartir via IA / OR-Tools)</option>
                  {professors.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.current_supervision_count}/{p.maximum_supervision_capacity})</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowAdminProjectModal(false)}>Annuler</Button>
                <Button type="submit" disabled={creatingAdminProject}>{creatingAdminProject ? 'Enregistrement...' : 'Créer le projet & groupe'}</Button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Modal: Saisie Note PV */}
      <Modal open={Boolean(pvGradeModalTarget)} onClose={() => { setPvGradeModalTarget(null); setPvGradeModalError(null); }} title={`Saisie / Correction Note PV — ${pvGradeModalTarget?.project_title || ''}`}>
        <form onSubmit={handleSavePvGrade} className="space-y-4">
          {pvGradeModalError && (
            <AlertBanner type="error" message={pvGradeModalError} onDismiss={() => setPvGradeModalError(null)} />
          )}
          <div>
            <label className="label-field">Note finale de soutenance (/20) *</label>
            <input type="number" required min={0} max={20} step={0.25} value={pvScore} onChange={(e) => setPvScore(e.target.value)} className="input-field font-bold" />
          </div>
          <div>
            <label className="label-field">Observations du jury / PV</label>
            <textarea rows={2} value={pvComments} onChange={(e) => setPvComments(e.target.value)} placeholder="Appréciation générale..." className="input-field" />
          </div>
          <div>
            <label className="label-field">Motif d&apos;audit obligatoire *</label>
            <input required minLength={3} value={pvReason} onChange={(e) => setPvReason(e.target.value)} className="input-field" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[#223247] cursor-pointer">
            <input type="checkbox" checked={pvAutoApprove} onChange={(e) => setPvAutoApprove(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
            Approuver et publier immédiatement aux étudiants
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setPvGradeModalTarget(null); setPvGradeModalError(null); }}>Annuler</Button>
            <Button type="submit" disabled={savingPvGrade}>{savingPvGrade ? 'Enregistrement...' : 'Enregistrer la note PV'}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Capacités & Éligibilité Enseignant */}
      <Modal
        open={Boolean(capModalProf)}
        onClose={() => { setCapModalProf(null); setCapModalError(null); }}
        title={`Capacités — ${capModalProf?.full_name || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveProfCapacity} className="space-y-3.5">
          {capModalError && (
            <AlertBanner type="error" message={capModalError} onDismiss={() => setCapModalError(null)} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Capacité max encadrement *</label>
              <input
                type="number"
                required
                min={capModalProf?.current_supervision_count || 0}
                max={20}
                value={capMaxSup}
                onChange={(e) => setCapMaxSup(Number(e.target.value))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Capacité max jury *</label>
              <input
                type="number"
                required
                min={0}
                max={30}
                value={capMaxJury}
                onChange={(e) => setCapMaxJury(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[#223247] cursor-pointer">
            <input type="checkbox" checked={capAvail} onChange={(e) => setCapAvail(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
            Disponible pour de nouveaux encadrements
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#223247] cursor-pointer">
            <input type="checkbox" checked={capJuryElig} onChange={(e) => setCapJuryElig(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
            Éligible aux jurys de soutenance
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCapModalProf(null)}>Annuler</Button>
            <Button type="submit" disabled={savingCap}>{savingCap ? 'Enregistrement...' : 'Enregistrer'}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ajouter / Modifier un Étudiant */}
      <Modal
        open={studentModalOpen}
        onClose={() => { setStudentModalOpen(false); setStudentModalError(null); }}
        title={editingStudent ? `Modifier l'étudiant — ${editingStudent.full_name}` : 'Ajouter un étudiant'}
      >
        <form onSubmit={handleSaveStudent} className="space-y-3.5">
          {studentModalError && (
            <AlertBanner type="error" message={studentModalError} onDismiss={() => setStudentModalError(null)} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Nom complet *</label>
              <input
                required
                minLength={3}
                maxLength={160}
                value={stuFullName}
                onChange={(e) => setStuFullName(e.target.value)}
                placeholder="Ex. BENALI Mohamed"
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">Matricule *</label>
              <input
                required
                minLength={3}
                maxLength={40}
                value={stuNumber}
                onChange={(e) => setStuNumber(e.target.value)}
                placeholder="Ex. 222231045612"
                className="input-field font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Adresse e-mail universitaire *</label>
              <input
                type="email"
                required
                value={stuEmail}
                onChange={(e) => setStuEmail(e.target.value)}
                placeholder="nom.prenom@univ-skikda.dz"
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">Année universitaire *</label>
              <input
                required
                minLength={2}
                maxLength={40}
                value={stuAcadYear}
                onChange={(e) => setStuAcadYear(e.target.value)}
                placeholder="2026/2027"
                className="input-field text-xs"
              />
            </div>
          </div>

          <div>
            <label className="label-field">Parcours / Spécialité *</label>
            <select
              value={stuSpec}
              onChange={(e) => setStuSpec(e.target.value)}
              className="input-field text-xs"
            >
              {studentSpecOptions.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
              <option value="__CUSTOM__">Autre parcours (saisie libre)...</option>
            </select>
            {stuSpec === '__CUSTOM__' && (
              <input
                required
                minLength={2}
                maxLength={120}
                value={stuCustomSpec}
                onChange={(e) => setStuCustomSpec(e.target.value)}
                placeholder="Ex. Master 2 — Intelligence Artificielle"
                className="input-field mt-2 text-xs"
              />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Compétences techniques (virgules)</label>
              <input
                value={stuSkills}
                onChange={(e) => setStuSkills(e.target.value)}
                placeholder="Python, React, SQL..."
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">
                {editingStudent ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe initial (optionnel)'}
              </label>
              <input
                type="password"
                minLength={6}
                maxLength={128}
                value={stuPassword}
                onChange={(e) => setStuPassword(e.target.value)}
                placeholder={editingStudent ? 'Laisser vide pour conserver' : 'Par défaut : Student123!'}
                className="input-field text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#223247] cursor-pointer">
            <input
              type="checkbox"
              checked={stuActive}
              onChange={(e) => setStuActive(e.target.checked)}
              className="h-4 w-4 accent-[#0D6EFD]"
            />
            Compte étudiant actif (autorisé à se connecter)
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => { setStudentModalOpen(false); setStudentModalError(null); }}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={savingStudent}>
              {savingStudent
                ? 'Enregistrement...'
                : editingStudent
                ? 'Enregistrer les modifications'
                : "Créer l'étudiant"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ajouter / Modifier un Enseignant */}
      <Modal
        open={profModalOpen}
        onClose={() => { setProfModalOpen(false); setProfModalError(null); }}
        title={editingProf ? `Modifier l'enseignant — ${editingProf.full_name}` : 'Ajouter un enseignant'}
      >
        <form onSubmit={handleSaveProfessor} className="space-y-3.5">
          {profModalError && (
            <AlertBanner type="error" message={profModalError} onDismiss={() => setProfModalError(null)} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Nom complet *</label>
              <input
                required minLength={3} maxLength={160}
                value={profFullName} onChange={(e) => setProfFullName(e.target.value)}
                placeholder="Ex. Dr. BENSALEM Karim"
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">Adresse e-mail universitaire *</label>
              <input
                type="email" required
                value={profEmail} onChange={(e) => setProfEmail(e.target.value)}
                placeholder="k.bensalem@univ-skikda.dz"
                className="input-field text-xs"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Grade académique</label>
              <select value={profGrade} onChange={(e) => setProfGrade(e.target.value)} className="input-field text-xs">
                <option value="Professeur">Professeur</option>
                <option value="MCA">MCA (Maître de Conférences A)</option>
                <option value="MCB">MCB (Maître de Conférences B)</option>
                <option value="MAA">MAA (Maître Assistant A)</option>
                <option value="MAB">MAB (Maître Assistant B)</option>
              </select>
            </div>
            <div>
              <label className="label-field">Spécialisation *</label>
              <input
                required minLength={2} maxLength={160}
                value={profSpec} onChange={(e) => setProfSpec(e.target.value)}
                placeholder="Ex. Intelligence Artificielle & Web"
                className="input-field text-xs"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Domaines (virgules)</label>
              <input
                value={profDomains} onChange={(e) => setProfDomains(e.target.value)}
                placeholder="IA, Génie Logiciel, Sécurité"
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">Compétences techniques (virgules)</label>
              <input
                value={profSkills} onChange={(e) => setProfSkills(e.target.value)}
                placeholder="Python, Machine Learning, React"
                className="input-field text-xs"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-field">Cap. max encadrement</label>
              <input
                type="number" min={editingProf?.current_supervision_count || 0} max={20}
                value={profMaxSup} onChange={(e) => setProfMaxSup(Number(e.target.value))}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">Cap. max jury</label>
              <input
                type="number" min={0} max={30}
                value={profMaxJury} onChange={(e) => setProfMaxJury(Number(e.target.value))}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-field">{editingProf ? 'Nouveau MDP (opt.)' : 'MDP initial (opt.)'}</label>
              <input
                type="password" minLength={6} maxLength={128}
                value={profPassword} onChange={(e) => setProfPassword(e.target.value)}
                placeholder={editingProf ? 'Inchangé si vide' : 'Défaut : Prof123!'}
                className="input-field text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-medium text-[#223247]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={profAvail} onChange={(e) => setProfAvail(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
              Disponible pour encadrer
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={profJuryElig} onChange={(e) => setProfJuryElig(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
              Éligible aux jurys
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={profActive} onChange={(e) => setProfActive(e.target.checked)} className="h-4 w-4 accent-[#0D6EFD]" />
              Compte actif
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setProfModalOpen(false); setProfModalError(null); }}>
              Annuler
            </Button>
            <Button type="submit" disabled={savingProf}>
              {savingProf ? 'Enregistrement...' : editingProf ? 'Enregistrer les modifications' : "Créer l'enseignant"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Modifier Projet PFE */}
      <Modal
        open={Boolean(editProjectTarget)}
        onClose={() => { setEditProjectTarget(null); setEditProjError(null); }}
        title={`Modifier le projet — ${editProjectTarget?.title || ''}`}
      >
        <form onSubmit={handleSaveEditProject} className="space-y-3.5">
          {editProjError && (
            <AlertBanner type="error" message={editProjError} onDismiss={() => setEditProjError(null)} />
          )}
          <div>
            <label className="label-field">Titre *</label>
            <input required minLength={5} maxLength={220} value={editProjTitle} onChange={(e) => setEditProjTitle(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Description *</label>
            <textarea required minLength={15} rows={3} value={editProjDesc} onChange={(e) => setEditProjDesc(e.target.value)} className="input-field" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Domaine</label>
              <input value={editProjDomain} onChange={(e) => setEditProjDomain(e.target.value)} className="input-field text-xs" />
            </div>
            <div>
              <label className="label-field">Sous-domaine</label>
              <input value={editProjSubdomain} onChange={(e) => setEditProjSubdomain(e.target.value)} className="input-field text-xs" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Compétences (virgules)</label>
              <input value={editProjSkills} onChange={(e) => setEditProjSkills(e.target.value)} className="input-field text-xs" />
            </div>
            <div>
              <label className="label-field">Technologies (virgules)</label>
              <input value={editProjTechs} onChange={(e) => setEditProjTechs(e.target.value)} className="input-field text-xs" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Axes de recherche (virgules)</label>
              <input value={editProjResearch} onChange={(e) => setEditProjResearch(e.target.value)} className="input-field text-xs" />
            </div>
            <div>
              <label className="label-field">Visibilité</label>
              <select value={editProjVis} onChange={(e) => setEditProjVis(e.target.value as 'PUBLIC' | 'PRIVATE')} className="input-field text-xs">
                <option value="PUBLIC">Public</option>
                <option value="PRIVATE">Privé</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditProjectTarget(null)}>Annuler</Button>
            <Button type="submit" disabled={savingEditProj}>{savingEditProj ? 'Enregistrement...' : 'Enregistrer'}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Modifier Sujet du Catalogue */}
      <Modal
        open={Boolean(editTopicTarget)}
        onClose={() => { setEditTopicTarget(null); setEditTopicError(null); }}
        title={`Modifier le sujet — ${editTopicTarget?.title || ''}`}
      >
        <form onSubmit={handleSaveEditTopic} className="space-y-3.5">
          {editTopicError && (
            <AlertBanner type="error" message={editTopicError} onDismiss={() => setEditTopicError(null)} />
          )}
          <div>
            <label className="label-field">Titre du sujet *</label>
            <input required minLength={5} maxLength={220} value={editTopicTitle} onChange={(e) => setEditTopicTitle(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Description *</label>
            <textarea required minLength={15} rows={3} value={editTopicDesc} onChange={(e) => setEditTopicDesc(e.target.value)} className="input-field" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-field">Domaine *</label>
              <input required value={editTopicDomain} onChange={(e) => setEditTopicDomain(e.target.value)} className="input-field text-xs" />
            </div>
            <div>
              <label className="label-field">Statut</label>
              <select value={editTopicStatus} onChange={(e) => setEditTopicStatus(e.target.value as 'OPEN' | 'FILLED' | 'CLOSED')} className="input-field text-xs">
                <option value="OPEN">Ouvert</option>
                <option value="FILLED">Pourvu</option>
                <option value="CLOSED">Clôturé</option>
              </select>
            </div>
            <div>
              <label className="label-field">Capacité disponible</label>
              <input type="number" min={0} max={6} value={editTopicCap} onChange={(e) => setEditTopicCap(Number(e.target.value))} className="input-field text-xs" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Compétences requises (virgules)</label>
              <input value={editTopicSkills} onChange={(e) => setEditTopicSkills(e.target.value)} className="input-field text-xs" />
            </div>
            <div>
              <label className="label-field">Technologies (virgules)</label>
              <input value={editTopicTechs} onChange={(e) => setEditTopicTechs(e.target.value)} className="input-field text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditTopicTarget(null)}>Annuler</Button>
            <Button type="submit" disabled={savingEditTopic}>{savingEditTopic ? 'Enregistrement...' : 'Enregistrer'}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ajustement Manuel Jury & Créneau */}
      <Modal
        open={Boolean(editDefenseTarget)}
        onClose={() => { setEditDefenseTarget(null); setEditDefError(null); }}
        title={`Modifier jury / créneau — ${editDefenseTarget?.project_title || ''}`}
      >
        <form onSubmit={handleSaveEditDefense} className="space-y-3.5">
          {editDefError && (
            <AlertBanner type="error" message={editDefError} onDismiss={() => setEditDefError(null)} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Salle *</label>
              <select value={editDefRoomId} onChange={(e) => setEditDefRoomId(Number(e.target.value))} className="input-field text-xs">
                {rooms.filter((r) => r.is_active).map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({r.capacity} pl.)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Créneau horaire *</label>
              <select value={editDefSlotId} onChange={(e) => setEditDefSlotId(Number(e.target.value))} className="input-field text-xs">
                {slots.map((sl) => (
                  <option key={sl.id} value={sl.id}>{sl.date} · {sl.start_time}–{sl.end_time} ({sl.label})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="label-field mb-0">Membres du jury *</label>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setEditDefMembers((prev) => [...prev, { professor_id: professors[0]?.id || 0, role: 'EXAMINER' }])}
              >
                + Membre
              </Button>
            </div>
            {editDefMembers.map((m, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded border border-slate-200 bg-slate-50/70 p-2 sm:border-0 sm:bg-transparent sm:p-0">
                <select
                  value={m.role}
                  onChange={(e) => setEditDefMembers((prev) => prev.map((it, i) => (i === idx ? { ...it, role: e.target.value } : it)))}
                  className="input-field sm:col-span-4 text-xs"
                >
                  <option value="PRESIDENT">Président</option>
                  <option value="EXAMINER">Examinateur</option>
                  <option value="RAPPORTEUR">Rapporteur</option>
                </select>
                <select
                  value={m.professor_id}
                  onChange={(e) => setEditDefMembers((prev) => prev.map((it, i) => (i === idx ? { ...it, professor_id: Number(e.target.value) } : it)))}
                  className="input-field sm:col-span-6 text-xs"
                >
                  {professors.filter((p) => p.is_jury_eligible).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.current_jury_count}/{p.maximum_jury_capacity})
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-2 text-right">
                  {editDefMembers.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditDefMembers((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      Retirer
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditDefenseTarget(null)}>Annuler</Button>
            <Button type="submit" disabled={savingEditDef}>{savingEditDef ? 'Validation...' : 'Enregistrer le jury'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        loading={confirmBusy}
        onConfirm={runConfirmedAction}
        onCancel={() => { if (!confirmBusy) setConfirmState(null); }}
      />
    </AppShell>
  );
};
