import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ClipboardList, Compass, FolderPlus,
  LayoutDashboard, Send, SlidersHorizontal,
  Sparkles, UserCheck, UserPlus, Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavItem } from '../../components/layout/AppShell';
import { AlertBanner, Badge, Button, ConfirmModal, DashboardSkeleton, Modal, ToastNotification } from '../../components/ui';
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

// ─── Topic detail modal (extracted for clarity) ───────────────────────────────
const extractCodeAndTitle = (tp: ProjectTopicItem) => {
  const m = tp.title.match(/^\[(projet-\d+)\]\s*(.*)$/i);
  if (m) return { code: (tp.code || m[1]).toLowerCase(), cleanTitle: m[2] };
  return { code: tp.code || `projet-${tp.id}`, cleanTitle: tp.title };
};
const extractTargetPills = (profileText: string): string[] => {
  const cleaned = profileText.replace(/^Destiné à\s*:\s*/i, '').replace(/\(.*?\)/g, '').trim();
  if (!cleaned) return ['tous les niveaux'];
  const parts = cleaned.split(/[,/]+/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
};
const formatTopicTeamLabel = (tp: ProjectTopicItem): string | null => {
  if (tp.min_team_size === undefined || tp.max_team_size === undefined) return null;
  if (tp.min_team_size === tp.max_team_size) return `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`;
  return `${tp.min_team_size}–${tp.max_team_size} étudiants`;
};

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
  const [profInterests, setProfInterests] = useState<any[]>([]);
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
  const [feedbackSent, setFeedbackSent] = useState<Record<number, string>>({});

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
      const [projRes, topRes, reqRes, intRes, profRes, teamRes, availRes, meRes, calRes, phasesRes] = await Promise.all([
        api.get<ProjectItem[]>('/projects'),
        api.get<ProjectTopicItem[]>('/topics'),
        api.get<SupervisionRequestItem[]>('/supervision-requests'),
        api.get('/students/me/professor-interests'),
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
      setProfInterests(intRes.data);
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

  useEffect(() => {
    if (activeTab === 'find-supervisor' && selectedProjectId) loadRecommendations(selectedProjectId);
    if (activeTab === 'supervisor' || activeTab === 'team') loadAll(true);
  }, [activeTab, selectedProjectId, loadRecommendations, loadAll]);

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

  const handleSendFeedback = async (profId: number, rating: string, score: number) => {
    if (!selectedProjectId) return;
    try { await api.post('/matching/feedback', { project_id: selectedProjectId, professor_id: profId, rating, displayed_score: score }); setFeedbackSent((prev) => ({ ...prev, [profId]: rating })); }
    catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
  };

  const handleRespondInterest = async (interestId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    try {
      await api.post(`/students/me/professor-interests/${interestId}/respond`, { decision });
      setBanner({ type: decision === 'ACCEPTED' ? 'success' : 'info', message: decision === 'ACCEPTED' ? "Intérêt accepté. Vous pouvez maintenant envoyer une demande officielle." : "Manifestation d'intérêt déclinée." });
      await loadAll(true);
    } catch (err) { setBanner({ type: 'error', message: extractErrorMessage(err) }); }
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

  // ─── Navigation ────────────────────────────────────────────────────────────
  const navItems: NavItem[] = [
    { id: 'overview', label: 'Accueil', icon: <LayoutDashboard className="h-4 w-4" /> },
    ...(!teamPhaseClosed ? [{ id: 'team', label: 'Mon Groupe', icon: <UserPlus className="h-4 w-4" />, badge: pendingTeamInvitesCount }] : []),
    ...(!topicPhaseClosed ? [{ id: 'explore', label: 'Sujets Proposés', icon: <Compass className="h-4 w-4" /> }] : []),
    { id: 'professors', label: 'Enseignants', icon: <Users className="h-4 w-4" /> },
    { id: 'projects', label: 'Mon Projet', icon: <FolderPlus className="h-4 w-4" />, badge: projects.length },
    { id: 'find-supervisor', label: 'Matching IA', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'requests', label: 'Mes Demandes', icon: <ClipboardList className="h-4 w-4" />, badge: pendingCount },
    { id: 'supervisor', label: 'Soutenance & Suivi', icon: <UserCheck className="h-4 w-4" /> },
    { id: 'profile', label: 'Mon Profil', icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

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
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle={dynamicTitle[activeTab] || 'ESPACE ÉTUDIANT — PFE CONNECT'}
      pageSubtitle={activeTab === 'explore' ? undefined : `Bienvenue, ${user?.full_name.replace(' [Fictif]', '') || ''}`}
    >
      {banner && (
        <ToastNotification type={banner.type} message={banner.message} onDismiss={() => setBanner(null)} />
      )}

      {!loading && isProfileIncomplete && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-red-300 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-xs text-red-950 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-bold text-red-900">
                Profil incomplet — Remplissez vos informations pour activer le Matching IA
              </div>
              <p className="mt-0.5 text-red-800">
                Ajoutez vos compétences techniques et vos centres d&apos;intérêt dans{' '}
                <strong>Mon Profil</strong> pour obtenir des recommandations précises de sujets et
                d&apos;encadrants.
              </p>
            </div>
          </div>
          {activeTab !== 'profile' ? (
            <Button size="sm" variant="danger" onClick={() => setActiveTab('profile')}>
              Compléter mon profil
            </Button>
          ) : (
            <Badge variant="red">À compléter ci-dessous</Badge>
          )}
        </div>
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
              onFillMedical={() => { setBaseTopic(null); setTitle("Classification d'images médicales par Deep Learning et IA explicable"); setDescription('Develop a deep learning application for medical image classification using CNN architectures, PyTorch, and explainable AI (Grad-CAM) to assist clinicians in diagnostic interpretation.'); }}
              onFillTrustworthyAi={() => { setBaseTopic(null); setTitle('Trustworthy AI : Audit de biais, robustesse adversariale et apprentissage fédéré'); setDescription("Conception d'un framework Trustworthy AI (IA de confiance) en Python et PyTorch évaluant l'équité algorithmique (fairness), la robustesse adversariale, la confidentialité différentielle (privacy-preserving AI) et l'explicabilité SHAP."); }}
              onEditProject={openEditProjectModal}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'explore' && (
            <ExploreTab
              topics={topics} professors={professors} pfeCalendar={pfeCalendar}
              topicPhaseClosed={topicPhaseClosed} hasActiveProject={hasActiveProject}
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
              professors={professors} topics={topics} profSearch={profSearch}
              profDomainFilter={profDomainFilter} profAvailOnly={profAvailOnly}
              profPage={profPage} PROFS_PER_PAGE={PROFS_PER_PAGE}
              onSearchChange={setProfSearch} onDomainFilterChange={setProfDomainFilter}
              onAvailOnlyChange={setProfAvailOnly} onPageChange={setProfPage}
              onSelectProfProfile={setSelectedProfProfile}
            />
          )}

          {activeTab === 'find-supervisor' && (
            <MatchingTab
              projects={projects} requests={requests} selectedProjectId={selectedProjectId}
              matchingData={matchingData} matchingLoading={matchingLoading}
              compareIds={compareIds} feedbackSent={feedbackSent}
              onProjectSelect={(id) => { setSelectedProjectId(id); loadRecommendations(id); }}
              onCompareToggle={(profId) => setCompareIds((prev) => prev.includes(profId) ? prev.filter((id) => id !== profId) : prev.length < 3 ? [...prev, profId] : prev)}
              onShowCompareModal={() => setShowCompareModal(true)}
              onOpenRequestModal={(rec) => {
                setRequestModalError(null); setRequestTarget(rec);
                setRequestMessage(`Bonjour ${rec.full_name}, mon projet « ${matchingData?.project_title} » correspond à votre expertise (${rec.matched_skills.slice(0, 3).join(', ')}). Je souhaite solliciter votre encadrement.`);
              }}
              onSendFeedback={handleSendFeedback}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'requests' && (
            <RequestsTab
              requests={requests} profInterests={profInterests}
              onCancelRequest={handleCancelRequest}
              onOpenResubmitModal={(r) => {
                setResubmitError(null); setResubmitTarget(r);
                setResubmitTitle(r.project_title); setResubmitDesc(r.project_description || '');
                setResubmitMsg(`Bonjour ${r.professor_name}, j'ai pris en compte vos remarques et mis à jour mon projet.`);
              }}
              onRespondInterest={handleRespondInterest}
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

      {/* ─── Modals ─────────────────────────────────────────────────────────── */}

      {/* Topic Detail Modal */}
      <Modal
        open={Boolean(detailTopicTarget)}
        title="Fiche Détaillée du Sujet PFE"
        onClose={() => setDetailTopicTarget(null)}
        maxWidth="max-w-3xl"
      >
        {detailTopicTarget && (() => {
          const tp = detailTopicTarget;
          const { code, cleanTitle } = extractCodeAndTitle(tp);
          const pills = extractTargetPills(tp.preferred_student_profile);
          const extraDomains = (tp.domains || []).filter((d) => d.toLowerCase() !== tp.domain.toLowerCase());
          const teamLabel = formatTopicTeamLabel(tp);
          const prefSkills = tp.preferred_skills || [];
          const keywords = tp.keywords || [];
          const deliverables = tp.expected_deliverables || [];
          const showProblem = Boolean(tp.problem_statement?.trim()) && tp.problem_statement?.trim() !== tp.description.trim();
          return (
            <div className="space-y-4 text-xs">
              <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <Badge variant="navy">{code}</Badge>
                  <Badge variant="teal">{tp.domain}</Badge>
                  {extraDomains.map((d) => (
                    <Badge key={d} variant="neutral">{d}</Badge>
                  ))}
                  {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                  {pills.map((pl, i) => <span key={i} className="univ-pill">{pl}</span>)}
                </div>
                <h3 className="text-base font-bold text-[#2C4B7C]">{cleanTitle}</h3>
                <div className="mt-1.5 text-slate-600">
                  Encadrant : <strong>{tp.professor_name}</strong> · Places libres :{' '}
                  <strong>{tp.professor_remaining_capacity}</strong> · Capacité sujet :{' '}
                  <strong>{tp.available_capacity}</strong>
                </div>
              </div>

              {showProblem && (
                <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
                  <div className="font-bold text-[#2C4B7C] mb-1">Problématique scientifique</div>
                  <p className="text-[13px] leading-relaxed text-slate-700">{tp.problem_statement}</p>
                </div>
              )}

              <div className="rounded border border-[#D8DEE6] bg-white p-3.5">
                <div className="font-bold text-[#374A67] mb-1">Description &amp; Objectifs du PFE</div>
                <p className="text-[13px] leading-relaxed text-slate-700">{tp.description}</p>
                {tp.expected_objectives && (
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Objectifs :</strong> {tp.expected_objectives}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Compétences requises</div>
                  <div className="flex flex-wrap gap-1">
                    {tp.required_skills.map((sk) => (
                      <Badge key={sk} variant="neutral">{sk}</Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Technologies &amp; Outils</div>
                  <div className="flex flex-wrap gap-1">
                    {tp.required_technologies.length > 0 ? (
                      tp.required_technologies.map((tech) => (
                        <Badge key={tech} variant="teal">{tech}</Badge>
                      ))
                    ) : (
                      <span className="text-slate-400">Libre selon la solution retenue</span>
                    )}
                  </div>
                </div>
              </div>

              {(prefSkills.length > 0 || keywords.length > 0) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {prefSkills.length > 0 && (
                    <div className="rounded border border-[#D8DEE6] bg-white p-3">
                      <div className="font-bold text-[#374A67] mb-1.5">Compétences appréciées (bonus)</div>
                      <div className="flex flex-wrap gap-1">
                        {prefSkills.map((sk) => (
                          <Badge key={sk} variant="teal">+ {sk}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {keywords.length > 0 && (
                    <div className="rounded border border-[#D8DEE6] bg-white p-3">
                      <div className="font-bold text-[#374A67] mb-1.5">Mots-clés</div>
                      <div className="flex flex-wrap gap-1">
                        {keywords.map((kw) => (
                          <span key={kw} className="rounded border border-[#D8DEE6] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600">#{kw}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {deliverables.length > 0 && (
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Livrables attendus</div>
                  <ul className="grid gap-1 sm:grid-cols-2 text-slate-700">
                    {deliverables.map((deliv) => (
                      <li key={deliv} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2BA6E0]" />
                        <span>{deliv}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#D8DEE6] pt-3">
                <Button variant="secondary" onClick={() => setDetailTopicTarget(null)}>Fermer</Button>
                <Button
                  disabled={hasActiveProject || tp.professor_remaining_capacity <= 0}
                  onClick={() => {
                    const target = tp;
                    setDetailTopicTarget(null);
                    setApplyTopicTarget(target);
                    setApplyTopicMessage(
                      `Bonjour ${target.professor_name}, après lecture de la fiche détaillée du sujet « ${cleanTitle} », je souhaite solliciter votre encadrement.`
                    );
                  }}
                >
                  <Send className="h-3.5 w-3.5" />
                  {hasActiveProject ? 'Projet déjà actif' : 'Demander ce sujet'}
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Professor Profile Modal */}
      <Modal
        open={Boolean(selectedProfProfile)}
        title={`Fiche Enseignant — ${selectedProfProfile?.full_name || ''}`}
        onClose={() => setSelectedProfProfile(null)}
        maxWidth="max-w-3xl"
      >
        {selectedProfProfile && (() => {
          const profTopics = topics.filter((tp) => tp.professor_id === selectedProfProfile.id);
          return (
            <div className="space-y-4 text-xs">
              <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-bold text-[#2C4B7C]">{selectedProfProfile.full_name}</div>
                    <div className="text-xs italic text-slate-600">
                      {selectedProfProfile.academic_grade} · {selectedProfProfile.department_name}
                    </div>
                    <div className="mt-1 font-semibold text-[#223247]">{selectedProfProfile.academic_specialization}</div>
                  </div>
                  <Badge
                    variant={
                      selectedProfProfile.availability && selectedProfProfile.remaining_capacity > 0
                        ? 'green'
                        : 'red'
                    }
                  >
                    Capacité : {selectedProfProfile.current_supervision_count}/
                    {selectedProfProfile.maximum_supervision_capacity} ({selectedProfProfile.remaining_capacity} libre)
                  </Badge>
                </div>
                {selectedProfProfile.previous_experience && (
                  <p className="mt-3 text-[13px] leading-relaxed text-slate-700">{selectedProfProfile.previous_experience}</p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Compétences &amp; Technologies</div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      ...(selectedProfProfile.technical_skills || []),
                      ...(selectedProfProfile.programming_languages || []),
                      ...(selectedProfProfile.frameworks || []),
                    ].map((s) => (
                      <Badge key={s} variant="neutral">{s}</Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Axes de recherche</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {(selectedProfProfile.research_interests || []).map((ri, i) => (
                      <li key={i}>{ri}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {selectedProfProfile.supervision_history?.length > 0 && (
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Exemples de PFE déjà encadrés</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {selectedProfProfile.supervision_history.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded border border-[#D8DEE6] bg-white p-3">
                <div className="font-bold text-[#374A67] mb-2">
                  Sujets PFE proposés par cet enseignant ({profTopics.length})
                </div>
                {profTopics.length === 0 ? (
                  <p className="text-slate-500">Aucun sujet publié actuellement dans le catalogue.</p>
                ) : (
                  <div className="space-y-2">
                    {profTopics.map((tp) => {
                      const { cleanTitle } = extractCodeAndTitle(tp);
                      return (
                        <div key={tp.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D8DEE6] bg-[#F8FAFC] p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[#2C4B7C]">{cleanTitle}</div>
                            <div className="text-[11px] text-slate-500">
                              {tp.domain} · {tp.preferred_student_profile}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            disabled={hasActiveProject || selectedProfProfile.remaining_capacity <= 0}
                            onClick={() => {
                              const target = tp;
                              setSelectedProfProfile(null);
                              setApplyTopicTarget(target);
                              setApplyTopicMessage(
                                `Bonjour ${target.professor_name}, après consultation de votre profil, je souhaite travailler avec vous sur le sujet « ${cleanTitle} ».`
                              );
                            }}
                          >
                            {hasActiveProject ? 'Projet déjà actif' : 'Demander ce sujet'}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Milestone Deliverable Submission Modal */}
      <Modal
        open={Boolean(editingMilestone)}
        title={`Soumettre un livrable — ${editingMilestone?.milestone?.title || ''}`}
        onClose={() => { setEditingMilestone(null); setMilestoneModalError(null); }}
      >
        {editingMilestone && (
          <div className="space-y-4">
            {milestoneModalError && (
              <AlertBanner type="error" message={milestoneModalError} onDismiss={() => setMilestoneModalError(null)} />
            )}
            <div className="rounded border border-[#B6D4FE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
              <strong>Avancement évalué par l&apos;encadrant : {editingMilestone.progress}%</strong>
              <div className="mt-0.5 text-[11px] text-slate-600">
                Seul l&apos;encadrant définit et ajuste le pourcentage d&apos;avancement de chaque étape du mémoire.
              </div>
            </div>
            <div>
              <label className="label-field">Statut de l&apos;étape</label>
              <select
                value={editingMilestone.status}
                onChange={(e) => setEditingMilestone({ ...editingMilestone, status: e.target.value })}
                className="input-field"
              >
                <option value="IN_PROGRESS">En cours</option>
                <option value="SUBMITTED">Soumis pour validation encadrant</option>
              </select>
            </div>
            <div>
              <label className="label-field">Lien du livrable (GitHub, Overleaf, PDF Drive...)</label>
              <input
                type="url"
                value={editingMilestone.link}
                onChange={(e) => setEditingMilestone({ ...editingMilestone, link: e.target.value })}
                placeholder="https://github.com/..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Note de progression</label>
              <textarea
                rows={3}
                value={editingMilestone.note}
                onChange={(e) => setEditingMilestone({ ...editingMilestone, note: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={savingMilestone}
                onClick={() => { setEditingMilestone(null); setMilestoneModalError(null); }}>
                Annuler
              </Button>
              <Button disabled={savingMilestone} onClick={handleSaveMilestoneModal}>
                {savingMilestone ? 'Enregistrement...' : 'Enregistrer le livrable'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Resubmit Revised Project Idea Modal */}
      <Modal
        open={Boolean(resubmitTarget)}
        title={`Réviser et resoumettre — ${resubmitTarget?.professor_name || ''}`}
        onClose={() => { setResubmitTarget(null); setResubmitError(null); }}
        maxWidth="max-w-xl"
      >
        {resubmitTarget && (
          <div className="space-y-4">
            {resubmitError && (
              <AlertBanner type="error" message={resubmitError} onDismiss={() => setResubmitError(null)} />
            )}
            {resubmitTarget.professor_response_note && (
              <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>Modifications demandées par l&apos;enseignant :</strong>{' '}
                {resubmitTarget.professor_response_note}
              </div>
            )}
            <div>
              <label className="label-field">Titre révisé du projet *</label>
              <input value={resubmitTitle} onChange={(e) => setResubmitTitle(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-field">Description mise à jour *</label>
              <textarea rows={4} value={resubmitDesc} onChange={(e) => setResubmitDesc(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-field">Message de réponse à l&apos;enseignant</label>
              <textarea rows={2} value={resubmitMsg} onChange={(e) => setResubmitMsg(e.target.value)} className="input-field" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={resubmitting}
                onClick={() => { setResubmitTarget(null); setResubmitError(null); }}>
                Annuler
              </Button>
              <Button disabled={resubmitting} onClick={handleResubmitRequest}>
                {resubmitting ? 'Envoi...' : 'Mettre à jour & Resoumettre'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Direct Apply to Professor Topic Modal */}
      <Modal
        open={Boolean(applyTopicTarget)}
        title={`Postuler au sujet de ${applyTopicTarget?.professor_name || ''}`}
        onClose={() => { setApplyTopicTarget(null); setApplyTopicError(null); }}
      >
        {applyTopicTarget && (
          <div className="space-y-4">
            {applyTopicError && (
              <AlertBanner type="error" message={applyTopicError} onDismiss={() => setApplyTopicError(null)} />
            )}
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1">
              <div className="font-bold text-[#2C4B7C]">{applyTopicTarget.title}</div>
              <div className="text-slate-600">
                Encadrant : <strong>{applyTopicTarget.professor_name}</strong> · Places restantes :{' '}
                <strong>{applyTopicTarget.professor_remaining_capacity}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                Cette action crée automatiquement votre projet à partir de ce sujet et envoie une demande d&apos;encadrement officielle à cet enseignant.
              </div>
            </div>
            <div>
              <label className="label-field">Message de motivation</label>
              <textarea rows={4} value={applyTopicMessage} onChange={(e) => setApplyTopicMessage(e.target.value)} className="input-field" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={applyingTopic}
                onClick={() => { setApplyTopicTarget(null); setApplyTopicError(null); }}>
                Annuler
              </Button>
              <Button disabled={applyingTopic} onClick={handleDirectApplyTopic}>
                {applyingTopic ? 'Envoi...' : 'Créer le projet et envoyer la demande'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Request Supervision Modal */}
      <Modal
        open={Boolean(requestTarget)}
        title={`Solliciter l'encadrement — ${requestTarget?.full_name || ''}`}
        onClose={() => { setRequestTarget(null); setRequestModalError(null); }}
      >
        {requestTarget && (
          <div className="space-y-4">
            {requestModalError && (
              <AlertBanner type="error" message={requestModalError} onDismiss={() => setRequestModalError(null)} />
            )}
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
              <div className="font-semibold text-[#2C4B7C]">{requestTarget.academic_specialization}</div>
              <div className="mt-1 text-slate-600">
                Compatibilité IA : <strong>{requestTarget.overall_score.toFixed(0)}%</strong> · Places
                disponibles : <strong>{requestTarget.remaining_capacity}</strong>
              </div>
            </div>
            <div>
              <label className="label-field">Message de motivation à l&apos;enseignant</label>
              <textarea rows={4} value={requestMessage} onChange={(e) => setRequestMessage(e.target.value)} className="input-field" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={sendingRequest}
                onClick={() => { setRequestTarget(null); setRequestModalError(null); }}>
                Annuler
              </Button>
              <Button disabled={sendingRequest} onClick={handleSendRequest}>
                {sendingRequest ? 'Envoi...' : 'Confirmer la demande'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Side-by-side Professor Comparison Modal */}
      <Modal
        open={showCompareModal}
        title="Comparaison côte à côte des encadrants"
        onClose={() => setShowCompareModal(false)}
        maxWidth="max-w-4xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="univ-table-head text-white">
                <th className="p-2.5 font-semibold text-white">Critère</th>
                {comparedProfessors.map((p) => (
                  <th key={p.professor_id} className="p-2.5 font-bold text-white">{p.full_name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[
                { label: 'Score global', render: (p: SupervisorRecommendation) => <span className="text-base font-bold text-[#0D6EFD]">{p.overall_score.toFixed(0)}%</span> },
                { label: 'Spécialisation', render: (p: SupervisorRecommendation) => p.academic_specialization },
                { label: 'Compétences / Sémantique / Domaine / Recherche', render: (p: SupervisorRecommendation) => `${p.score_breakdown.technical_skills.toFixed(0)}% / ${p.score_breakdown.semantic_similarity.toFixed(0)}% / ${p.score_breakdown.academic_domain.toFixed(0)}% / ${p.score_breakdown.research_interests.toFixed(0)}%` },
                { label: 'Compétences correspondantes', render: (p: SupervisorRecommendation) => p.matched_skills.join(', ') || '—' },
                { label: 'Non vérifiées', render: (p: SupervisorRecommendation) => <span className="text-amber-800">{p.missing_or_unverified_skills.join(', ') || 'Aucune'}</span> },
                { label: 'Capacité restante', render: (p: SupervisorRecommendation) => `${p.remaining_capacity} / ${p.maximum_supervision_capacity}` },
              ].map(({ label, render }) => (
                <tr key={label}>
                  <td className="p-2.5 font-medium text-slate-600">{label}</td>
                  {comparedProfessors.map((p) => <td key={p.professor_id} className="p-2.5">{render(p)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      {/* Edit Student Project Modal */}
      <Modal
        open={Boolean(editProjectTarget)}
        title="Modifier mon projet PFE"
        onClose={() => {
          setEditProjectTarget(null);
          setEditProjError(null);
        }}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveEditProject} className="space-y-3.5">
          {editProjError && (
            <AlertBanner
              type="error"
              message={editProjError}
              onDismiss={() => setEditProjError(null)}
            />
          )}
          <div>
            <label className="label-field">Titre du projet *</label>
            <input
              required
              minLength={5}
              maxLength={220}
              value={editProjTitle}
              onChange={(e) => setEditProjTitle(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Description détaillée *</label>
            <textarea
              required
              minLength={15}
              rows={4}
              value={editProjDesc}
              onChange={(e) => setEditProjDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Domaine principal</label>
              <input
                value={editProjDomain}
                onChange={(e) => setEditProjDomain(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Sous-domaine</label>
              <input
                value={editProjSubdomain}
                onChange={(e) => setEditProjSubdomain(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-field">Compétences techniques (virgules)</label>
            <input
              value={editProjSkills}
              onChange={(e) => setEditProjSkills(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Technologies préférées (virgules)</label>
              <input
                value={editProjTech}
                onChange={(e) => setEditProjTech(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Axes de recherche (virgules)</label>
              <input
                value={editProjResearch}
                onChange={(e) => setEditProjResearch(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-field">Visibilité auprès des enseignants</label>
            <select
              value={editProjVisibility}
              onChange={(e) => setEditProjVisibility(e.target.value as 'PRIVATE' | 'PUBLIC')}
              className="input-field"
            >
              <option value="PUBLIC">Public (visible dans la découverte enseignants)</option>
              <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={savingEditProj}
              onClick={() => {
                setEditProjectTarget(null);
                setEditProjError(null);
              }}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={savingEditProj}>
              {savingEditProj ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        message={confirmAction?.message || ''}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant}
        loading={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmAction(null);
        }}
        onConfirm={async () => {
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
