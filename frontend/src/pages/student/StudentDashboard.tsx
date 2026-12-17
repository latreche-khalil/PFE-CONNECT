import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ClipboardList, Compass, FolderPlus,
  LayoutDashboard, SlidersHorizontal,
  Sparkles, UserCheck, UserPlus, Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavGroup, NavItem } from '../../components/layout/AppShell';
import { DashboardSkeleton, ToastNotification } from '../../components/ui';
import { PfeCalendarData } from '../../components/CampaignCalendarCard';
import {
  CampaignPhasesState, MatchingResponse, ProfessorProfile,
  ProjectAnalysis, ProjectItem, ProjectTopicItem,
  SupervisionRequestItem, SupervisorRecommendation,
} from '../../types';
import { clearPendingPublicTopic, readPublicContext } from '../../utils/publicContext';
import {
  OverviewTab, TeamTab, ProjectsTab as StudentProjectsTab, ExploreTab,
  ProfessorsTab, MatchingTab, RequestsTab, SupervisorTab, ProfileTab,
} from './tabs';
import { StudentModals, extractCodeAndTitle } from './StudentModals';

export const StudentDashboard: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshNotifications } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const didAutoRedirectProfileRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // ─── Data ──────────────────────────────────────────────────────────────────
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [topics, setTopics] = useState<ProjectTopicItem[]>([]);
  const [professors, setProfessors] = useState<ProfessorProfile[]>([]);
  const [requests, setRequests] = useState<SupervisionRequestItem[]>([]);
  const [teamState, setTeamState] = useState<any | null>(null);
  const [availableStudents, setAvailableStudents] = useState<any[]>([]);
  const [studentProfile, setStudentProfile] = useState<any | null>(null);
  const [pfeCalendar, setPfeCalendar] = useState<PfeCalendarData | null>(null);
  const [campaignPhases, setCampaignPhases] = useState<CampaignPhasesState | null>(null);

  // ─── Profile edit ──────────────────────────────────────────────────────────
  const [editFullName, setEditFullName] = useState('');
  const [editSpec, setEditSpec] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editResearch, setEditResearch] = useState('');

  // ─── Edit existing project modal & confirm guard ───────────────────────────
  const [editProjectTarget, setEditProjectTarget] = useState<ProjectItem | null>(null);
  const [editProjTitle, setEditProjTitle] = useState('');
  const [editProjDesc, setEditProjDesc] = useState('');
  const [editProjDomain, setEditProjDomain] = useState('');
  const [editProjSubdomain, setEditProjSubdomain] = useState('');
  const [editProjSkills, setEditProjSkills] = useState('');
  const [editProjTech, setEditProjTech] = useState('');
  const [editProjResearch, setEditProjResearch] = useState('');
  const [editProjVisibility, setEditProjVisibility] = useState<'PRIVATE' | 'PUBLIC'>('PRIVATE');
  const [savingEditProj, setSavingEditProj] = useState(false);
  const [editProjError, setEditProjError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [editBio, setEditBio] = useState('');
  const [editProfileVisibility, setEditProfileVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [savingProfile, setSavingProfile] = useState(false);

  // ─── Team ──────────────────────────────────────────────────────────────────
  const [teamName, setTeamName] = useState('');
  const [teamMaxSize, setTeamMaxSize] = useState<number>(2);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [invitingStudentId, setInvitingStudentId] = useState<number | null>(null);

  // ─── Professors directory ──────────────────────────────────────────────────
  const [profSearch, setProfSearch] = useState('');
  const [profDomainFilter, setProfDomainFilter] = useState('');
  const [profAvailOnly, setProfAvailOnly] = useState(false);
  const [profPage, setProfPage] = useState(1);
  const PROFS_PER_PAGE = 10;
  const [selectedProfProfile, setSelectedProfProfile] = useState<ProfessorProfile | null>(null);

  // ─── Project submission ────────────────────────────────────────────────────
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [domain, setDomain] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [techText, setTechText] = useState('');
  const [researchText, setResearchText] = useState('');
  const [projectType, setProjectType] = useState<'INDIVIDUAL' | 'TEAM'>('INDIVIDUAL');
  const [teamMembersText, setTeamMembersText] = useState('');
  const [visibility, setVisibility] = useState<'PRIVATE' | 'PUBLIC'>('PUBLIC');
  const [analysis, setAnalysis] = useState<ProjectAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submittingProject, setSubmittingProject] = useState(false);

  // ─── Topics / explore ─────────────────────────────────────────────────────
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [recommendedTopics, setRecommendedTopics] = useState<ProjectTopicItem[]>([]);
  const [loadingRecTopics, setLoadingRecTopics] = useState(false);
  const [topicDomainFilter, setTopicDomainFilter] = useState('');
  const [topicSkillFilter, setTopicSkillFilter] = useState('');
  const [topicLevelFilter, setTopicLevelFilter] = useState('');
  const [topicPage, setTopicPage] = useState(1);
  const TOPICS_PER_PAGE = 12;
  const [baseTopic, setBaseTopic] = useState<ProjectTopicItem | null>(null);
  const [requestBaseProfDirectly, setRequestBaseProfDirectly] = useState(true);
  const [baseProfMessage, setBaseProfMessage] = useState('');
  const [applyTopicTarget, setApplyTopicTarget] = useState<ProjectTopicItem | null>(null);
  const [applyTopicMessage, setApplyTopicMessage] = useState('');
  const [applyingTopic, setApplyingTopic] = useState(false);
  const [applyTopicError, setApplyTopicError] = useState<string | null>(null);
  const [detailTopicTarget, setDetailTopicTarget] = useState<ProjectTopicItem | null>(null);

  // ─── Matching ──────────────────────────────────────────────────────────────
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [matchingData, setMatchingData] = useState<MatchingResponse | null>(null);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [requestTarget, setRequestTarget] = useState<SupervisorRecommendation | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestModalError, setRequestModalError] = useState<string | null>(null);

  // ─── Supervisor / milestone ────────────────────────────────────────────────
  const [editingMilestone, setEditingMilestone] = useState<{
    projectId: number; milestone: any; progress: number; status: string; link: string; note: string;
  } | null>(null);
  const [savingMilestone, setSavingMilestone] = useState(false);
  const [milestoneModalError, setMilestoneModalError] = useState<string | null>(null);
  const [publishedGrade, setPublishedGrade] = useState<any | null>(null);
  const [defenseSchedule, setDefenseSchedule] = useState<any | null>(null);

  // ─── Requests ─────────────────────────────────────────────────────────────
  const [resubmitTarget, setResubmitTarget] = useState<SupervisionRequestItem | null>(null);
  const [resubmitTitle, setResubmitTitle] = useState('');
  const [resubmitDesc, setResubmitDesc] = useState('');
  const [resubmitMsg, setResubmitMsg] = useState('');
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);

  // ─── Load all data ─────────────────────────────────────────────────────────
  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [projRes, topRes, reqRes, profRes, teamRes, availRes, meRes, calRes, phasesRes] = await Promise.all([
        api.get<ProjectItem[]>('/projects'),
        api.get<ProjectTopicItem[]>('/topics'),
        api.get<SupervisionRequestItem[]>('/supervision-requests'),
        api.get<ProfessorProfile[]>('/professors'),
        api.get('/teams/me'),
        api.get('/teams/available-students'),
        api.get('/students/me'),
        api.get<PfeCalendarData>('/analytics/calendar'),
        api.get<CampaignPhasesState>('/analytics/phases').catch(() => ({ data: null })),
      ]);
      setProjects(projRes.data);
      setTopics(topRes.data);
      setRequests(reqRes.data);
      setProfessors(profRes.data);
      setTeamState(teamRes.data);
      setAvailableStudents(availRes.data);
      setStudentProfile(meRes.data);
      setPfeCalendar(calRes.data);
      if (phasesRes?.data) setCampaignPhases(phasesRes.data);
      setEditFullName((meRes.data.full_name || '').replace(' [Fictif]', ''));
      setEditSpec(meRes.data.specialization || '');
      setEditSkills((meRes.data.technical_skills || []).join(', '));
      setEditResearch((meRes.data.research_interests || []).join(', '));
      setEditBio(meRes.data.bio || '');
      setEditProfileVisibility(meRes.data.profile_visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC');
      const missingSkillsOrResearch =
        !Array.isArray(meRes.data.technical_skills) ||
        meRes.data.technical_skills.length === 0 ||
        !Array.isArray(meRes.data.research_interests) ||
        meRes.data.research_interests.length === 0;
      if (missingSkillsOrResearch && !didAutoRedirectProfileRef.current && !searchParams.get('topic')) {
        didAutoRedirectProfileRef.current = true;
        setActiveTab('profile');
      }
      const supProj = projRes.data.find((p) => p.supervisor_id !== null);
      if (supProj) {
        try {
          const [evRes, wsRes] = await Promise.all([
            api.get(`/evaluations/projects/${supProj.id}`),
            api.get(`/projects/${supProj.id}/workspace`),
          ]);
          setPublishedGrade(evRes.data);
          setDefenseSchedule(wsRes.data?.defense_schedule || null);
        } catch {
          setPublishedGrade(null);
          setDefenseSchedule(null);
        }
      } else {
        setPublishedGrade(null);
        setDefenseSchedule(null);
      }
      setSelectedProjectId((prev) => {
        if (prev && projRes.data.some((p) => p.id === prev)) return prev;
        return projRes.data[0]?.id ?? null;
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Auto-open pending public topic
  useEffect(() => {
    if (topics.length === 0) return;
    const urlCode = (searchParams.get('topic') || '').trim();
    const pendingCode = urlCode || (readPublicContext().pendingTopicCode || '').trim();
    if (!pendingCode) return;
    const targetNorm = pendingCode.toLowerCase();
    const matched = topics.find((tp) =>
      (tp.code || '').toLowerCase() === targetNorm || `projet-${tp.id}` === targetNorm
    );
    clearPendingPublicTopic();
    if (urlCode) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('topic');
      setSearchParams(nextParams, { replace: true });
    }
    if (matched) {
      setActiveTab('explore');
      setDetailTopicTarget(matched);
      setBanner({ type: 'info', message: `Sujet ${matched.code || pendingCode} ouvert depuis votre recherche publique.` });
    }
  }, [topics, searchParams, setSearchParams]);

  const loadRecommendations = useCallback(async (projId: number) => {
    setMatchingLoading(true);
    setCompareIds([]);
    try {
      const res = await api.get<MatchingResponse>(`/matching/projects/${projId}/recommendations?include_ineligible=true`);
      setMatchingData(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setMatchingLoading(false);
    }
  }, []);

  const selectedProjHasSupervisor = Boolean(
    projects.find((p) => p.id === selectedProjectId)?.supervisor_id
  );

  useEffect(() => {
    if (activeTab === 'find-supervisor' && selectedProjectId && !selectedProjHasSupervisor) {
      loadRecommendations(selectedProjectId);
    }
  }, [activeTab, selectedProjectId, selectedProjHasSupervisor, loadRecommendations]);

  useEffect(() => {
    if (activeTab === 'supervisor' || activeTab === 'team') {
      loadAll(true);
    }
  }, [activeTab, loadAll]);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  const handleAnalyze = async () => {
    if (description.trim().length < 15) { setBanner({ type: 'error', message: "Veuillez fournir une description d'au moins 15 caractères." }); return; }
    setAnalyzing(true); setBanner(null);
    try {
      const res = await api.post<ProjectAnalysis>('/projects/analyze', { title, description, domain: domain || undefined });
      setAnalysis(res.data); setDomain(res.data.main_domain); setSubdomain(res.data.subdomain || '');
      setSkillsText(res.data.technical_skills.join(', ')); setTechText([...res.data.programming_languages, ...res.data.frameworks].join(', ')); setResearchText(res.data.research_areas.join(', '));
      setBanner({ type: 'info', message: res.data.confidence_note });
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setAnalyzing(false); }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault(); setSubmittingProject(true); setBanner(null);
    const csv = (val: string) => val.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      const res = await api.post<ProjectItem>('/projects', {
        title, description, domain: domain || undefined, subdomain: subdomain || undefined,
        extracted_skills: csv(skillsText), preferred_technologies: csv(techText),
        research_interests: csv(researchText), project_type: projectType,
        team_member_names: projectType === 'TEAM' ? csv(teamMembersText) : [], visibility,
      });
      let sentDirectly = false;
      let directRequestError: string | null = null;
      if (baseTopic && requestBaseProfDirectly && baseTopic.professor_remaining_capacity > 0) {
        try {
          await api.post('/supervision-requests', { project_id: res.data.id, professor_id: baseTopic.professor_id, message: baseProfMessage.trim() || `Bonjour ${baseTopic.professor_name}, je souhaite travailler avec vous sur votre sujet proposé « ${baseTopic.title} ».` });
          sentDirectly = true;
        } catch (reqErr) {
          directRequestError = `Projet enregistré, mais la demande directe a échoué : ${extractErrorMessage(reqErr)}`;
        }
      }
      if (directRequestError) {
        setBanner({ type: 'error', message: directRequestError });
      } else {
        setBanner({ type: 'success', message: sentDirectly && baseTopic ? `Projet enregistré et demande envoyée à ${baseTopic.professor_name} !` : `Projet « ${res.data.title} » enregistré avec succès. Découvrez les encadrants recommandés !` });
      }
      setSelectedProjectId(res.data.id); setTitle(''); setDescription(''); setDomain(''); setSubdomain(''); setSkillsText(''); setTechText(''); setResearchText(''); setAnalysis(null); setBaseTopic(null); setBaseProfMessage('');
      await loadAll(true); await refreshNotifications();
      if (sentDirectly) { setActiveTab('requests'); } else { setActiveTab('find-supervisor'); await loadRecommendations(res.data.id); }
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSubmittingProject(false); }
  };

  const handleDirectApplyTopic = async () => {
    if (!applyTopicTarget) return;
    const currentSupervised = projects.find((p) => p.supervisor_id !== null) || null;
    if (currentSupervised) {
      setApplyTopicError(`Vous disposez déjà d'un projet PFE (« ${currentSupervised.title} ») encadré par ${currentSupervised.supervisor_name}. Vous ne pouvez pas postuler à un autre sujet.`);
      return;
    }
    if (campaignPhases && !campaignPhases.topic_selection_open) {
      setApplyTopicError('La phase de choix de sujet est clôturée.');
      return;
    }
    setApplyingTopic(true); setApplyTopicError(null); setBanner(null);
    let createdProjectId: number | null = null;
    try {
      const projRes = await api.post<ProjectItem>('/projects', { title: applyTopicTarget.title, description: applyTopicTarget.description, domain: applyTopicTarget.domain, extracted_skills: applyTopicTarget.required_skills, preferred_technologies: applyTopicTarget.required_technologies, project_type: teamState?.in_team ? 'TEAM' : 'INDIVIDUAL', visibility: 'PRIVATE' });
      createdProjectId = projRes.data.id;
      await api.post('/supervision-requests', { project_id: projRes.data.id, professor_id: applyTopicTarget.professor_id, message: applyTopicMessage.trim() || `Bonjour ${applyTopicTarget.professor_name}, je souhaite travailler avec vous sur le sujet proposé « ${applyTopicTarget.title} ».` });
      setBanner({ type: 'success', message: `Projet créé et demande envoyée à ${applyTopicTarget.professor_name} !` });
      setSelectedProjectId(projRes.data.id); setApplyTopicTarget(null); setApplyTopicMessage(''); setApplyTopicError(null);
      await loadAll(true); await refreshNotifications(); setActiveTab('requests');
    } catch (err) {
      const msg = extractErrorMessage(err); setApplyTopicError(msg);
      if (createdProjectId) { setSelectedProjectId(createdProjectId); await loadAll(true); }
    } finally { setApplyingTopic(false); }
  };

  const handleSendRequest = async () => {
    if (!selectedProjectId || !requestTarget) return;
    const currentSupervised = projects.find((p) => p.supervisor_id !== null) || null;
    if (currentSupervised) {
      setRequestModalError(`Vous disposez déjà d'un projet PFE (« ${currentSupervised.title} ») encadré par ${currentSupervised.supervisor_name}. Vous ne pouvez pas solliciter un autre encadrant.`);
      return;
    }
    setSendingRequest(true); setRequestModalError(null);
    try {
      await api.post('/supervision-requests', { project_id: selectedProjectId, professor_id: requestTarget.professor_id, message: requestMessage.trim() || `Bonjour ${requestTarget.full_name}, je souhaite solliciter votre encadrement pour mon projet PFE.` });
      setBanner({ type: 'success', message: `Demande d'encadrement envoyée à ${requestTarget.full_name}.` });
      setRequestTarget(null); setRequestMessage(''); setRequestModalError(null);
      await loadAll(true); await refreshNotifications();
    } catch (err) { setRequestModalError(extractErrorMessage(err)); }
    finally { setSendingRequest(false); }
  };

  const openEditProjectModal = (p: ProjectItem) => {
    setEditProjError(null);
    setEditProjectTarget(p);
    setEditProjTitle(p.title);
    setEditProjDesc(p.description);
    setEditProjDomain(p.domain || '');
    setEditProjSubdomain(p.subdomain || '');
    setEditProjSkills((p.extracted_skills || []).join(', '));
    setEditProjTech((p.preferred_technologies || []).join(', '));
    setEditProjResearch((p.research_interests || []).join(', '));
    setEditProjVisibility(p.visibility || 'PRIVATE');
  };

  const handleSaveEditProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProjectTarget) return;
    setSavingEditProj(true);
    setEditProjError(null);
    const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);
    try {
      await api.put(`/projects/${editProjectTarget.id}`, {
        title: editProjTitle.trim(),
        description: editProjDesc.trim(),
        domain: editProjDomain.trim() || undefined,
        subdomain: editProjSubdomain.trim() || undefined,
        extracted_skills: csv(editProjSkills),
        preferred_technologies: csv(editProjTech),
        research_interests: csv(editProjResearch),
        visibility: editProjVisibility,
      });
      setEditProjectTarget(null);
      setBanner({ type: 'success', message: 'Projet PFE mis à jour avec succès.' });
      await loadAll(true);
    } catch (err) {
      setEditProjError(extractErrorMessage(err));
    } finally {
      setSavingEditProj(false);
    }
  };

  const handleCancelRequest = async (reqId: number) => {
    setConfirmAction({
      title: "Annuler cette demande d'encadrement ?",
      message: "Votre demande en attente sera retirée et l'enseignant ne pourra plus l'accepter.",
      confirmLabel: 'Annuler la demande',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.post(`/supervision-requests/${reqId}/cancel`);
          setBanner({ type: 'info', message: 'Demande annulée.' });
          await loadAll(true);
        } catch (err) {
          setBanner({ type: 'error', message: extractErrorMessage(err) });
        }
      },
    });
  };

  const handleResubmitRequest = async () => {
    if (!resubmitTarget) return;
    setResubmitting(true); setResubmitError(null);
    try {
      await api.post(`/supervision-requests/${resubmitTarget.id}/resubmit`, { updated_title: resubmitTitle.trim() || undefined, updated_description: resubmitDesc.trim() || undefined, student_message: resubmitMsg.trim() || undefined });
      setResubmitTarget(null); setResubmitError(null);
      setBanner({ type: 'success', message: 'Projet mis à jour et demande resoumise !' });
      await loadAll(true); await refreshNotifications();
    } catch (err) { setResubmitError(extractErrorMessage(err)); }
    finally { setResubmitting(false); }
  };

  const handleSaveMilestoneModal = async () => {
    if (!editingMilestone) return;
    setSavingMilestone(true); setMilestoneModalError(null);
    try {
      await api.patch(`/projects/${editingMilestone.projectId}/milestones/${editingMilestone.milestone.id}`, { status: editingMilestone.status, deliverable_link: editingMilestone.link.trim() || undefined, student_note: editingMilestone.note.trim() || undefined });
      setBanner({ type: 'success', message: "Livrable et note enregistrés. L'encadrant mettra à jour le pourcentage d'avancement." });
      setEditingMilestone(null); setMilestoneModalError(null); await loadAll(true);
    } catch (err) { setMilestoneModalError(extractErrorMessage(err)); }
    finally { setSavingMilestone(false); }
  };

  const handleToggleRecommendedTopics = async () => {
    if (recommendedOnly) { setRecommendedOnly(false); setTopicPage(1); return; }
    setLoadingRecTopics(true);
    try { const res = await api.get('/topics/recommended?limit=30'); setRecommendedTopics(res.data.items || []); setRecommendedOnly(true); setTopicPage(1); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setLoadingRecTopics(false); }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teamState?.in_team || teamState?.can_create_team === false) { setBanner({ type: 'error', message: 'Vous avez déjà créé ou rejoint un groupe PFE.' }); return; }
    if (teamName.trim().length < 3) return;
    setCreatingTeam(true); setBanner(null);
    try {
      const res = await api.post('/teams', { name: teamName.trim(), max_size: teamMaxSize });
      setTeamName(''); setTeamState((prev: any) => prev ? { ...prev, in_team: true, can_create_team: false, team: res.data } : { in_team: true, can_create_team: false, team: res.data });
      setBanner({ type: 'success', message: teamMaxSize === 1 ? 'Monôme enregistré !' : 'Groupe PFE créé !' });
      await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setCreatingTeam(false); }
  };

  const handleInviteStudent = async (studentId: number, fullName: string) => {
    if (!teamState?.team?.id) return;
    setInvitingStudentId(studentId); setBanner(null);
    try {
      await api.post(`/teams/${teamState.team.id}/invite`, { invited_student_id: studentId, message: inviteMessage.trim() });
      setInviteMessage(''); setBanner({ type: 'success', message: `Invitation envoyée à ${fullName}.` }); await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setInvitingStudentId(null); }
  };

  const executeRespondTeamInvitation = async (invitationId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    setBanner(null);
    try {
      await api.post(`/teams/invitations/${invitationId}/respond`, { decision });
      setBanner({ type: decision === 'ACCEPTED' ? 'success' : 'info', message: decision === 'ACCEPTED' ? 'Invitation acceptée ! Vous faites désormais partie de ce groupe PFE.' : 'Invitation déclinée.' });
      await loadAll(true); await refreshNotifications();
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleRespondTeamInvitation = async (invitationId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    if (decision === 'ACCEPTED') {
      setConfirmAction({
        title: 'Rejoindre définitivement ce groupe PFE ?',
        message: "Une fois l'invitation acceptée, votre appartenance au groupe est verrouillée et les autres invitations en attente seront annulées.",
        confirmLabel: 'Accepter et rejoindre',
        variant: 'primary',
        onConfirm: () => executeRespondTeamInvitation(invitationId, 'ACCEPTED'),
      });
      return;
    }
    await executeRespondTeamInvitation(invitationId, decision);
  };

  const handleCancelTeamInvitation = async (invitationId: number) => {
    setBanner(null);
    try { await api.post(`/teams/invitations/${invitationId}/cancel`); setBanner({ type: 'info', message: 'Invitation annulée.' }); await loadAll(true); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setSavingProfile(true); setBanner(null);
    const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);
    const academicYear = editSpec.startsWith('Licence 3') ? 'Licence 3 - 2026/2027' : 'Master 2 - 2026/2027';
    try {
      const payload: Record<string, any> = { full_name: editFullName.trim(), technical_skills: csv(editSkills), research_interests: csv(editResearch), bio: editBio.trim(), profile_visibility: editProfileVisibility };
      if (!teamState?.in_team && editSpec) { payload.specialization = editSpec; payload.academic_year = academicYear; }
      await api.put('/students/me', payload);
      setRecommendedOnly(false); setRecommendedTopics([]);
      setBanner({ type: 'success', message: 'Profil mis à jour ! Vos recommandations IA tiennent désormais compte de vos nouvelles compétences.' });
      await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
    finally { setSavingProfile(false); }
  };

  // ─── Computed values ───────────────────────────────────────────────────────
  const supervisedProject = projects.find((p) => p.supervisor_id !== null) || null;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const pendingTeamInvitesCount = (teamState?.incoming_invitations || []).filter((inv: any) => inv.status === 'PENDING').length;
  const hasActiveProject = Boolean(teamState?.has_active_project || projects.length > 0);
  const teamPhaseClosed = campaignPhases ? !campaignPhases.team_formation_open : false;
  const topicPhaseClosed = campaignPhases ? !campaignPhases.topic_selection_open : false;
  const isProfileIncomplete = Boolean(
    studentProfile &&
      (!Array.isArray(studentProfile.technical_skills) ||
        studentProfile.technical_skills.length === 0 ||
        !Array.isArray(studentProfile.research_interests) ||
        studentProfile.research_interests.length === 0)
  );
  const comparedProfessors = (matchingData?.recommendations || []).filter((r) => compareIds.includes(r.professor_id));

  // ─── Navigation (5 clean logical groups following the student PFE journey) ──
  const navGroups: NavGroup[] = [
    {
      section: 'ACCUEIL',
      items: [{ id: 'overview', label: 'Accueil', icon: <LayoutDashboard className="h-4 w-4" /> }],
    },
    {
      section: 'EXPLORER',
      label: 'Explorer',
      items: [
        ...(!topicPhaseClosed ? [{ id: 'explore', label: 'Sujets Proposés', icon: <Compass className="h-4 w-4" /> }] : []),
        { id: 'professors', label: 'Enseignants', icon: <Users className="h-4 w-4" /> },
      ],
    },
    {
      section: 'MON PFE',
      label: 'Mon PFE',
      items: [
        ...(!teamPhaseClosed
          ? [{ id: 'team', label: 'Mon Groupe', icon: <UserPlus className="h-4 w-4" />, badge: pendingTeamInvitesCount }]
          : []),
        { id: 'projects', label: 'Mon Projet', icon: <FolderPlus className="h-4 w-4" />, badge: projects.length },
        { id: 'supervisor', label: 'Soutenance & Suivi', icon: <UserCheck className="h-4 w-4" /> },
      ],
    },
    {
      section: 'ENCADREMENT',
      label: 'Encadrement',
      items: [
        { id: 'find-supervisor', label: 'Matching IA', icon: <Sparkles className="h-4 w-4" /> },
        { id: 'requests', label: 'Mes Demandes', icon: <ClipboardList className="h-4 w-4" />, badge: pendingCount },
      ],
    },
    {
      section: 'PROFIL',
      items: [{ id: 'profile', label: 'Mon Profil', icon: <SlidersHorizontal className="h-4 w-4" /> }],
    },
  ];
  const navItems: NavItem[] = navGroups.flatMap((g) => g.items);

  const dynamicTitle: Record<string, string> = {
    overview: 'Espace Étudiant',
    team: 'Mon Groupe PFE',
    projects: 'Mon Projet PFE',
    explore: 'Sujets Proposés',
    professors: `Enseignants`,
    'find-supervisor': 'Matching IA',
    requests: `Mes Demandes (${requests.length})`,
    supervisor: 'Mon Suivi PFE',
    profile: 'Mon Profil',
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <AppShell
      navItems={navItems}
      navGroups={navGroups}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle={dynamicTitle[activeTab] || 'Espace Étudiant'}
      pageSubtitle={activeTab === 'overview' ? `Bienvenue, ${user?.full_name.replace(' [Fictif]', '') || ''}` : undefined}
      topNotice={
        !loading && isProfileIncomplete && activeTab !== 'profile' ? (
          <div
            role="alert"
            className="border-t border-amber-300/70 bg-amber-50 text-amber-950"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-4 lg:px-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>
                  <strong>Profil incomplet :</strong> ajoutez vos compétences dans{' '}
                  <strong>Mon Profil</strong> pour activer le Matching IA.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="rounded-[4px] bg-[#2E8BC0] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#2374A3]"
              >
                Compléter mon profil
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {banner && (
        <ToastNotification type={banner.type} message={banner.message} onDismiss={() => setBanner(null)} />
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'overview' && (
            <OverviewTab
              projects={projects} topicsCount={topics.length} requests={requests} teamState={teamState}
              defenseSchedule={defenseSchedule} pfeCalendar={pfeCalendar}
              campaignPhases={campaignPhases} supervisedProject={supervisedProject}
              pendingTeamInvitesCount={pendingTeamInvitesCount} onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'team' && (
            <TeamTab
              teamState={teamState} availableStudents={availableStudents}
              pfeCalendar={pfeCalendar} teamPhaseClosed={teamPhaseClosed}
              hasActiveProject={hasActiveProject} supervisedProject={supervisedProject}
              teamName={teamName} teamMaxSize={teamMaxSize} creatingTeam={creatingTeam}
              studentSearch={studentSearch} inviteMessage={inviteMessage}
              invitingStudentId={invitingStudentId}
              onTeamNameChange={setTeamName} onTeamMaxSizeChange={setTeamMaxSize}
              onCreateTeam={handleCreateTeam} onStudentSearchChange={setStudentSearch}
              onInviteMessageChange={setInviteMessage} onInviteStudent={handleInviteStudent}
              onRespondInvitation={handleRespondTeamInvitation}
              onCancelInvitation={handleCancelTeamInvitation} onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'projects' && (
            <StudentProjectsTab
              projects={projects} teamState={teamState} pfeCalendar={pfeCalendar}
              topicPhaseClosed={topicPhaseClosed} hasActiveProject={hasActiveProject}
              baseTopic={baseTopic} requestBaseProfDirectly={requestBaseProfDirectly}
              baseProfMessage={baseProfMessage} title={title} description={description}
              domain={domain} subdomain={subdomain} skillsText={skillsText} techText={techText}
              researchText={researchText} projectType={projectType} teamMembersText={teamMembersText}
              visibility={visibility} analysis={analysis} analyzing={analyzing}
              submittingProject={submittingProject}
              onTitleChange={setTitle} onDescriptionChange={setDescription}
              onDomainChange={setDomain} onSubdomainChange={setSubdomain}
              onSkillsTextChange={setSkillsText} onTechTextChange={setTechText}
              onResearchTextChange={setResearchText} onProjectTypeChange={setProjectType}
              onTeamMembersTextChange={setTeamMembersText} onVisibilityChange={setVisibility}
              onAnalyze={handleAnalyze} onCreateProject={handleCreateProject}
              onDetachBaseTopic={() => setBaseTopic(null)}
              onRequestBaseProfChange={setRequestBaseProfDirectly}
              onBaseProfMessageChange={setBaseProfMessage}
              onEditProject={openEditProjectModal}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'explore' && (
            <ExploreTab
              topics={topics} professors={professors} pfeCalendar={pfeCalendar}
              topicPhaseClosed={topicPhaseClosed} hasActiveProject={hasActiveProject}
              supervisedProject={supervisedProject}
              recommendedOnly={recommendedOnly} recommendedTopics={recommendedTopics}
              loadingRecTopics={loadingRecTopics} topicDomainFilter={topicDomainFilter}
              topicSkillFilter={topicSkillFilter} topicLevelFilter={topicLevelFilter}
              topicPage={topicPage} TOPICS_PER_PAGE={TOPICS_PER_PAGE} teamState={teamState}
              onToggleRecommended={handleToggleRecommendedTopics}
              onDomainFilterChange={setTopicDomainFilter}
              onSkillFilterChange={setTopicSkillFilter}
              onLevelFilterChange={setTopicLevelFilter}
              onPageChange={setTopicPage}
              onResetFilters={() => { setTopicDomainFilter(''); setTopicSkillFilter(''); setTopicLevelFilter(''); setTopicPage(1); }}
              onViewDetails={setDetailTopicTarget}
              onUseAsBasis={(tp) => {
                const { cleanTitle } = extractCodeAndTitle(tp);
                setBaseTopic(tp);
                setRequestBaseProfDirectly(tp.professor_remaining_capacity > 0);
                setBaseProfMessage(`Bonjour ${tp.professor_name}, je souhaite utiliser votre sujet « ${cleanTitle} » comme base et solliciter votre encadrement.`);
                setTitle(cleanTitle); setDescription(tp.description); setDomain(tp.domain);
                setSkillsText(tp.required_skills.join(', ')); setTechText(tp.required_technologies.join(', '));
                setActiveTab('projects');
                setBanner({ type: 'info', message: `Sujet de ${tp.professor_name} chargé comme base. Adaptez-le si besoin puis envoyez-lui directement la demande.` });
              }}
              onApplyTopic={(tp) => {
                const { cleanTitle } = extractCodeAndTitle(tp);
                setApplyTopicTarget(tp);
                setApplyTopicMessage(`Bonjour ${tp.professor_name}, je suis très intéressé(e) par votre sujet proposé « ${cleanTitle} » et je souhaite le réaliser sous votre encadrement.`);
              }}
              onSelectProfProfile={setSelectedProfProfile}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'professors' && (
            <ProfessorsTab
              professors={professors} topics={topics} supervisedProject={supervisedProject} profSearch={profSearch}
              profDomainFilter={profDomainFilter} profAvailOnly={profAvailOnly}
              profPage={profPage} PROFS_PER_PAGE={PROFS_PER_PAGE}
              onSearchChange={setProfSearch} onDomainFilterChange={setProfDomainFilter}
              onAvailOnlyChange={setProfAvailOnly} onPageChange={setProfPage}
              onSelectProfProfile={setSelectedProfProfile} onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'find-supervisor' && (
            <MatchingTab
              projects={projects} requests={requests} supervisedProject={supervisedProject} selectedProjectId={selectedProjectId}
              matchingData={matchingData} matchingLoading={matchingLoading}
              compareIds={compareIds}
              onProjectSelect={(id) => { setSelectedProjectId(id); loadRecommendations(id); }}
              onCompareToggle={(profId) => setCompareIds((prev) => prev.includes(profId) ? prev.filter((id) => id !== profId) : prev.length < 3 ? [...prev, profId] : prev)}
              onShowCompareModal={() => setShowCompareModal(true)}
              onOpenRequestModal={(rec) => {
                if (supervisedProject) {
                  setBanner({
                    type: 'info',
                    message: `Vous disposez déjà d'un projet PFE (« ${supervisedProject.title} ») encadré par ${supervisedProject.supervisor_name}.`,
                  });
                  return;
                }
                setRequestModalError(null); setRequestTarget(rec);
                setRequestMessage(`Bonjour ${rec.full_name}, mon projet « ${matchingData?.project_title} » correspond à votre expertise (${rec.matched_skills.slice(0, 3).join(', ')}). Je souhaite solliciter votre encadrement.`);
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'requests' && (
            <RequestsTab
              requests={requests}
              supervisedProject={supervisedProject}
              onCancelRequest={handleCancelRequest}
              onOpenResubmitModal={(r) => {
                setResubmitError(null); setResubmitTarget(r);
                setResubmitTitle(r.project_title); setResubmitDesc(r.project_description || '');
                setResubmitMsg(`Bonjour ${r.professor_name}, j'ai pris en compte vos remarques et mis à jour mon projet.`);
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'supervisor' && (
            <SupervisorTab
              supervisedProject={supervisedProject} defenseSchedule={defenseSchedule}
              publishedGrade={publishedGrade}
              onOpenMilestoneModal={(projectId, milestone) => {
                setMilestoneModalError(null);
                setEditingMilestone({ projectId, milestone, progress: milestone.progress_pct,
                  status: milestone.status === 'NOT_STARTED' ? 'IN_PROGRESS' : milestone.status === 'REVISION_REQUESTED' ? 'SUBMITTED' : milestone.status,
                  link: milestone.deliverable_link || '', note: milestone.student_note || '' });
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileTab
              studentProfile={studentProfile} user={user} teamState={teamState}
              editFullName={editFullName} editSpec={editSpec} editSkills={editSkills}
              editResearch={editResearch} editBio={editBio}
              editProfileVisibility={editProfileVisibility} savingProfile={savingProfile}
              onFullNameChange={setEditFullName} onSpecChange={setEditSpec}
              onSkillsChange={setEditSkills} onResearchChange={setEditResearch}
              onBioChange={setEditBio} onVisibilityChange={setEditProfileVisibility}
              onSaveProfile={handleSaveStudentProfile}
            />
          )}
        </>
      )}

      {/* ─── Modals (extracted to StudentModals.tsx) ────────────────────────── */}
      <StudentModals
        topics={topics}
        hasActiveProject={hasActiveProject}
        topicPhaseClosed={topicPhaseClosed}
        supervisedProject={supervisedProject}
        detailTopicTarget={detailTopicTarget}
        onCloseDetailTopic={() => setDetailTopicTarget(null)}
        onApplyFromDetail={(target, message) => {
          setDetailTopicTarget(null);
          setApplyTopicTarget(target);
          setApplyTopicMessage(message);
        }}
        selectedProfProfile={selectedProfProfile}
        onCloseProfProfile={() => setSelectedProfProfile(null)}
        onApplyFromProfProfile={(target, message) => {
          setSelectedProfProfile(null);
          setApplyTopicTarget(target);
          setApplyTopicMessage(message);
        }}
        editingMilestone={editingMilestone}
        milestoneModalError={milestoneModalError}
        savingMilestone={savingMilestone}
        onChangeEditingMilestone={setEditingMilestone}
        onDismissMilestoneError={() => setMilestoneModalError(null)}
        onSaveMilestoneModal={handleSaveMilestoneModal}
        resubmitTarget={resubmitTarget}
        resubmitTitle={resubmitTitle}
        resubmitDesc={resubmitDesc}
        resubmitMsg={resubmitMsg}
        resubmitting={resubmitting}
        resubmitError={resubmitError}
        onCloseResubmit={() => { setResubmitTarget(null); setResubmitError(null); }}
        onDismissResubmitError={() => setResubmitError(null)}
        onChangeResubmitTitle={setResubmitTitle}
        onChangeResubmitDesc={setResubmitDesc}
        onChangeResubmitMsg={setResubmitMsg}
        onSubmitResubmit={handleResubmitRequest}
        applyTopicTarget={applyTopicTarget}
        applyTopicMessage={applyTopicMessage}
        applyingTopic={applyingTopic}
        applyTopicError={applyTopicError}
        onCloseApplyTopic={() => { setApplyTopicTarget(null); setApplyTopicError(null); }}
        onDismissApplyTopicError={() => setApplyTopicError(null)}
        onChangeApplyTopicMessage={setApplyTopicMessage}
        onDirectApplyTopic={handleDirectApplyTopic}
        requestTarget={requestTarget}
        requestMessage={requestMessage}
        sendingRequest={sendingRequest}
        requestModalError={requestModalError}
        onCloseRequestTarget={() => { setRequestTarget(null); setRequestModalError(null); }}
        onDismissRequestModalError={() => setRequestModalError(null)}
        onChangeRequestMessage={setRequestMessage}
        onSendRequest={handleSendRequest}
        showCompareModal={showCompareModal}
        comparedProfessors={comparedProfessors}
        onCloseCompareModal={() => setShowCompareModal(false)}
        editProjectTarget={editProjectTarget}
        editProjTitle={editProjTitle}
        editProjDesc={editProjDesc}
        editProjDomain={editProjDomain}
        editProjSubdomain={editProjSubdomain}
        editProjSkills={editProjSkills}
        editProjTech={editProjTech}
        editProjResearch={editProjResearch}
        editProjVisibility={editProjVisibility}
        savingEditProj={savingEditProj}
        editProjError={editProjError}
        onCloseEditProject={() => { setEditProjectTarget(null); setEditProjError(null); }}
        onDismissEditProjError={() => setEditProjError(null)}
        onChangeEditProjTitle={setEditProjTitle}
        onChangeEditProjDesc={setEditProjDesc}
        onChangeEditProjDomain={setEditProjDomain}
        onChangeEditProjSubdomain={setEditProjSubdomain}
        onChangeEditProjSkills={setEditProjSkills}
        onChangeEditProjTech={setEditProjTech}
        onChangeEditProjResearch={setEditProjResearch}
        onChangeEditProjVisibility={setEditProjVisibility}
        onSaveEditProject={handleSaveEditProject}
        confirmAction={confirmAction}
        confirmBusy={confirmBusy}
        onCancelConfirm={() => { if (!confirmBusy) setConfirmAction(null); }}
        onExecuteConfirm={async () => {
          if (!confirmAction) return;
          setConfirmBusy(true);
          try {
            await confirmAction.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmAction(null);
          }
        }}
      />
    </AppShell>
  );
};
