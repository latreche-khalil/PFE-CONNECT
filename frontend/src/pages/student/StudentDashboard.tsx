import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  FolderPlus,
  LayoutDashboard,
  Lock,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavItem } from '../../components/layout/AppShell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DashboardSkeleton,
  EmptyState,
  Modal,
  ScoreBar,
  Spinner,
  ToastNotification,
  statusBadgeVariant,
} from '../../components/ui';
import {
  CampaignCalendarCard,
  PfeCalendarData,
  PhaseDeadlineBanner,
} from '../../components/CampaignCalendarCard';
import { DepartmentDocumentsCard } from '../../components/DepartmentDocumentsCard';
import { t } from '../../i18n/fr';
import { clearPendingPublicTopic, readPublicContext } from '../../utils/publicContext';
import {
  CampaignPhasesState,
  MatchingResponse,
  ProfessorProfile,
  ProjectAnalysis,
  ProjectItem,
  ProjectTopicItem,
  SupervisionRequestItem,
  SupervisorRecommendation,
} from '../../types';

export const StudentDashboard: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshNotifications } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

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

  // Student Profile edit state
  const [editFullName, setEditFullName] = useState('');
  const [editSpec, setEditSpec] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editResearch, setEditResearch] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editProfileVisibility, setEditProfileVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [savingProfile, setSavingProfile] = useState(false);

  const LMD_TRACKS = [
    'Licence 3 — SI (Systèmes d’Information)',
    'Licence 3 — ISIL (Ingénierie des SI et du Logiciel)',
    'Master 2 — Intelligence Artificielle (IA)',
    'Master 2 — Sécurité Informatique',
    'Master 2 — Réseaux & Systèmes Distribués (RSD)',
    'Master 2 — Science des Données (Data Science)',
    'Master 2 — Génie Logiciel (GL)',
    'Master 2 — Systèmes d’Information (SI)',
  ];

  // Team creation & peer invitation state
  const [teamName, setTeamName] = useState('');
  const [teamMaxSize, setTeamMaxSize] = useState<number>(2);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [invitingStudentId, setInvitingStudentId] = useState<number | null>(null);

  // Professor Directory filters & Bio Modal
  const [profSearch, setProfSearch] = useState('');
  const [profDomainFilter, setProfDomainFilter] = useState('');
  const [profAvailOnly, setProfAvailOnly] = useState(false);
  const [profPage, setProfPage] = useState(1);
  const PROFS_PER_PAGE = 10;
  const [selectedProfProfile, setSelectedProfProfile] = useState<ProfessorProfile | null>(null);

  // Project submission & AI analysis state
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

  // Recommended topics AI toggle & milestone editor & published grade
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [recommendedTopics, setRecommendedTopics] = useState<ProjectTopicItem[]>([]);
  const [loadingRecTopics, setLoadingRecTopics] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<{
    projectId: number;
    milestone: any;
    progress: number;
    status: string;
    link: string;
    note: string;
  } | null>(null);
  const [savingMilestone, setSavingMilestone] = useState(false);
  const [milestoneModalError, setMilestoneModalError] = useState<string | null>(null);
  const [publishedGrade, setPublishedGrade] = useState<any | null>(null);
  const [defenseSchedule, setDefenseSchedule] = useState<any | null>(null);
  const [detailTopicTarget, setDetailTopicTarget] = useState<ProjectTopicItem | null>(null);

  // Matching & Comparison state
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

  // Topic filters & base-topic direct request state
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

  // Resubmit revised supervision request modal
  const [resubmitTarget, setResubmitTarget] = useState<SupervisionRequestItem | null>(null);
  const [resubmitTitle, setResubmitTitle] = useState('');
  const [resubmitDesc, setResubmitDesc] = useState('');
  const [resubmitMsg, setResubmitMsg] = useState('');
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);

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

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Zero-friction carry-over: auto-open a topic selected publicly before login/registration
  useEffect(() => {
    if (topics.length === 0) return;
    const urlCode = (searchParams.get('topic') || '').trim();
    const pendingCode = urlCode || (readPublicContext().pendingTopicCode || '').trim();
    if (!pendingCode) return;

    const targetNorm = pendingCode.toLowerCase();
    const matched = topics.find(
      (tp) =>
        (tp.code || '').toLowerCase() === targetNorm ||
        `projet-${tp.id}` === targetNorm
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
      setBanner({
        type: 'info',
        message: `Sujet ${matched.code || pendingCode} ouvert directement depuis votre recherche publique. Vous pouvez postuler en un clic.`,
      });
    }
  }, [topics, searchParams, setSearchParams]);

  const loadRecommendations = useCallback(async (projId: number) => {
    setMatchingLoading(true);
    setCompareIds([]);
    try {
      const res = await api.get<MatchingResponse>(
        `/matching/projects/${projId}/recommendations?include_ineligible=true`
      );
      setMatchingData(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setMatchingLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'find-supervisor' && selectedProjectId) {
      loadRecommendations(selectedProjectId);
    }
    if (activeTab === 'supervisor' || activeTab === 'team') {
      loadAll(true);
    }
  }, [activeTab, selectedProjectId, loadRecommendations, loadAll]);

  const handleAnalyze = async () => {
    if (description.trim().length < 15) {
      setBanner({
        type: 'error',
        message: 'Veuillez fournir une description d’au moins 15 caractères avant l’analyse IA.',
      });
      return;
    }
    setAnalyzing(true);
    setBanner(null);
    try {
      const res = await api.post<ProjectAnalysis>('/projects/analyze', {
        title,
        description,
        domain: domain || undefined,
      });
      setAnalysis(res.data);
      setDomain(res.data.main_domain);
      setSubdomain(res.data.subdomain || '');
      setSkillsText(res.data.technical_skills.join(', '));
      setTechText([...res.data.programming_languages, ...res.data.frameworks].join(', '));
      setResearchText(res.data.research_areas.join(', '));
      setBanner({
        type: 'info',
        message: res.data.confidence_note,
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingProject(true);
    setBanner(null);
    const splitCsv = (val: string) =>
      val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    try {
      const res = await api.post<ProjectItem>('/projects', {
        title,
        description,
        domain: domain || undefined,
        subdomain: subdomain || undefined,
        extracted_skills: splitCsv(skillsText),
        preferred_technologies: splitCsv(techText),
        research_interests: splitCsv(researchText),
        project_type: projectType,
        team_member_names: projectType === 'TEAM' ? splitCsv(teamMembersText) : [],
        visibility,
      });

      let sentDirectly = false;
      if (baseTopic && requestBaseProfDirectly && baseTopic.professor_remaining_capacity > 0) {
        try {
          await api.post('/supervision-requests', {
            project_id: res.data.id,
            professor_id: baseTopic.professor_id,
            message:
              baseProfMessage.trim() ||
              `Bonjour ${baseTopic.professor_name}, je souhaite travailler avec vous sur votre sujet proposé « ${baseTopic.title} » (adapté en « ${res.data.title} »).`,
          });
          sentDirectly = true;
        } catch (reqErr) {
          setBanner({
            type: 'error',
            message: `Projet enregistré, mais la demande directe à ${baseTopic.professor_name} a échoué : ${extractErrorMessage(reqErr)}`,
          });
        }
      }

      if (sentDirectly && baseTopic) {
        setBanner({
          type: 'success',
          message: `Projet « ${res.data.title} » enregistré et demande d'encadrement envoyée directement à ${baseTopic.professor_name} !`,
        });
      } else if (!baseTopic || !requestBaseProfDirectly) {
        setBanner({
          type: 'success',
          message: `Projet « ${res.data.title} » enregistré avec succès. Découvrez maintenant les encadrants recommandés !`,
        });
      }

      setSelectedProjectId(res.data.id);
      setTitle('');
      setDescription('');
      setDomain('');
      setSubdomain('');
      setSkillsText('');
      setTechText('');
      setResearchText('');
      setAnalysis(null);
      setBaseTopic(null);
      setBaseProfMessage('');
      await loadAll(true);
      await refreshNotifications();
      if (sentDirectly) {
        setActiveTab('requests');
      } else {
        setActiveTab('find-supervisor');
        await loadRecommendations(res.data.id);
      }
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSubmittingProject(false);
    }
  };

  const handleDirectApplyTopic = async () => {
    if (!applyTopicTarget) return;
    setApplyingTopic(true);
    setApplyTopicError(null);
    setBanner(null);
    let createdProjectId: number | null = null;
    try {
      const projRes = await api.post<ProjectItem>('/projects', {
        title: applyTopicTarget.title,
        description: applyTopicTarget.description,
        domain: applyTopicTarget.domain,
        extracted_skills: applyTopicTarget.required_skills,
        preferred_technologies: applyTopicTarget.required_technologies,
        project_type: teamState?.in_team ? 'TEAM' : 'INDIVIDUAL',
        visibility: 'PRIVATE',
      });
      createdProjectId = projRes.data.id;
      await api.post('/supervision-requests', {
        project_id: projRes.data.id,
        professor_id: applyTopicTarget.professor_id,
        message:
          applyTopicMessage.trim() ||
          `Bonjour ${applyTopicTarget.professor_name}, je souhaite travailler avec vous sur le sujet proposé « ${applyTopicTarget.title} ».`,
      });
      setBanner({
        type: 'success',
        message: `Projet créé à partir du sujet et demande d'encadrement envoyée directement à ${applyTopicTarget.professor_name} !`,
      });
      setSelectedProjectId(projRes.data.id);
      setApplyTopicTarget(null);
      setApplyTopicMessage('');
      setApplyTopicError(null);
      await loadAll(true);
      await refreshNotifications();
      setActiveTab('requests');
    } catch (err) {
      const msg = extractErrorMessage(err);
      setApplyTopicError(msg);
      if (createdProjectId) {
        setSelectedProjectId(createdProjectId);
        await loadAll(true);
      }
    } finally {
      setApplyingTopic(false);
    }
  };

  const handleSendRequest = async () => {
    if (!selectedProjectId || !requestTarget) return;
    setSendingRequest(true);
    setRequestModalError(null);
    try {
      await api.post('/supervision-requests', {
        project_id: selectedProjectId,
        professor_id: requestTarget.professor_id,
        message:
          requestMessage.trim() ||
          `Bonjour ${requestTarget.full_name}, je souhaite solliciter votre encadrement pour mon projet PFE.`,
      });
      setBanner({
        type: 'success',
        message: `Demande d'encadrement envoyée à ${requestTarget.full_name}.`,
      });
      setRequestTarget(null);
      setRequestMessage('');
      setRequestModalError(null);
      await loadAll(true);
      await refreshNotifications();
    } catch (err) {
      setRequestModalError(extractErrorMessage(err));
    } finally {
      setSendingRequest(false);
    }
  };

  const handleCancelRequest = async (reqId: number) => {
    try {
      await api.post(`/supervision-requests/${reqId}/cancel`);
      setBanner({ type: 'info', message: "Demande d'encadrement annulée." });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleResubmitRequest = async () => {
    if (!resubmitTarget) return;
    setResubmitting(true);
    setResubmitError(null);
    try {
      await api.post(`/supervision-requests/${resubmitTarget.id}/resubmit`, {
        updated_title: resubmitTitle.trim() || undefined,
        updated_description: resubmitDesc.trim() || undefined,
        student_message: resubmitMsg.trim() || undefined,
      });
      setResubmitTarget(null);
      setResubmitError(null);
      setBanner({
        type: 'success',
        message: 'Projet mis à jour et demande resoumise à l’enseignant !',
      });
      await loadAll(true);
      await refreshNotifications();
    } catch (err) {
      setResubmitError(extractErrorMessage(err));
    } finally {
      setResubmitting(false);
    }
  };

  const handleSendFeedback = async (profId: number, rating: string, score: number) => {
    if (!selectedProjectId) return;
    try {
      await api.post('/matching/feedback', {
        project_id: selectedProjectId,
        professor_id: profId,
        rating,
        displayed_score: score,
      });
      setFeedbackSent((prev) => ({ ...prev, [profId]: rating }));
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRespondInterest = async (interestId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    try {
      await api.post(`/students/me/professor-interests/${interestId}/respond`, { decision });
      setBanner({
        type: 'success',
        message:
          decision === 'ACCEPTED'
            ? "Intérêt accepté. Vous pouvez maintenant envoyer une demande officielle à cet enseignant."
            : "Manifestation d'intérêt déclinée.",
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveMilestoneModal = async () => {
    if (!editingMilestone) return;
    setSavingMilestone(true);
    setMilestoneModalError(null);
    try {
      await api.patch(
        `/projects/${editingMilestone.projectId}/milestones/${editingMilestone.milestone.id}`,
        {
          status: editingMilestone.status,
          deliverable_link: editingMilestone.link.trim() || undefined,
          student_note: editingMilestone.note.trim() || undefined,
        }
      );
      setBanner({
        type: 'success',
        message: "Livrable et note enregistrés. L'encadrant mettra à jour le pourcentage d'avancement.",
      });
      setEditingMilestone(null);
      setMilestoneModalError(null);
      await loadAll(true);
    } catch (err) {
      setMilestoneModalError(extractErrorMessage(err));
    } finally {
      setSavingMilestone(false);
    }
  };

  const handleToggleRecommendedTopics = async () => {
    if (recommendedOnly) {
      setRecommendedOnly(false);
      setTopicPage(1);
      return;
    }
    setLoadingRecTopics(true);
    try {
      const res = await api.get('/topics/recommended?limit=30');
      setRecommendedTopics(res.data.items || []);
      setRecommendedOnly(true);
      setTopicPage(1);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setLoadingRecTopics(false);
    }
  };

  const fillMedicalExample = () => {
    setBaseTopic(null);
    setTitle("Classification d'images médicales par Deep Learning et IA explicable");
    setDescription(
      'Develop a deep learning application for medical image classification using CNN architectures, PyTorch, and explainable AI (Grad-CAM) to assist clinicians in diagnostic interpretation.'
    );
  };

  const fillTrustworthyAiExample = () => {
    setBaseTopic(null);
    setTitle('Trustworthy AI : Audit de biais, robustesse adversariale et apprentissage fédéré');
    setDescription(
      'Conception d’un framework Trustworthy AI (IA de confiance) en Python et PyTorch évaluant l’équité algorithmique (fairness), la robustesse adversariale, la confidentialité différentielle (privacy-preserving AI) et l’explicabilité SHAP.'
    );
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teamState?.in_team || teamState?.can_create_team === false) {
      setBanner({
        type: 'error',
        message: 'Vous avez déjà créé ou rejoint un groupe PFE. Impossible d’en créer un autre.',
      });
      return;
    }
    if (teamName.trim().length < 3) return;
    setCreatingTeam(true);
    setBanner(null);
    try {
      const res = await api.post('/teams', { name: teamName.trim(), max_size: teamMaxSize });
      setTeamName('');
      setTeamState((prev: any) =>
        prev
          ? { ...prev, in_team: true, can_create_team: false, team: res.data }
          : { in_team: true, can_create_team: false, team: res.data }
      );
      setBanner({
        type: 'success',
        message:
          teamMaxSize === 1
            ? 'Monôme enregistré ! Vous pouvez maintenant choisir ou déposer votre projet PFE.'
            : 'Groupe PFE créé ! Vous ne pouvez plus créer un autre groupe.',
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleInviteStudent = async (studentId: number, fullName: string) => {
    if (!teamState?.team?.id) return;
    setInvitingStudentId(studentId);
    setBanner(null);
    try {
      await api.post(`/teams/${teamState.team.id}/invite`, {
        invited_student_id: studentId,
        message: inviteMessage.trim(),
      });
      setInviteMessage('');
      setBanner({
        type: 'success',
        message: `Invitation envoyée à ${fullName}. Dès son acceptation, il/elle rejoindra votre groupe et partagera votre projet PFE.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setInvitingStudentId(null);
    }
  };

  const handleRespondTeamInvitation = async (invitationId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    setBanner(null);
    try {
      await api.post(`/teams/invitations/${invitationId}/respond`, { decision });
      setBanner({
        type: decision === 'ACCEPTED' ? 'success' : 'info',
        message:
          decision === 'ACCEPTED'
            ? 'Invitation acceptée ! Vous faites désormais partie de ce groupe PFE : vous partagez le même projet et ne pouvez plus rejoindre un autre groupe.'
            : 'Invitation déclinée.',
      });
      await loadAll(true);
      await refreshNotifications();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleCancelTeamInvitation = async (invitationId: number) => {
    setBanner(null);
    try {
      await api.post(`/teams/invitations/${invitationId}/cancel`);
      setBanner({ type: 'info', message: 'Invitation annulée.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setBanner(null);
    const csv = (v: string) =>
      v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    const academicYear = editSpec.startsWith('Licence 3')
      ? 'Licence 3 - 2026/2027'
      : 'Master 2 - 2026/2027';
    try {
      const payload: Record<string, any> = {
        full_name: editFullName.trim(),
        technical_skills: csv(editSkills),
        research_interests: csv(editResearch),
        bio: editBio.trim(),
        profile_visibility: editProfileVisibility,
      };
      if (!teamState?.in_team && editSpec) {
        payload.specialization = editSpec;
        payload.academic_year = academicYear;
      }
      await api.put('/students/me', payload);
      setRecommendedOnly(false);
      setRecommendedTopics([]);
      setBanner({
        type: 'success',
        message:
          'Profil étudiant mis à jour ! Vos recommandations IA de sujets tiennent désormais compte de vos nouvelles compétences.',
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const supervisedProject = projects.find((p) => p.supervisor_id !== null) || null;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const pendingTeamInvitesCount = (teamState?.incoming_invitations || []).filter(
    (inv: any) => inv.status === 'PENDING'
  ).length;
  const hasActiveProject = Boolean(teamState?.has_active_project || projects.length > 0);
  const filteredAvailableStudents = availableStudents.filter((s) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase().trim();
    return [s.full_name, s.student_number, s.specialization, ...(s.technical_skills || [])]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const teamPhaseClosed = campaignPhases ? !campaignPhases.team_formation_open : false;
  const topicPhaseClosed = campaignPhases ? !campaignPhases.topic_selection_open : false;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Accueil', icon: <LayoutDashboard className="h-4 w-4" /> },
    ...(!teamPhaseClosed
      ? [
          {
            id: 'team',
            label: 'Mon Groupe',
            icon: <UserPlus className="h-4 w-4" />,
            badge: pendingTeamInvitesCount,
          },
        ]
      : []),
    ...(!topicPhaseClosed
      ? [{ id: 'explore', label: 'Sujets Proposés', icon: <Compass className="h-4 w-4" /> }]
      : []),
    { id: 'professors', label: 'Enseignants', icon: <Users className="h-4 w-4" /> },
    { id: 'projects', label: 'Mon Projet', icon: <FolderPlus className="h-4 w-4" />, badge: projects.length },
    { id: 'find-supervisor', label: 'Matching IA', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'requests', label: 'Mes Demandes', icon: <ClipboardList className="h-4 w-4" />, badge: pendingCount },
    { id: 'supervisor', label: 'Soutenance & Suivi', icon: <UserCheck className="h-4 w-4" /> },
    { id: 'profile', label: 'Mon Profil', icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

  const getTopicSortOrder = (tp: ProjectTopicItem): number => {
    const codeStr = (tp.code || '').trim();
    const m = codeStr.match(/(\d+)$/) || tp.title.match(/^\[projet-(\d+)\]/i);
    return m ? Number(m[1]) : tp.id;
  };

  const activeTopicsSource = recommendedOnly
    ? recommendedTopics
    : [...topics].sort((a, b) => getTopicSortOrder(a) - getTopicSortOrder(b) || a.id - b.id);
  const topicDomains = Array.from(new Set(topics.map((tp) => tp.domain))).sort();

  const filteredTopics = activeTopicsSource.filter((tp) => {
    if (topicDomainFilter) {
      const allDomains = tp.domains && tp.domains.length > 0 ? tp.domains : [tp.domain];
      if (!allDomains.includes(topicDomainFilter)) return false;
    }
    if (topicLevelFilter) {
      const profText = tp.preferred_student_profile.toLowerCase();
      if (topicLevelFilter === 'L3' && !profText.includes('licence')) return false;
      if (topicLevelFilter === 'M2' && !profText.includes('master')) return false;
    }
    if (topicSkillFilter) {
      const q = topicSkillFilter.toLowerCase().trim();
      const hay = [
        tp.code || '',
        tp.title,
        tp.description,
        tp.problem_statement || '',
        tp.professor_name,
        tp.preferred_student_profile,
        ...(tp.domains || [tp.domain]),
        ...tp.required_skills,
        ...(tp.preferred_skills || []),
        ...tp.required_technologies,
        ...(tp.keywords || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalTopicPages = Math.max(1, Math.ceil(filteredTopics.length / TOPICS_PER_PAGE));
  const safeTopicPage = Math.min(topicPage, totalTopicPages);
  const paginatedTopics = filteredTopics.slice(
    (safeTopicPage - 1) * TOPICS_PER_PAGE,
    safeTopicPage * TOPICS_PER_PAGE
  );

  const comparedProfessors = (matchingData?.recommendations || []).filter((r) =>
    compareIds.includes(r.professor_id)
  );

  const profDomains = Array.from(new Set(professors.flatMap((p) => p.domains || []))).sort();
  const filteredProfessors = professors.filter((p) => {
    if (profAvailOnly && (!p.availability || p.remaining_capacity <= 0)) return false;
    if (profDomainFilter && !(p.domains || []).includes(profDomainFilter)) return false;
    if (profSearch.trim()) {
      const q = profSearch.toLowerCase().trim();
      const hay = [
        p.full_name,
        p.academic_grade,
        p.academic_specialization,
        p.previous_experience,
        ...(p.domains || []),
        ...(p.technical_skills || []),
        ...(p.programming_languages || []),
        ...(p.frameworks || []),
        ...(p.research_interests || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const totalProfPages = Math.max(1, Math.ceil(filteredProfessors.length / PROFS_PER_PAGE));
  const safeProfPage = Math.min(profPage, totalProfPages);
  const paginatedProfessors = filteredProfessors.slice(
    (safeProfPage - 1) * PROFS_PER_PAGE,
    safeProfPage * PROFS_PER_PAGE
  );
  const profPageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, safeProfPage - 2);
    const end = Math.min(totalProfPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  const dynamicTitle: Record<string, string> = {
    overview: 'Espace Étudiant',
    team: 'Mon Groupe PFE',
    projects: 'Mon Projet PFE',
    explore: `Sujets Proposés (${filteredTopics.length})`,
    professors: `Enseignants (${filteredProfessors.length})`,
    'find-supervisor': 'Matching IA',
    requests: `Mes Demandes (${requests.length})`,
    supervisor: 'Mon Suivi PFE',
    profile: 'Mon Profil',
  };

  const extractCodeAndTitle = (tp: ProjectTopicItem) => {
    const m = tp.title.match(/^\[(projet-\d+)\]\s*(.*)$/i);
    if (m) return { code: (tp.code || m[1]).toLowerCase(), cleanTitle: m[2] };
    return { code: tp.code || `projet-${tp.id}`, cleanTitle: tp.title };
  };

  const formatTopicTeamLabel = (tp: ProjectTopicItem): string | null => {
    if (tp.min_team_size === undefined || tp.max_team_size === undefined) return null;
    if (tp.min_team_size === tp.max_team_size) {
      return `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`;
    }
    return `${tp.min_team_size}–${tp.max_team_size} étudiants`;
  };

  const extractTargetPills = (profileText: string): string[] => {
    const cleaned = profileText
      .replace(/^Destiné à\s*:\s*/i, '')
      .replace(/\(.*?\)/g, '')
      .trim();
    if (!cleaned) return ['tous les niveaux'];
    const parts = cleaned
      .split(/[,/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 0 ? parts : [cleaned];
  };

  const pageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, safeTopicPage - 2);
    const end = Math.min(totalTopicPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  return (
    <AppShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle={dynamicTitle[activeTab] || 'ESPACE ÉTUDIANT — PFE CONNECT'}
      pageSubtitle={
        activeTab === 'explore'
          ? undefined
          : `Bienvenue, ${user?.full_name.replace(' [Fictif]', '') || ''}`
      }
    >
      {banner && (
        <ToastNotification
          type={banner.type}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {(teamPhaseClosed || topicPhaseClosed) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[#0D6EFD] shrink-0" />
                    <span>
                      <strong>Phase active :</strong> Formation des groupes &amp; choix des sujets{' '}
                      <strong>clôturés</strong>. Passez directement à la sélection de votre{' '}
                      <strong>encadrant (Matching IA)</strong> et au suivi des soutenances.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setActiveTab('find-supervisor')}>
                      <Sparkles className="h-3.5 w-3.5" /> Choisir mon encadrant
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setActiveTab('supervisor')}>
                      Suivi &amp; Soutenance
                    </Button>
                  </div>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Mes Projets PFE</div>
                  <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">{projects.length}</div>
                  <div className="mt-1 text-xs text-slate-500">Déposés cette année</div>
                </Card>
                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Demandes en attente</div>
                  <div className="mt-2 text-2xl font-bold text-amber-700">{pendingCount}</div>
                  <div className="mt-1 text-xs text-slate-500">Sur {requests.length} au total</div>
                </Card>
                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Encadrant Confirmé</div>
                  <div className="mt-2 text-base font-bold text-[#0D6EFD] truncate">
                    {supervisedProject?.supervisor_name || 'En attente'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {supervisedProject ? t.projectStatus[supervisedProject.status] : 'Lancez le matching IA'}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">
                    {topicPhaseClosed ? 'Soutenance PFE' : 'Sujets Proposés'}
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">
                    {topicPhaseClosed
                      ? defenseSchedule
                        ? `${defenseSchedule.date}`
                        : 'En attente'
                      : topics.length}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {topicPhaseClosed
                      ? defenseSchedule
                        ? `${defenseSchedule.start_time} · ${defenseSchedule.room_name}`
                        : 'Planification à venir'
                      : 'Ouverts dans le catalogue'}
                  </div>
                </Card>
              </div>

              {!teamPhaseClosed && pendingTeamInvitesCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F]">
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-[#0D6EFD]" />
                    <span>
                      Vous avez <strong>{pendingTeamInvitesCount} invitation(s)</strong> en attente pour rejoindre un groupe PFE.
                    </span>
                  </div>
                  <Button size="sm" onClick={() => setActiveTab('team')}>
                    Voir les invitations
                  </Button>
                </div>
              )}

              {!(teamPhaseClosed && topicPhaseClosed) ? (
                <>
                  <Card title="Parcours PFE">
                    <div className="grid gap-4 md:grid-cols-4">
                      <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex items-center justify-between">
                          <Badge variant={teamState?.in_team ? 'green' : 'teal'}>Étape 1</Badge>
                          {teamState?.in_team && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Mon groupe</h4>
                        <p className="mt-1 text-xs text-slate-600">
                          {teamState?.in_team
                            ? `${teamState.team.name} (${teamState.team.current_size}/${teamState.team.max_size})`
                            : 'Créez un binôme ou trinôme.'}
                        </p>
                        <Button size="sm" variant="secondary" className="mt-3" onClick={() => setActiveTab('team')}>
                          {teamState?.in_team ? 'Voir' : 'Créer / Rejoindre'}
                        </Button>
                      </div>

                      <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex items-center justify-between">
                          <Badge variant={projects.length > 0 ? 'green' : 'teal'}>Étape 2</Badge>
                          {projects.length > 0 && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Mon sujet PFE</h4>
                        <p className="mt-1 text-xs text-slate-600">
                          Choisissez un sujet ou proposez votre idée.
                        </p>
                        <Button size="sm" className="mt-3" onClick={() => setActiveTab('projects')}>
                          {projects.length > 0 ? 'Voir mon projet' : 'Déposer'}
                        </Button>
                      </div>

                      <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex items-center justify-between">
                          <Badge variant={requests.length > 0 ? 'green' : 'teal'}>Étape 3</Badge>
                          {requests.length > 0 && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Encadrant IA</h4>
                        <p className="mt-1 text-xs text-slate-600">
                          Comparez les enseignants compatibles.
                        </p>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-3"
                          onClick={() => setActiveTab('find-supervisor')}
                        >
                          Matching IA
                        </Button>
                      </div>

                      <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex items-center justify-between">
                          <Badge variant={supervisedProject ? 'green' : 'neutral'}>Étape 4</Badge>
                          {supervisedProject && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Suivi &amp; Soutenance</h4>
                        <p className="mt-1 text-xs text-slate-600">
                          Suivez vos 7 étapes et votre note finale.
                        </p>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-3"
                          onClick={() => setActiveTab('supervisor')}
                        >
                          Mon suivi
                        </Button>
                      </div>
                    </div>
                  </Card>
                  <CampaignCalendarCard calendar={pfeCalendar} />
                </>
              ) : (
                <Card title="Actions actives">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                      <Badge variant={projects.length > 0 ? 'green' : 'amber'}>1. Mon Projet</Badge>
                      <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">
                        {projects[0]?.title || 'Projet validé par le département'}
                      </h4>
                      <p className="mt-1 text-xs text-slate-600">
                        {projects[0]?.team_member_names?.length
                          ? `Membres : ${projects[0].team_member_names.join(', ')}`
                          : 'Consultez les détails de votre sujet et groupe.'}
                      </p>
                      <Button size="sm" variant="secondary" className="mt-3" onClick={() => setActiveTab('projects')}>
                        Voir mon projet
                      </Button>
                    </div>

                    <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                      <Badge variant={supervisedProject ? 'green' : 'teal'}>2. Encadrant IA</Badge>
                      <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Choisir mon encadrant</h4>
                      <p className="mt-1 text-xs text-slate-600">
                        Comparez les enseignants les plus compatibles avec votre sujet.
                      </p>
                      <Button size="sm" className="mt-3" onClick={() => setActiveTab('find-supervisor')}>
                        Matching IA
                      </Button>
                    </div>

                    <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                      <Badge variant={defenseSchedule ? 'green' : 'neutral'}>3. Soutenance &amp; Note</Badge>
                      <h4 className="mt-2 text-sm font-semibold text-[#2C4B7C]">Planning &amp; Résultat</h4>
                      <p className="mt-1 text-xs text-slate-600">
                        Consultez la date, la salle, le jury et votre note finale publiée.
                      </p>
                      <Button size="sm" variant="secondary" className="mt-3" onClick={() => setActiveTab('supervisor')}>
                        Soutenance &amp; Suivi
                      </Button>
                    </div>
                  </div>
                </Card>
              )}
              <DepartmentDocumentsCard />
            </div>
          )}

          {/* TAB: MON GROUPE (TEAM FORMATION, PEER INVITATIONS & MUTUAL LOCK) */}
          {activeTab === 'team' && (
            <div className="mx-auto max-w-5xl space-y-5">
              <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="team_formation" />
              {teamPhaseClosed && (
                <div className="flex items-center gap-2 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
                  <Lock className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>Phase clôturée :</strong> la constitution et la modification des groupes PFE sont terminées selon le calendrier du département. Consultation uniquement.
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
                            ? 'border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF]/60'
                            : 'border-[#D8DEE6] bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#2C4B7C]">
                                Groupe « {inv.team_name} »
                              </span>
                              <Badge variant="navy">
                                {inv.team_max_size === 1
                                  ? 'Monôme (1)'
                                  : inv.team_max_size === 2
                                  ? 'Binôme (max 2)'
                                  : inv.team_max_size === 3
                                  ? 'Trinôme (max 3)'
                                  : `Quadrinôme (max ${inv.team_max_size})`}
                              </Badge>
                              <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                            </div>
                            <div className="mt-1 text-xs text-slate-700">
                              Invité par : <strong>{inv.inviter_name}</strong> ({inv.inviter_specialization})
                            </div>
                            {inv.inviter_skills?.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {inv.inviter_skills.map((sk: string) => (
                                  <Badge key={sk} variant="neutral">
                                    {sk}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {inv.message && (
                              <p className="mt-2 rounded border border-[#D8DEE6] bg-white px-3 py-2 text-xs text-slate-700">
                                « {inv.message} »
                              </p>
                            )}
                          </div>

                          {inv.status === 'PENDING' && (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                disabled={teamState?.in_team || hasActiveProject}
                                onClick={() => handleRespondTeamInvitation(inv.id, 'ACCEPTED')}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Accepter et rejoindre
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleRespondTeamInvitation(inv.id, 'DECLINED')}
                              >
                                Refuser
                              </Button>
                            </div>
                          )}
                        </div>
                        {inv.status === 'PENDING' && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#374A67]">
                            <Lock className="h-3.5 w-3.5 text-[#0D6EFD]" />
                            Une fois acceptée, vous ne pourrez plus rejoindre un autre groupe ni créer un second projet PFE.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Not in a team yet: Create Team Form */}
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
                          <p>
                            La période de formation des groupes est terminée. Contactez l&apos;administration du département si votre groupe n&apos;apparaît pas encore.
                          </p>
                        </div>
                      ) : (
                      <form onSubmit={handleCreateTeam} className="space-y-4">
                        <div>
                          <label className="label-field">Nom du groupe *</label>
                          <input
                            required
                            minLength={3}
                            maxLength={140}
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="Ex. Groupe IA Médicale 2026"
                            className="input-field"
                          />
                        </div>
                        <div>
                          <label className="label-field">Nombre d&apos;étudiants (1 à 4) *</label>
                          <select
                            value={teamMaxSize}
                            onChange={(e) => setTeamMaxSize(Number(e.target.value))}
                            className="input-field"
                          >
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
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6EFD]" />
                          <span>1 seul groupe et 1 seul projet PFE par étudiant.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6EFD]" />
                          <span>Tous les membres partagent le même projet, encadrant et suivi.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                          <span>
                            Même niveau et même spécialité (<strong>{teamState?.my_specialization}</strong>).
                          </span>
                        </li>
                      </ul>
                    </Card>
                  </div>
                </div>
              ) : (
                /* Already in a Team: Members, Lock Banner, Invite Registered Students */
                <>
                  <div className="rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#2C4B7C]">
                            Groupe : {teamState.team.name}
                          </h3>
                          <Badge variant={teamState.team.is_full ? 'green' : 'teal'}>
                            {teamState.team.current_size} / {teamState.team.max_size} membre(s){' '}
                            {teamState.team.is_full ? '· Complet' : '· Place(s) disponible(s)'}
                          </Badge>
                        </div>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#1E3A5F]">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                          <span>
                            <strong>Verrouillage actif :</strong> les membres de ce groupe ne peuvent plus intégrer un autre groupe ni créer un second projet PFE. Vous progressez ensemble sur votre projet commun.
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {teamState.has_active_project ? (
                          <Button
                            size="sm"
                            onClick={() => setActiveTab(supervisedProject ? 'supervisor' : 'find-supervisor')}
                          >
                            Continuer notre projet PFE
                          </Button>
                        ) : (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => setActiveTab('explore')}>
                              Choisir un sujet proposé
                            </Button>
                            <Button size="sm" onClick={() => setActiveTab('projects')}>
                              Déposer notre idée PFE
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Official Table of Accepted Members */}
                  <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="univ-table-head text-white">
                          <th className="w-36 border-r border-white/20 px-4 py-3 text-center font-bold">
                            Rôle
                          </th>
                          <th className="border-r border-white/20 px-4 py-3 font-bold">
                            Étudiant &amp; Spécialité
                          </th>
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
                              <div className="font-bold text-[#2C4B7C]">{m.full_name}</div>
                              <div className="text-[11px] text-slate-600">
                                {m.student_number} · {m.specialization}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">{m.email}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {(m.technical_skills || []).length > 0 ? (
                                  m.technical_skills.map((sk: string) => (
                                    <Badge key={sk} variant="neutral">
                                      {sk}
                                    </Badge>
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

                  {/* Invite Another Registered Student (Leader only, when team not full and phase open) */}
                  {!teamPhaseClosed &&
                    teamState.team.leader_student_id === teamState.my_student_id &&
                    !teamState.team.is_full && (
                      <Card title={`Inviter un camarade · ${teamState.my_specialization || ''}`}>
                        <div className="mb-4 grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="label-field">Rechercher un camarade inscrit</label>
                            <input
                              value={studentSearch}
                              onChange={(e) => setStudentSearch(e.target.value)}
                              placeholder="Nom, matricule, spécialité ou compétence..."
                              className="input-field"
                            />
                          </div>
                          <div>
                            <label className="label-field">Message d&apos;invitation (facultatif)</label>
                            <input
                              value={inviteMessage}
                              onChange={(e) => setInviteMessage(e.target.value)}
                              placeholder="Ex. Veux-tu faire le PFE IA Médicale en binôme avec moi ?"
                              className="input-field"
                            />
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
                                  <th className="border-r border-white/20 px-4 py-2.5 font-bold">
                                    Étudiant disponible
                                  </th>
                                  <th className="border-r border-white/20 px-4 py-2.5 font-bold">
                                    Niveau &amp; Spécialité
                                  </th>
                                  <th className="border-r border-white/20 px-4 py-2.5 font-bold">
                                    Compétences
                                  </th>
                                  <th className="px-4 py-2.5 text-center font-bold">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {filteredAvailableStudents.map((st, idx) => {
                                  const alreadyInvited = (teamState.team.sent_invitations || []).some(
                                    (inv: any) =>
                                      inv.invited_student_id === st.student_id && inv.status === 'PENDING'
                                  );
                                  return (
                                    <tr
                                      key={st.student_id}
                                      className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}
                                    >
                                      <td className="border-r border-slate-200 px-4 py-3">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-bold text-[#2C4B7C]">{st.full_name}</span>
                                          {st.team_match_score !== undefined && (
                                            <Badge variant="green">
                                              Match Binôme IA : {Math.round(st.team_match_score)}%
                                            </Badge>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                          {st.student_number}
                                        </div>
                                        {st.match_reason && (
                                          <div className="mt-1 text-[11px] text-emerald-800">
                                            {st.match_reason}
                                          </div>
                                        )}
                                      </td>
                                      <td className="border-r border-slate-200 px-4 py-3">
                                        <div className="font-medium text-slate-700">{st.academic_year}</div>
                                        <span className="univ-pill mt-1">{st.specialization}</span>
                                      </td>
                                      <td className="border-r border-slate-200 px-4 py-3">
                                        <div className="flex flex-wrap gap-1">
                                          {(st.complementary_skills || []).slice(0, 3).map((sk: string) => (
                                            <Badge key={`comp-${sk}`} variant="teal">
                                              + {sk}
                                            </Badge>
                                          ))}
                                          {(st.technical_skills || [])
                                            .filter((sk: string) => !(st.complementary_skills || []).slice(0, 3).includes(sk))
                                            .slice(0, 3)
                                            .map((sk: string) => (
                                              <Badge key={sk} variant="neutral">
                                                {sk}
                                              </Badge>
                                            ))}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-center">
                                        <Button
                                          size="sm"
                                          disabled={alreadyInvited || invitingStudentId === st.student_id}
                                          onClick={() => handleInviteStudent(st.student_id, st.full_name)}
                                        >
                                          <Send className="h-3.5 w-3.5" />
                                          {alreadyInvited
                                            ? 'Déjà invité'
                                            : invitingStudentId === st.student_id
                                            ? 'Envoi...'
                                            : 'Inviter'}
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
                                <span className="font-bold text-[#2C4B7C]">
                                  {inv.invited_student_name}
                                </span>
                                <span className="text-slate-500">({inv.invited_student_number})</span>
                                <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-600">
                                {inv.invited_specialization} · « {inv.message} »
                              </div>
                            </div>
                            {inv.status === 'PENDING' &&
                              teamState.team.leader_student_id === teamState.my_student_id && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleCancelTeamInvitation(inv.id)}
                                >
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
          )}

          {/* TAB 2: MY PROJECTS + SUBMIT & AI ANALYSIS */}
          {activeTab === 'projects' && (
            <div className="space-y-5">
              <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="project_selection" />
              <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <Card
                  title="Soumettre mon projet PFE"
                  actions={
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="secondary" type="button" onClick={fillMedicalExample}>
                        Exemple IA
                      </Button>
                      <Button size="sm" variant="secondary" type="button" onClick={fillTrustworthyAiExample}>
                        Exemple Trustworthy AI
                      </Button>
                    </div>
                  }
                >
                  {hasActiveProject ? (
                    <div className="space-y-4 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/70 p-4 text-xs text-amber-950">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <Lock className="h-4 w-4 text-amber-700" />
                        Un seul projet PFE autorisé par étudiant / groupe
                      </div>
                      <p>
                        Vous disposez déjà d&apos;un projet PFE actif :{' '}
                        <strong>« {teamState?.active_project_title || projects[0]?.title} »</strong>.
                        Pour garantir l&apos;intégrité académique, il est impossible de créer un second projet.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setActiveTab('find-supervisor')}>
                          Voir le Matching IA
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setActiveTab('team')}>
                          Gérer mon groupe
                        </Button>
                      </div>
                    </div>
                  ) : topicPhaseClosed ? (
                    <div className="space-y-3 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/70 p-4 text-xs text-amber-950">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <Lock className="h-4 w-4 text-amber-700" />
                        Phase de dépôt / choix de sujet clôturée
                      </div>
                      <p>
                        La période de sélection des sujets est terminée. Si votre groupe et son sujet ont déjà été validés par l&apos;administration, ils apparaîtront ci-contre dès leur importation.
                      </p>
                    </div>
                  ) : (
                  <form onSubmit={handleCreateProject} className="space-y-4">
                    {teamState?.in_team && (
                      <div className="rounded border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
                        <strong>Projet de groupe automatique :</strong> ce projet sera partagé avec tous les membres de votre groupe{' '}
                        <strong>« {teamState.team.name} »</strong> (
                        {teamState.team.members.map((m: any) => m.full_name).join(', ')}).
                      </div>
                    )}
                    <div>
                      <label className="label-field">Titre du projet *</label>
                      <input
                        required
                        minLength={5}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Ex. Classification d'images médicales par réseaux CNN et IA explicable"
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="label-field">Description détaillée (Français ou Anglais) *</label>
                      <textarea
                        required
                        minLength={15}
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Décrivez le contexte, les objectifs techniques, les méthodes ou technologies envisagées..."
                        className="input-field"
                      />
                      <div className="mt-2 flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={analyzing}
                          onClick={handleAnalyze}
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#0D6EFD]" />
                          {analyzing ? 'Analyse...' : 'Analyser avec l’IA'}
                        </Button>
                      </div>
                    </div>

                    {analysis && (
                      <div className="rounded border border-[#B6D4FE] bg-[#EFF6FF] p-3.5 text-xs space-y-2">
                        <div className="flex items-center justify-between font-semibold text-[#2C4B7C]">
                          <span>Résultat de l&apos;analyse IA (modifiable ci-dessous avant enregistrement)</span>
                          <Badge variant="teal">{analysis.main_domain}</Badge>
                        </div>
                        {analysis.subdomain && (
                          <div>
                            <strong>Sous-domaine détecté :</strong> {analysis.subdomain}
                          </div>
                        )}
                        {Object.keys(analysis.evidence).length > 0 && (
                          <div className="text-[11px] text-slate-600">
                            <strong>Preuves textuelles :</strong>{' '}
                            {Object.entries(analysis.evidence)
                              .slice(0, 8)
                              .map(([k, v]) => `${k} (« ${v} »)`)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Domaine principal</label>
                        <input
                          value={domain}
                          onChange={(e) => setDomain(e.target.value)}
                          placeholder="Ex. Intelligence Artificielle"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Sous-domaine</label>
                        <input
                          value={subdomain}
                          onChange={(e) => setSubdomain(e.target.value)}
                          placeholder="Ex. Vision par Ordinateur"
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label-field">Compétences techniques (séparées par des virgules)</label>
                      <input
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="Ex. Deep Learning, CNN, Computer Vision, Explainable AI"
                        className="input-field"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Technologies / Langages préférés</label>
                        <input
                          value={techText}
                          onChange={(e) => setTechText(e.target.value)}
                          placeholder="Ex. Python, PyTorch, OpenCV"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Axes de recherche</label>
                        <input
                          value={researchText}
                          onChange={(e) => setResearchText(e.target.value)}
                          placeholder="Ex. Medical AI, Explainable Machine Learning"
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Type de projet (Formation de groupe)</label>
                        <select
                          value={projectType}
                          onChange={(e) => setProjectType(e.target.value as 'INDIVIDUAL' | 'TEAM')}
                          className="input-field"
                        >
                          <option value="INDIVIDUAL">Individuel (Monôme)</option>
                          <option value="TEAM">En équipe (Binôme / Trinôme)</option>
                        </select>
                      </div>
                      <div>
                        <label className="label-field">Visibilité auprès des enseignants</label>
                        <select
                          value={visibility}
                          onChange={(e) => setVisibility(e.target.value as 'PRIVATE' | 'PUBLIC')}
                          className="input-field"
                        >
                          <option value="PUBLIC">Public (permet aux enseignants de découvrir mon idée)</option>
                          <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
                        </select>
                      </div>
                    </div>

                    {projectType === 'TEAM' && (
                      <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-3">
                        <label className="label-field">
                          Membres du groupe / Coéquipiers (noms séparés par des virgules)
                        </label>
                        <input
                          value={teamMembersText}
                          onChange={(e) => setTeamMembersText(e.target.value)}
                          placeholder="Ex. Yasmine Amrani, Rayan Saidi, Lina Cherif"
                          className="input-field"
                        />
                      </div>
                    )}

                    {baseTopic && (
                      <div className="rounded border border-[#B6D4FE] bg-[#EFF6FF] p-3.5 text-xs space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#2C4B7C]">
                              Basé sur le sujet proposé par {baseTopic.professor_name}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Vous pouvez personnaliser le sujet ci-dessus puis envoyer votre demande directement à cet enseignant.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBaseTopic(null)}
                            className="text-[11px] font-medium text-slate-500 hover:text-[#2C4B7C]"
                          >
                            Détacher
                          </button>
                        </div>
                        {baseTopic.professor_remaining_capacity > 0 ? (
                          <>
                            <label className="flex items-center gap-2 font-medium text-[#2C4B7C] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={requestBaseProfDirectly}
                                onChange={(e) => setRequestBaseProfDirectly(e.target.checked)}
                                className="h-4 w-4 accent-[#0D6EFD]"
                              />
                              Envoyer automatiquement la demande d&apos;encadrement à {baseTopic.professor_name}
                            </label>
                            {requestBaseProfDirectly && (
                              <textarea
                                rows={2}
                                value={baseProfMessage}
                                onChange={(e) => setBaseProfMessage(e.target.value)}
                                placeholder={`Message pour ${baseTopic.professor_name} (facultatif)...`}
                                className="input-field text-xs"
                              />
                            )}
                          </>
                        ) : (
                          <div className="text-red-700 font-medium">
                            Cet enseignant n&apos;a plus de capacité libre ({baseTopic.professor_remaining_capacity} place) — utilisez le matching IA après enregistrement.
                          </div>
                        )}
                      </div>
                    )}

                    <Button type="submit" disabled={submittingProject}>
                      {submittingProject
                        ? 'Enregistrement...'
                        : baseTopic && requestBaseProfDirectly && baseTopic.professor_remaining_capacity > 0
                        ? `Enregistrer et demander à ${baseTopic.professor_name.replace(' [Fictif]', '')}`
                        : 'Enregistrer le projet et trouver un encadrant'}
                    </Button>
                  </form>
                  )}
                </Card>
              </div>

              <div className="space-y-4 lg:col-span-5">
                <Card title={`Mes projets enregistrés (${projects.length})`}>
                  {projects.length === 0 ? (
                    <EmptyState
                      title="Aucun projet déposé"
                      description="Utilisez le formulaire ci-contre pour analyser et enregistrer votre idée de PFE."
                    />
                  ) : (
                    <div className="space-y-3">
                      {projects.map((p) => (
                        <div key={p.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-semibold text-[#2C4B7C]">{p.title}</h4>
                            <Badge variant={statusBadgeVariant(p.status)}>
                              {t.projectStatus[p.status] || p.status}
                            </Badge>
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {p.domain} {p.subdomain ? `· ${p.subdomain}` : ''} ·{' '}
                            {p.visibility === 'PUBLIC' ? 'Public' : 'Privé'}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {[...p.extracted_skills, ...p.preferred_technologies].slice(0, 7).map((sk) => (
                              <Badge key={sk} variant="neutral">
                                {sk}
                              </Badge>
                            ))}
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                            <span className="text-xs text-slate-600">
                              {p.supervisor_name ? `Encadrant : ${p.supervisor_name}` : 'Sans encadrant'}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {!p.supervisor_id && (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setSelectedProjectId(p.id);
                                    setActiveTab('find-supervisor');
                                  }}
                                >
                                  Recommandations IA
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
            </div>
          )}

          {/* TAB 3: EXPLORE PROFESSOR TOPICS — OFFICIAL UNIVERSITY PORTAL TABLE STYLE */}
          {activeTab === 'explore' && (
            <div className="space-y-5">
              {(hasActiveProject || topicPhaseClosed) && (
                <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-amber-700" />
                    <span>
                      {topicPhaseClosed
                        ? 'Phase de choix de sujet clôturée par le département : le catalogue est en consultation uniquement.'
                        : (
                          <>
                            Vous avez déjà un projet PFE actif (
                            <strong>« {teamState?.active_project_title || projects[0]?.title} »</strong>) : le catalogue est en consultation uniquement.
                          </>
                        )}
                    </span>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setActiveTab('find-supervisor')}>
                    Matching Encadrant IA
                  </Button>
                </div>
              )}
              {/* Centered Official Filters + AI Personalized Recommendation Toggle */}
              <div className="mx-auto max-w-5xl rounded-[6px] border border-[#D8DEE6] bg-white p-3.5 shadow-sm">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    size="sm"
                    variant={recommendedOnly ? 'primary' : 'secondary'}
                    disabled={loadingRecTopics}
                    onClick={handleToggleRecommendedTopics}
                    className="w-full sm:w-auto"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {loadingRecTopics
                      ? 'Calcul IA...'
                      : recommendedOnly
                      ? `Afficher tous les sujets (${topics.length})`
                      : 'Recommandés IA pour mon profil'}
                  </Button>

                  <select
                    aria-label="Filtrer par niveau"
                    value={topicLevelFilter}
                    onChange={(e) => {
                      setTopicLevelFilter(e.target.value);
                      setTopicPage(1);
                    }}
                    className="w-full sm:w-auto rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-[#0D6EFD] focus:outline-none min-w-[180px]"
                  >
                    <option value="">Tous les niveaux</option>
                    <option value="L3">Licence 3 (SI / ISIL)</option>
                    <option value="M2">Master 2 (toutes spécialités)</option>
                  </select>

                  <select
                    aria-label="Filtrer par domaine"
                    value={topicDomainFilter}
                    onChange={(e) => {
                      setTopicDomainFilter(e.target.value);
                      setTopicPage(1);
                    }}
                    className="w-full sm:w-auto rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-[#0D6EFD] focus:outline-none min-w-[200px]"
                  >
                    <option value="">Tous les domaines ({topicDomains.length})</option>
                    {topicDomains.map((dom) => (
                      <option key={dom} value={dom}>
                        {dom}
                      </option>
                    ))}
                  </select>

                  <input
                    value={topicSkillFilter}
                    onChange={(e) => {
                      setTopicSkillFilter(e.target.value);
                      setTopicPage(1);
                    }}
                    placeholder="Rechercher (mot-clé, compétence, enseignant)..."
                    className="w-full sm:w-auto sm:flex-1 rounded-[5px] border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-[#0D6EFD] focus:outline-none min-w-[220px]"
                  />

                  {(topicDomainFilter || topicSkillFilter || topicLevelFilter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setTopicDomainFilter('');
                        setTopicSkillFilter('');
                        setTopicLevelFilter('');
                        setTopicPage(1);
                      }}
                      className="text-xs font-semibold text-[#0D6EFD] hover:underline px-2"
                    >
                      Réinitialiser
                    </button>
                  )}
                </div>
              </div>

              {/* Centered Numbered Pagination (Exact Official Portal Style) */}
              {totalTopicPages > 1 && (
                <div className="flex justify-center">
                  <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white shadow-sm text-sm">
                    <button
                      disabled={safeTopicPage <= 1}
                      onClick={() => setTopicPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      ‹
                    </button>
                    {pageNumbers.map((num) => (
                      <button
                        key={num}
                        onClick={() => setTopicPage(num)}
                        className={`border-l border-slate-200 px-3.5 py-1.5 font-medium transition-colors ${
                          num === safeTopicPage
                            ? 'bg-[#0D6EFD] text-white'
                            : 'text-[#0D6EFD] hover:bg-blue-50'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      disabled={safeTopicPage >= totalTopicPages}
                      onClick={() => setTopicPage((p) => Math.min(totalTopicPages, p + 1))}
                      className="border-l border-slate-200 px-3 py-1.5 text-[#0D6EFD] hover:bg-slate-100 disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}

              {filteredTopics.length === 0 ? (
                <EmptyState
                  title="Aucun sujet ne correspond à vos filtres"
                  description="Essayez de réinitialiser les critères de recherche."
                />
              ) : (
                <div className="mx-auto max-w-5xl overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="w-28 border-r border-white/20 px-4 py-3 text-center text-sm font-bold">
                          Code
                        </th>
                        <th className="px-5 py-3 text-center text-sm font-bold">
                          Informations du PFE
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {paginatedTopics.map((tp, idx) => {
                        const { code, cleanTitle } = extractCodeAndTitle(tp);
                        const pills = extractTargetPills(tp.preferred_student_profile);
                        const extraDomains = (tp.domains || []).filter(
                          (d) => d.toLowerCase() !== tp.domain.toLowerCase()
                        );
                        const teamLabel = formatTopicTeamLabel(tp);
                        const rowBg = idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white';
                        return (
                          <tr key={tp.id} className={rowBg}>
                            <td className="border-r border-slate-300 px-3 py-4 align-top text-center text-sm font-bold text-[#223247] whitespace-nowrap">
                              {code}
                            </td>
                            <td className="px-5 py-4 align-top">
                              <h4 className="text-[15px] font-semibold leading-snug text-[#2C4B7C]">
                                {cleanTitle}
                              </h4>
                              <div className="mt-1 text-xs italic text-slate-600">
                                proposé par :{' '}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const found = professors.find((p) => p.id === tp.professor_id);
                                    if (found) setSelectedProfProfile(found);
                                  }}
                                  className="font-semibold text-[#0D6EFD] hover:underline"
                                >
                                  {tp.professor_name}
                                </button>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                                <span>Destiné à :</span>
                                {pills.map((pl, pi) => (
                                  <span key={pi} className="univ-pill">
                                    {pl}
                                  </span>
                                ))}
                                <Badge variant="navy" className="ml-1">
                                  {tp.domain}
                                </Badge>
                                {extraDomains.map((d) => (
                                  <Badge key={d} variant="neutral">
                                    {d}
                                  </Badge>
                                ))}
                                {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                                {tp.match_score !== undefined && (
                                  <Badge variant="green">
                                    Match {tp.match_score.toFixed(0)}%
                                  </Badge>
                                )}
                              </div>
                              {(tp.match_reasons?.length || 0) > 0 && (
                                <div className="mt-1.5 space-y-1 rounded border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] text-emerald-950">
                                  <div>{(tp.match_reasons || []).join(' · ')}</div>
                                  {(tp.missing_skills?.length || 0) > 0 && (
                                    <div className="text-amber-900">
                                      <strong>À développer :</strong>{' '}
                                      {(tp.missing_skills || []).slice(0, 5).join(', ')}
                                    </div>
                                  )}
                                </div>
                              )}

                              <p className="mt-3 text-[13px] leading-relaxed text-slate-700">
                                {tp.description}
                              </p>

                              <div className="mt-2.5 flex flex-wrap gap-1">
                                {(() => {
                                  const allTags = Array.from(
                                    new Set([...tp.required_skills, ...tp.required_technologies])
                                  );
                                  const shown = allTags.slice(0, 6);
                                  const extra = allTags.length - shown.length;
                                  return (
                                    <>
                                      {shown.map((sk) => (
                                        <Badge key={sk} variant="neutral">
                                          {sk}
                                        </Badge>
                                      ))}
                                      {extra > 0 && (
                                        <Badge variant="neutral">+{extra} autres</Badge>
                                      )}
                                      {(tp.preferred_skills || []).slice(0, 2).map((ps) => (
                                        <Badge key={`pref-${ps}`} variant="teal">
                                          + {ps}
                                        </Badge>
                                      ))}
                                    </>
                                  );
                                })()}
                              </div>

                              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 pt-3">
                                <span className="text-[11px] text-slate-500">
                                  Capacité sujet : {tp.available_capacity} · Places libres encadrant :{' '}
                                  <strong>{tp.professor_remaining_capacity}</strong>
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setDetailTopicTarget(tp)}
                                  >
                                    <Eye className="h-3.5 w-3.5" /> Détails
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={hasActiveProject || topicPhaseClosed}
                                    onClick={() => {
                                      setBaseTopic(tp);
                                      setRequestBaseProfDirectly(tp.professor_remaining_capacity > 0);
                                      setBaseProfMessage(
                                        `Bonjour ${tp.professor_name}, je souhaite utiliser votre sujet « ${cleanTitle} » comme base et solliciter votre encadrement.`
                                      );
                                      setTitle(cleanTitle);
                                      setDescription(tp.description);
                                      setDomain(tp.domain);
                                      setSkillsText(tp.required_skills.join(', '));
                                      setTechText(tp.required_technologies.join(', '));
                                      setActiveTab('projects');
                                      setBanner({
                                        type: 'info',
                                        message: `Sujet de ${tp.professor_name} chargé comme base. Adaptez-le si besoin puis envoyez-lui directement la demande.`,
                                      });
                                    }}
                                  >
                                    <BookOpen className="h-3.5 w-3.5" /> Utiliser comme base
                                  </Button>
                                  <Button
                                    size="sm"
                                    disabled={hasActiveProject || topicPhaseClosed || tp.professor_remaining_capacity <= 0}
                                    onClick={() => {
                                      setApplyTopicTarget(tp);
                                      setApplyTopicMessage(
                                        `Bonjour ${tp.professor_name}, je suis très intéressé(e) par votre sujet proposé « ${cleanTitle} » et je souhaite le réaliser sous votre encadrement.`
                                      );
                                    }}
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    {topicPhaseClosed
                                      ? 'Phase clôturée'
                                      : hasActiveProject
                                      ? 'Projet déjà actif'
                                      : tp.professor_remaining_capacity > 0
                                      ? 'Demander ce sujet'
                                      : 'Capacité pleine'}
                                  </Button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Bottom Numbered Pagination */}
              {totalTopicPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-1">
                  <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white shadow-sm text-sm">
                    <button
                      disabled={safeTopicPage <= 1}
                      onClick={() => setTopicPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      ‹
                    </button>
                    {pageNumbers.map((num) => (
                      <button
                        key={num}
                        onClick={() => setTopicPage(num)}
                        className={`border-l border-slate-200 px-3.5 py-1.5 font-medium ${
                          num === safeTopicPage
                            ? 'bg-[#0D6EFD] text-white'
                            : 'text-[#0D6EFD] hover:bg-blue-50'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      disabled={safeTopicPage >= totalTopicPages}
                      onClick={() => setTopicPage((p) => Math.min(totalTopicPages, p + 1))}
                      className="border-l border-slate-200 px-3 py-1.5 text-[#0D6EFD] hover:bg-slate-100 disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                  <span className="text-xs text-slate-500">
                    Page {safeTopicPage} / {totalTopicPages}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* TAB: PROFESSORS DIRECTORY & BIOS (OFFICIAL PORTAL TABLE STYLE) */}
          {activeTab === 'professors' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <input
                  value={profSearch}
                  onChange={(e) => {
                    setProfSearch(e.target.value);
                    setProfPage(1);
                  }}
                  placeholder="Rechercher un enseignant (nom, spécialité, compétence, recherche)..."
                  className="rounded border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 shadow-sm focus:border-[#2F7CF6] focus:outline-none min-w-[270px]"
                />

                <select
                  aria-label="Filtrer les enseignants par domaine"
                  value={profDomainFilter}
                  onChange={(e) => {
                    setProfDomainFilter(e.target.value);
                    setProfPage(1);
                  }}
                  className="rounded border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm focus:border-[#2F7CF6] focus:outline-none min-w-[220px]"
                >
                  <option value="">tous les domaines ({profDomains.length})</option>
                  {profDomains.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom}
                    </option>
                  ))}
                </select>

                <label className="flex items-center gap-2 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#374A67] shadow-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profAvailOnly}
                    onChange={(e) => {
                      setProfAvailOnly(e.target.checked);
                      setProfPage(1);
                    }}
                    className="h-4 w-4 accent-[#0D6EFD]"
                  />
                  Places d&apos;encadrement libres uniquement
                </label>
              </div>

              {totalProfPages > 1 && (
                <div className="flex justify-center">
                  <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white shadow-sm text-sm">
                    <button
                      disabled={safeProfPage <= 1}
                      onClick={() => setProfPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      ‹
                    </button>
                    {profPageNumbers.map((num) => (
                      <button
                        key={num}
                        onClick={() => setProfPage(num)}
                        className={`border-l border-slate-200 px-3.5 py-1.5 font-medium ${
                          num === safeProfPage
                            ? 'bg-[#0D6EFD] text-white'
                            : 'text-[#0D6EFD] hover:bg-blue-50'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      disabled={safeProfPage >= totalProfPages}
                      onClick={() => setProfPage((p) => Math.min(totalProfPages, p + 1))}
                      className="border-l border-slate-200 px-3.5 py-1.5 text-[#0D6EFD] hover:bg-slate-100 disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}

              {filteredProfessors.length === 0 ? (
                <EmptyState
                  title="Aucun enseignant trouvé"
                  description="Essayez d'élargir vos filtres de recherche."
                />
              ) : (
                <div className="mx-auto max-w-5xl overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="w-56 border-r border-white/20 px-4 py-3 text-center text-sm font-bold">
                          Enseignant &amp; Capacité
                        </th>
                        <th className="px-5 py-3 text-center text-sm font-bold">
                          Aperçu du Profil, Expérience &amp; Domaines
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {paginatedProfessors.map((prof, idx) => {
                        const profTopicsCount = topics.filter((tp) => tp.professor_id === prof.id).length;
                        const isOpen = prof.availability && prof.remaining_capacity > 0;
                        return (
                          <tr key={prof.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                            <td className="border-r border-slate-300 px-4 py-4 align-top text-center">
                              <div className="text-sm font-bold text-[#2C4B7C]">{prof.full_name}</div>
                              <div className="mt-0.5 text-[11px] italic text-slate-600">
                                {prof.academic_grade}
                              </div>
                              <div className="mt-2.5 flex flex-col items-center gap-1.5">
                                <Badge variant={isOpen ? 'green' : 'red'}>
                                  {isOpen
                                    ? `${prof.remaining_capacity} place(s) libre(s) (${prof.current_supervision_count}/${prof.maximum_supervision_capacity})`
                                    : `Complet (${prof.current_supervision_count}/${prof.maximum_supervision_capacity})`}
                                </Badge>
                                <span className="text-[11px] text-slate-500">
                                  {profTopicsCount} sujet(s) proposé(s)
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top">
                              <div className="text-[15px] font-semibold text-[#2C4B7C]">
                                {prof.academic_specialization}
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {(prof.domains || []).map((d) => (
                                  <span key={d} className="univ-pill">
                                    {d}
                                  </span>
                                ))}
                              </div>
                              {prof.previous_experience && (
                                <p className="mt-2.5 text-[13px] leading-relaxed text-slate-700">
                                  {prof.previous_experience}
                                </p>
                              )}
                              <div className="mt-2.5 flex flex-wrap gap-1">
                                {[
                                  ...(prof.technical_skills || []),
                                  ...(prof.programming_languages || []),
                                  ...(prof.frameworks || []),
                                ]
                                  .slice(0, 10)
                                  .map((sk) => (
                                    <Badge key={sk} variant="neutral">
                                      {sk}
                                    </Badge>
                                  ))}
                              </div>
                              {prof.research_interests?.length > 0 && (
                                <div className="mt-2 text-xs text-slate-600">
                                  <strong>Axes de recherche :</strong> {prof.research_interests.join(' · ')}
                                </div>
                              )}
                              <div className="mt-3 flex justify-end border-t border-slate-300/70 pt-2.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setSelectedProfProfile(prof)}
                                >
                                  Voir la fiche complète &amp; ses sujets ({profTopicsCount})
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AI SUPERVISOR MATCHING */}
          {activeTab === 'find-supervisor' && (
            <div className="space-y-4">
              {projects.length === 0 ? (
                <EmptyState
                  title="Déposez d'abord un projet PFE"
                  description="Le moteur IA analyse votre projet pour recommander les enseignants les plus compatibles."
                  action={<Button onClick={() => setActiveTab('projects')}>Déposer mon projet</Button>}
                />
              ) : (
                <>
                  <Card
                    title="Encadrants recommandés"
                    actions={
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Sélectionner un projet"
                          value={selectedProjectId || ''}
                          onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                          className="input-field w-auto text-xs"
                        >
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                        {compareIds.length >= 2 && (
                          <Button size="sm" onClick={() => setShowCompareModal(true)}>
                            <Scale className="h-3.5 w-3.5" /> Comparer ({compareIds.length})
                          </Button>
                        )}
                      </div>
                    }
                  >
                    {matchingLoading ? (
                      <Spinner label="Calcul de compatibilité IA en cours..." />
                    ) : matchingData ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-[#F1F5F9] px-3.5 py-2 text-xs text-slate-700">
                          <div>
                            <strong>Pondérations :</strong> Compétences{' '}
                            {Math.round(matchingData.weights_used.technical_skills * 100)}% · Sémantique{' '}
                            {Math.round(matchingData.weights_used.semantic_similarity * 100)}% · Domaine{' '}
                            {Math.round(matchingData.weights_used.academic_domain * 100)}% · Recherche{' '}
                            {Math.round(matchingData.weights_used.research_interests * 100)}%
                          </div>
                        </div>

                        <div className="space-y-3">
                          {matchingData.recommendations.map((rec, index) => {
                            const isCompared = compareIds.includes(rec.professor_id);
                            const alreadyRequested = requests.some(
                              (r) =>
                                r.project_id === selectedProjectId &&
                                r.professor_id === rec.professor_id &&
                                (r.status === 'PENDING' || r.status === 'ACCEPTED')
                            );
                            return (
                              <div
                                key={rec.professor_id}
                                className="rounded-md border border-slate-200 bg-white p-4 hover:border-[#2BA6E0] transition-colors"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant={index === 0 ? 'teal' : 'navy'}>#{index + 1}</Badge>
                                      <h4 className="text-base font-bold text-[#2C4B7C]">{rec.full_name}</h4>
                                      <span className="text-xs text-slate-500">({rec.academic_grade})</span>
                                      <Badge variant="green">
                                        Capacité : {rec.remaining_capacity} place(s) libre(s) (
                                        {rec.current_supervision_count}/{rec.maximum_supervision_capacity})
                                      </Badge>
                                    </div>
                                    <p className="mt-1 text-xs font-medium text-slate-700">
                                      {rec.academic_specialization}
                                    </p>
                                  </div>

                                  <div className="text-right">
                                    <div className="text-2xl font-bold text-[#0D6EFD]">
                                      {rec.overall_score.toFixed(0)}%
                                    </div>
                                    <div className="text-[11px] text-slate-500">Compatibilité globale</div>
                                  </div>
                                </div>

                                {/* Score Breakdown */}
                                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                  <ScoreBar
                                    label="Compétences techniques"
                                    value={rec.score_breakdown.technical_skills}
                                    weightLabel={`${Math.round(matchingData.weights_used.technical_skills * 100)}%`}
                                  />
                                  <ScoreBar
                                    label="Similarité sémantique"
                                    value={rec.score_breakdown.semantic_similarity}
                                    weightLabel={`${Math.round(matchingData.weights_used.semantic_similarity * 100)}%`}
                                  />
                                  <ScoreBar
                                    label="Domaine académique"
                                    value={rec.score_breakdown.academic_domain}
                                    weightLabel={`${Math.round(matchingData.weights_used.academic_domain * 100)}%`}
                                  />
                                  <ScoreBar
                                    label="Axes de recherche"
                                    value={rec.score_breakdown.research_interests}
                                    weightLabel={`${Math.round(matchingData.weights_used.research_interests * 100)}%`}
                                  />
                                </div>

                                {/* Grounded Explanations & Skills */}
                                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
                                  <div>
                                    <div className="text-xs font-semibold text-[#2C4B7C]">
                                      Pourquoi cette recommandation ?
                                    </div>
                                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                                      {rec.explanations.map((ex, i) => (
                                        <li key={i}>{ex}</li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div className="space-y-2">
                                    {rec.matched_skills.length > 0 && (
                                      <div>
                                        <span className="text-[11px] font-semibold text-emerald-800">
                                          Compétences vérifiées :
                                        </span>
                                        <div className="mt-1 flex flex-wrap gap-1">
                                          {rec.matched_skills.map((s) => (
                                            <Badge key={s} variant="green">
                                              {s}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    {rec.missing_or_unverified_skills.length > 0 && (
                                      <div>
                                        <span className="text-[11px] font-semibold text-amber-800">
                                          Non vérifiées dans le profil :
                                        </span>
                                        <div className="mt-1 flex flex-wrap gap-1">
                                          {rec.missing_or_unverified_skills.map((s) => (
                                            <Badge key={s} variant="amber">
                                              {s}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Actions + Feedback */}
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                  <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <span>Pertinence :</span>
                                    <button
                                      onClick={() =>
                                        handleSendFeedback(rec.professor_id, 'RELEVANT', rec.overall_score)
                                      }
                                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                                        feedbackSent[rec.professor_id] === 'RELEVANT'
                                          ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                                          : 'border-slate-200 hover:bg-slate-50'
                                      }`}
                                    >
                                      <ThumbsUp className="h-3 w-3" /> Pertinent
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleSendFeedback(rec.professor_id, 'NOT_RELEVANT', rec.overall_score)
                                      }
                                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                                        feedbackSent[rec.professor_id] === 'NOT_RELEVANT'
                                          ? 'border-red-300 bg-red-50 text-red-800'
                                          : 'border-slate-200 hover:bg-slate-50'
                                      }`}
                                    >
                                      <ThumbsDown className="h-3 w-3" /> Peu pertinent
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        setCompareIds((prev) =>
                                          prev.includes(rec.professor_id)
                                            ? prev.filter((id) => id !== rec.professor_id)
                                            : prev.length < 3
                                            ? [...prev, rec.professor_id]
                                            : prev
                                        )
                                      }
                                    >
                                      {isCompared ? 'Retirer comparaison' : 'Comparer'}
                                    </Button>

                                    <Button
                                      size="sm"
                                      disabled={
                                        alreadyRequested ||
                                        Boolean(projects.find((p) => p.id === selectedProjectId)?.supervisor_id)
                                      }
                                      onClick={() => {
                                        setRequestModalError(null);
                                        setRequestTarget(rec);
                                        setRequestMessage(
                                          `Bonjour ${rec.full_name}, mon projet « ${matchingData.project_title} » correspond à votre expertise (${rec.matched_skills.slice(0, 3).join(', ')}). Je souhaite solliciter votre encadrement.`
                                        );
                                      }}
                                    >
                                      <Send className="h-3.5 w-3.5" />
                                      {projects.find((p) => p.id === selectedProjectId)?.supervisor_id
                                        ? 'Projet déjà encadré'
                                        : alreadyRequested
                                        ? 'Demande déjà envoyée'
                                        : "Demander l'encadrement"}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Transparent Capacity-Filtered Professors */}
                        {matchingData.filtered_out.length > 0 && (
                          <div className="rounded border border-slate-200 bg-[#F1F5F9] p-4">
                            <div className="text-xs font-semibold text-[#2C4B7C]">
                              Enseignants exclus par contrainte de capacité / disponibilité (
                              {matchingData.filtered_out.length})
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              La capacité est une contrainte stricte d&apos;éligibilité et n&apos;influe jamais sur le score technique.
                            </p>
                            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                              {matchingData.filtered_out.map((f) => (
                                <div
                                  key={f.professor_id}
                                  className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-xs"
                                >
                                  <div>
                                    <div className="font-semibold text-slate-700">{f.full_name}</div>
                                    <div className="text-[11px] text-red-700">{f.ineligibility_reason}</div>
                                  </div>
                                  <Badge variant="neutral">Score : {f.overall_score.toFixed(0)}%</Badge>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </Card>
                </>
              )}
            </div>
          )}

          {/* TAB 5: MY REQUESTS + PROFESSOR INTERESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-5">
              <Card title={`Mes demandes d'encadrement (${requests.length})`}>
                {requests.length === 0 ? (
                  <EmptyState
                    title="Aucune demande envoyée"
                    description="Utilisez l'onglet « Trouver un Encadrant » pour envoyer une demande à un enseignant compatible."
                    action={
                      <Button onClick={() => setActiveTab('find-supervisor')}>Trouver un encadrant</Button>
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {requests.map((r) => (
                      <div key={r.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-[#2C4B7C]">{r.professor_name}</h4>
                              <Badge variant={statusBadgeVariant(r.status)}>
                                {t.requestStatus[r.status] || r.status}
                              </Badge>
                              {r.compatibility_score !== null && (
                                <Badge variant="teal">Compatibilité {r.compatibility_score.toFixed(0)}%</Badge>
                              )}
                            </div>
                            <div className="mt-1 text-xs text-slate-600">
                              Projet : <strong>{r.project_title}</strong>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {r.status === 'REVISION_REQUESTED' && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setResubmitError(null);
                                  setResubmitTarget(r);
                                  setResubmitTitle(r.project_title);
                                  setResubmitDesc(r.project_description || '');
                                  setResubmitMsg(
                                    `Bonjour ${r.professor_name}, j'ai pris en compte vos remarques et mis à jour mon projet.`
                                  );
                                }}
                              >
                                Modifier l&apos;idée &amp; Resoumettre
                              </Button>
                            )}
                            {(r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                              <Button size="sm" variant="secondary" onClick={() => handleCancelRequest(r.id)}>
                                Annuler la demande
                              </Button>
                            )}
                          </div>
                        </div>
                        {r.message && (
                          <p className="mt-2 text-xs text-slate-600">
                            <strong>Votre message :</strong> {r.message}
                          </p>
                        )}
                        {r.professor_response_note && (
                          <p className="mt-1.5 rounded bg-white p-2 text-xs text-[#2C4B7C] border border-slate-200">
                            <strong>Réponse enseignant :</strong> {r.professor_response_note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {profInterests.length > 0 && (
                <Card
                  title="Enseignants intéressés par vos projets publics"
                  subtitle="Découverte bidirectionnelle : vous restez libre d'accepter ou de décliner."
                >
                  <div className="space-y-3">
                    {profInterests.map((pi) => (
                      <div key={pi.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2C4B7C]">{pi.professor_name}</div>
                            <div className="text-xs text-slate-500">
                              {pi.professor_specialization} · Projet : {pi.project_title}
                            </div>
                          </div>
                          <Badge variant={statusBadgeVariant(pi.status)}>{pi.status}</Badge>
                        </div>
                        <p className="mt-2 text-xs text-slate-700">{pi.message}</p>
                        {pi.status === 'PENDING' && (
                          <div className="mt-3 flex gap-2">
                            <Button size="sm" onClick={() => handleRespondInterest(pi.id, 'ACCEPTED')}>
                              Accepter le contact
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleRespondInterest(pi.id, 'DECLINED')}
                            >
                              Décliner
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* TAB 6: MY SUPERVISOR & MILESTONES */}
          {activeTab === 'supervisor' && (
            <div className="space-y-5">
              {!supervisedProject ? (
                <EmptyState
                  title="Aucun encadrant confirmé pour le moment"
                  description="Dès qu'un enseignant acceptera votre demande, ses coordonnées et vos jalons de suivi apparaîtront ici."
                  action={
                    <Button onClick={() => setActiveTab('find-supervisor')}>
                      Découvrir des encadrants
                    </Button>
                  }
                />
              ) : (
                <>
                  <Card title="Mon encadrant académique">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="text-lg font-bold text-[#2C4B7C]">
                          {supervisedProject.supervisor_name}
                        </div>
                        <div className="text-sm text-slate-600">
                          {supervisedProject.supervisor_specialization}
                        </div>
                        <div className="mt-1 font-mono text-xs text-[#0D6EFD]">
                          {supervisedProject.supervisor_email}
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
                        <div className="font-semibold text-[#2C4B7C]">Projet encadré</div>
                        <div className="mt-1 text-slate-700">{supervisedProject.title}</div>
                        <div className="mt-2">
                          <Badge variant={statusBadgeVariant(supervisedProject.status)}>
                            {t.projectStatus[supervisedProject.status] || supervisedProject.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card
                    title="Avancement détaillé du PFE (7 étapes officielles)"
                    subtitle={`Avancement global : ${supervisedProject.overall_progress_pct ?? 0}% · Jalons en retard : ${supervisedProject.delayed_milestones_count ?? 0}`}
                    actions={
                      <Badge
                        variant={
                          supervisedProject.health_status === 'DELAYED'
                            ? 'red'
                            : supervisedProject.health_status === 'AT_RISK'
                            ? 'amber'
                            : 'green'
                        }
                      >
                        {supervisedProject.health_status === 'DELAYED'
                          ? 'Retard détecté'
                          : supervisedProject.health_status === 'AT_RISK'
                          ? 'Révision demandée'
                          : 'Dans les délais'}
                      </Badge>
                    }
                  >
                    <div className="mb-4 space-y-2.5 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
                      <ScoreBar
                        label="Avancement réel (évalué par l'encadrant)"
                        value={supervisedProject.overall_progress_pct ?? 0}
                      />
                      <ScoreBar
                        label="Avancement attendu à ce jour (selon les échéances)"
                        value={(supervisedProject as any).expected_progress_pct ?? 0}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-600">
                        <span>
                          Écart réel vs attendu :{' '}
                          <strong
                            className={
                              ((supervisedProject as any).progress_delta_pct ?? 0) < 0
                                ? 'text-red-700'
                                : 'text-emerald-700'
                            }
                          >
                            {((supervisedProject as any).progress_delta_pct ?? 0) >= 0 ? '+' : ''}
                            {(supervisedProject as any).progress_delta_pct ?? 0}%
                          </strong>
                        </span>
                        <Badge
                          variant={
                            (supervisedProject as any).schedule_pace === 'BEHIND'
                              ? 'red'
                              : (supervisedProject as any).schedule_pace === 'AHEAD'
                              ? 'green'
                              : 'teal'
                          }
                        >
                          {(supervisedProject as any).schedule_pace === 'BEHIND'
                            ? 'En retard sur le planning'
                            : (supervisedProject as any).schedule_pace === 'AHEAD'
                            ? 'En avance sur le planning'
                            : 'Rythme conforme au planning'}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {supervisedProject.milestones.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-[4px] border p-4 ${
                            m.is_delayed
                              ? 'border-red-300 bg-red-50/40'
                              : m.status === 'REVISION_REQUESTED'
                              ? 'border-amber-300 bg-amber-50/40'
                              : 'border-[#D8DEE6] bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-[#2C4B7C]">{m.title}</span>
                                <Badge variant={statusBadgeVariant(m.status)}>
                                  {t.milestoneStatus[m.status] || m.status}
                                </Badge>
                                <Badge variant="navy">{m.progress_pct}%</Badge>
                                {m.is_delayed && <Badge variant="red">En retard</Badge>}
                              </div>
                              <div className="mt-1 text-xs text-slate-600">
                                {m.description} {m.due_date ? `· Échéance : ${m.due_date}` : ''}
                              </div>
                              <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full ${
                                    m.status === 'APPROVED'
                                      ? 'bg-emerald-600'
                                      : m.is_delayed
                                      ? 'bg-red-600'
                                      : 'bg-[#0D6EFD]'
                                  }`}
                                  style={{ width: `${m.progress_pct}%` }}
                                />
                              </div>
                              {m.deliverable_link && (
                                <div className="mt-1.5 text-xs">
                                  <strong>Livrable :</strong>{' '}
                                  <a
                                    href={m.deliverable_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#0D6EFD] underline"
                                  >
                                    {m.deliverable_link}
                                  </a>
                                </div>
                              )}
                              {m.professor_feedback && (
                                <div className="mt-2 rounded border border-[#B6D4FE] bg-white px-3 py-2 text-xs text-[#223247]">
                                  <strong>Remarque de l&apos;encadrant :</strong> {m.professor_feedback}
                                </div>
                              )}
                            </div>

                            {m.status !== 'APPROVED' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setMilestoneModalError(null);
                                  setEditingMilestone({
                                    projectId: supervisedProject.id,
                                    milestone: m,
                                    progress: m.progress_pct,
                                    status:
                                      m.status === 'NOT_STARTED'
                                        ? 'IN_PROGRESS'
                                        : m.status === 'REVISION_REQUESTED'
                                        ? 'SUBMITTED'
                                        : m.status,
                                    link: m.deliverable_link || '',
                                    note: m.student_note || '',
                                  });
                                }}
                              >
                                Soumettre livrable
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card title="Soutenance & Commission de Jury">
                    {defenseSchedule ? (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-3 text-xs">
                          <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                            <div className="flex items-center gap-1.5 font-bold uppercase text-[11px] text-[#374A67]">
                              <Calendar className="h-3.5 w-3.5 text-[#0D6EFD]" /> Date &amp; Horaire
                            </div>
                            <div className="mt-1 font-bold text-[#2C4B7C]">
                              {defenseSchedule.date} · {defenseSchedule.start_time}–{defenseSchedule.end_time}
                            </div>
                          </div>
                          <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                            <div className="font-bold uppercase text-[11px] text-[#374A67]">Salle</div>
                            <div className="mt-1 font-bold text-[#2C4B7C]">
                              {defenseSchedule.room_name} ({defenseSchedule.room_building})
                            </div>
                          </div>
                          <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                            <div className="font-bold uppercase text-[11px] text-[#374A67]">Jury</div>
                            <div className="mt-1 font-bold text-emerald-700">
                              {defenseSchedule.jury_members.length} membres affectés
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {defenseSchedule.jury_members.map((jm: any) => (
                            <div
                              key={jm.professor_id}
                              className="inline-flex items-center gap-1.5 rounded border border-[#D8DEE6] bg-white px-2.5 py-1.5 text-xs"
                            >
                              <Badge variant={jm.role === 'PRESIDENT' ? 'navy' : jm.role === 'SUPERVISOR' ? 'green' : 'teal'}>
                                {t.juryRole[jm.role] || jm.role}
                              </Badge>
                              <span className="font-semibold text-[#2C4B7C]">{jm.professor_name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Votre soutenance n&apos;est pas encore planifiée. Votre date, salle et jury apparaîtront ici dès publication du planning.
                      </p>
                    )}
                  </Card>

                  {/* Official Defense Grade & Mention Card */}
                  <Card title="Note de soutenance & appréciation du jury">
                    {publishedGrade?.is_published && publishedGrade.defense_result ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-emerald-300 bg-emerald-50/70 p-4">
                          <div>
                            <div className="text-xs font-semibold uppercase text-emerald-800">
                              Note finale officielle validée
                            </div>
                            <div className="mt-1 text-3xl font-extrabold text-[#223247]">
                              {publishedGrade.defense_result.final_score.toFixed(2)} / 20
                            </div>
                          </div>
                          <Badge variant="green" className="px-4 py-1.5 text-sm">
                            Mention : {publishedGrade.defense_result.mention}
                          </Badge>
                        </div>

                        {publishedGrade.defense_result.organized_feedback?.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-bold uppercase text-[#374A67]">
                              Synthèse organisée des observations du jury
                            </div>
                            {publishedGrade.defense_result.organized_feedback.map((fb: any, i: number) => (
                              <div
                                key={i}
                                className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-[#2C4B7C]">
                                    {t.juryRole[fb.role] || fb.role} — {fb.professor_name}
                                  </span>
                                  <Badge variant="navy">{fb.score}/20</Badge>
                                </div>
                                <p className="mt-1 text-slate-700">{fb.comment}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600">
                        {publishedGrade?.status_message ||
                          'Les résultats officiels de soutenance apparaîtront ici dès validation par le département.'}
                      </p>
                    )}
                  </Card>
                </>
              )}
            </div>
          )}

          {/* TAB 7: STUDENT PROFILE MANAGEMENT */}
          {activeTab === 'profile' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <Card title="Mon profil">
                  <form onSubmit={handleSaveStudentProfile} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Nom complet *</label>
                        <input
                          required
                          minLength={3}
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Parcours / Spécialité LMD *</label>
                        <select
                          value={editSpec}
                          disabled={Boolean(teamState?.in_team)}
                          onChange={(e) => setEditSpec(e.target.value)}
                          className="input-field disabled:bg-slate-100 disabled:text-slate-500"
                        >
                          {editSpec && !LMD_TRACKS.includes(editSpec) && (
                            <option value={editSpec}>{editSpec}</option>
                          )}
                          {LMD_TRACKS.map((tr) => (
                            <option key={tr} value={tr}>
                              {tr}
                            </option>
                          ))}
                        </select>
                        {teamState?.in_team && (
                          <p className="mt-1 text-[11px] text-amber-700">
                            Verrouillée car vous faites partie du groupe « {teamState.team.name} » (règle même spécialité).
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="label-field">
                        Compétences techniques (séparées par des virgules)
                      </label>
                      <input
                        value={editSkills}
                        onChange={(e) => setEditSkills(e.target.value)}
                        placeholder="Ex. Python, PyTorch, React, FastAPI, Docker, SQL"
                        className="input-field"
                      />
                      {editSkills.trim() && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {editSkills
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((s) => (
                              <Badge key={s} variant="teal">
                                {s}
                              </Badge>
                            ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="label-field">
                        Centres d&apos;intérêt &amp; axes de recherche (séparés par des virgules)
                      </label>
                      <input
                        value={editResearch}
                        onChange={(e) => setEditResearch(e.target.value)}
                        placeholder="Ex. Trustworthy AI, Vision par Ordinateur, Cybersécurité, Cloud"
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="label-field">Présentation / Biographie courte</label>
                      <textarea
                        rows={3}
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        placeholder="Décrivez brièvement votre parcours, vos projets antérieurs ou vos objectifs de PFE..."
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="label-field">Visibilité de mon profil</label>
                      <select
                        value={editProfileVisibility}
                        onChange={(e) =>
                          setEditProfileVisibility(e.target.value as 'PUBLIC' | 'PRIVATE')
                        }
                        className="input-field max-w-md"
                      >
                        <option value="PUBLIC">Public (visible par les enseignants et camarades)</option>
                        <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
                      </select>
                    </div>

                    <div className="flex justify-end border-t border-slate-200 pt-4">
                      <Button type="submit" disabled={savingProfile}>
                        {savingProfile ? 'Enregistrement...' : 'Enregistrer mon profil'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              <div className="space-y-4 lg:col-span-4">
                <Card title="Carte Étudiant Universitaire">
                  <div className="space-y-3 text-xs">
                    <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                      <div className="text-[11px] uppercase font-bold text-[#374A67]">Identité</div>
                      <div className="mt-1 text-sm font-bold text-[#2C4B7C]">
                        {(studentProfile?.full_name || user?.full_name || '').replace(' [Fictif]', '')}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                        {studentProfile?.email || user?.email}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-500">Matricule</div>
                        <div className="mt-0.5 font-mono font-bold text-[#223247]">
                          {studentProfile?.student_number || '—'}
                        </div>
                      </div>
                      <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-500">Année</div>
                        <div className="mt-0.5 font-semibold text-[#223247]">
                          {studentProfile?.academic_year || '—'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
                      <div className="text-[10px] uppercase text-slate-500">Département</div>
                      <div className="mt-0.5 font-semibold text-[#223247]">
                        {studentProfile?.department_name || "Département d'Informatique"}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* Structured Topic Details Modal */}
      <Modal
        open={Boolean(detailTopicTarget)}
        title="Fiche Détaillée du Sujet PFE"
        onClose={() => setDetailTopicTarget(null)}
        maxWidth="max-w-3xl"
      >
        {detailTopicTarget && (() => {
          const { code, cleanTitle } = extractCodeAndTitle(detailTopicTarget);
          const pills = extractTargetPills(detailTopicTarget.preferred_student_profile);
          const extraDomains = (detailTopicTarget.domains || []).filter(
            (d) => d.toLowerCase() !== detailTopicTarget.domain.toLowerCase()
          );
          const teamLabel = formatTopicTeamLabel(detailTopicTarget);
          const prefSkills = detailTopicTarget.preferred_skills || [];
          const keywords = detailTopicTarget.keywords || [];
          const deliverables = detailTopicTarget.expected_deliverables || [];
          const showProblem =
            Boolean(detailTopicTarget.problem_statement?.trim()) &&
            detailTopicTarget.problem_statement?.trim() !== detailTopicTarget.description.trim();
          return (
            <div className="space-y-4 text-xs">
              <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <Badge variant="navy">{code}</Badge>
                  <Badge variant="teal">{detailTopicTarget.domain}</Badge>
                  {extraDomains.map((d) => (
                    <Badge key={d} variant="neutral">
                      {d}
                    </Badge>
                  ))}
                  {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                  {pills.map((pl, i) => (
                    <span key={i} className="univ-pill">
                      {pl}
                    </span>
                  ))}
                </div>
                <h3 className="text-base font-bold text-[#2C4B7C]">{cleanTitle}</h3>
                <div className="mt-1.5 text-slate-600">
                  Encadrant : <strong>{detailTopicTarget.professor_name}</strong> · Places encadrant libres :{' '}
                  <strong>{detailTopicTarget.professor_remaining_capacity}</strong> · Capacité sujet :{' '}
                  <strong>{detailTopicTarget.available_capacity}</strong>
                </div>
              </div>

              {showProblem && (
                <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
                  <div className="font-bold text-[#2C4B7C] mb-1">Problématique scientifique</div>
                  <p className="text-[13px] leading-relaxed text-slate-700">
                    {detailTopicTarget.problem_statement}
                  </p>
                </div>
              )}

              <div className="rounded border border-[#D8DEE6] bg-white p-3.5">
                <div className="font-bold text-[#374A67] mb-1">Description &amp; Objectifs du PFE</div>
                <p className="text-[13px] leading-relaxed text-slate-700">{detailTopicTarget.description}</p>
                {detailTopicTarget.expected_objectives && (
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Objectifs :</strong> {detailTopicTarget.expected_objectives}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Compétences requises</div>
                  <div className="flex flex-wrap gap-1">
                    {detailTopicTarget.required_skills.map((sk) => (
                      <Badge key={sk} variant="neutral">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#D8DEE6] bg-white p-3">
                  <div className="font-bold text-[#374A67] mb-1.5">Technologies &amp; Outils</div>
                  <div className="flex flex-wrap gap-1">
                    {detailTopicTarget.required_technologies.length > 0 ? (
                      detailTopicTarget.required_technologies.map((tech) => (
                        <Badge key={tech} variant="teal">
                          {tech}
                        </Badge>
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
                          <Badge key={sk} variant="teal">
                            + {sk}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {keywords.length > 0 && (
                    <div className="rounded border border-[#D8DEE6] bg-white p-3">
                      <div className="font-bold text-[#374A67] mb-1.5">Mots-clés</div>
                      <div className="flex flex-wrap gap-1">
                        {keywords.map((kw) => (
                          <span
                            key={kw}
                            className="rounded border border-[#D8DEE6] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            #{kw}
                          </span>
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
                <Button variant="secondary" onClick={() => setDetailTopicTarget(null)}>
                  Fermer
                </Button>
                <Button
                  disabled={hasActiveProject || detailTopicTarget.professor_remaining_capacity <= 0}
                  onClick={() => {
                    const tp = detailTopicTarget;
                    setDetailTopicTarget(null);
                    setApplyTopicTarget(tp);
                    setApplyTopicMessage(
                      `Bonjour ${tp.professor_name}, après lecture de la fiche détaillée du sujet « ${cleanTitle} », je souhaite solliciter votre encadrement.`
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

      {/* Full Professor Overview / Bio Modal */}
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
                    <div className="text-base font-bold text-[#2C4B7C]">
                      {selectedProfProfile.full_name}
                    </div>
                    <div className="text-xs italic text-slate-600">
                      {selectedProfProfile.academic_grade} · {selectedProfProfile.department_name}
                    </div>
                    <div className="mt-1 font-semibold text-[#223247]">
                      {selectedProfProfile.academic_specialization}
                    </div>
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
                  <p className="mt-3 text-[13px] leading-relaxed text-slate-700">
                    {selectedProfProfile.previous_experience}
                  </p>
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
                      <Badge key={s} variant="neutral">
                        {s}
                      </Badge>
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
                        <div
                          key={tp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D8DEE6] bg-[#F8FAFC] p-2.5"
                        >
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
                              setSelectedProfProfile(null);
                              setApplyTopicTarget(tp);
                              setApplyTopicMessage(
                                `Bonjour ${tp.professor_name}, après consultation de votre profil, je souhaite travailler avec vous sur le sujet « ${cleanTitle} ».`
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

      {/* Milestone Deliverable Submission Modal (Progress % controlled exclusively by Supervisor) */}
      <Modal
        open={Boolean(editingMilestone)}
        title={`Soumettre un livrable — ${editingMilestone?.milestone?.title || ''}`}
        onClose={() => {
          setEditingMilestone(null);
          setMilestoneModalError(null);
        }}
      >
        {editingMilestone && (
          <div className="space-y-4">
            {milestoneModalError && (
              <AlertBanner
                type="error"
                message={milestoneModalError}
                onDismiss={() => setMilestoneModalError(null)}
              />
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
                onChange={(e) =>
                  setEditingMilestone({ ...editingMilestone, status: e.target.value })
                }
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
                onChange={(e) =>
                  setEditingMilestone({ ...editingMilestone, link: e.target.value })
                }
                placeholder="https://github.com/..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Note de progression</label>
              <textarea
                rows={3}
                value={editingMilestone.note}
                onChange={(e) =>
                  setEditingMilestone({ ...editingMilestone, note: e.target.value })
                }
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={savingMilestone}
                onClick={() => {
                  setEditingMilestone(null);
                  setMilestoneModalError(null);
                }}
              >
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
        onClose={() => {
          setResubmitTarget(null);
          setResubmitError(null);
        }}
        maxWidth="max-w-xl"
      >
        {resubmitTarget && (
          <div className="space-y-4">
            {resubmitError && (
              <AlertBanner
                type="error"
                message={resubmitError}
                onDismiss={() => setResubmitError(null)}
              />
            )}
            {resubmitTarget.professor_response_note && (
              <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>Modifications demandées par l&apos;enseignant :</strong>{' '}
                {resubmitTarget.professor_response_note}
              </div>
            )}
            <div>
              <label className="label-field">Titre révisé du projet *</label>
              <input
                value={resubmitTitle}
                onChange={(e) => setResubmitTitle(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Description mise à jour *</label>
              <textarea
                rows={4}
                value={resubmitDesc}
                onChange={(e) => setResubmitDesc(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Message de réponse à l&apos;enseignant</label>
              <textarea
                rows={2}
                value={resubmitMsg}
                onChange={(e) => setResubmitMsg(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={resubmitting}
                onClick={() => {
                  setResubmitTarget(null);
                  setResubmitError(null);
                }}
              >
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
        onClose={() => {
          setApplyTopicTarget(null);
          setApplyTopicError(null);
        }}
      >
        {applyTopicTarget && (
          <div className="space-y-4">
            {applyTopicError && (
              <AlertBanner
                type="error"
                message={applyTopicError}
                onDismiss={() => setApplyTopicError(null)}
              />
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
              <textarea
                rows={4}
                value={applyTopicMessage}
                onChange={(e) => setApplyTopicMessage(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={applyingTopic}
                onClick={() => {
                  setApplyTopicTarget(null);
                  setApplyTopicError(null);
                }}
              >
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
        onClose={() => {
          setRequestTarget(null);
          setRequestModalError(null);
        }}
      >
        {requestTarget && (
          <div className="space-y-4">
            {requestModalError && (
              <AlertBanner
                type="error"
                message={requestModalError}
                onDismiss={() => setRequestModalError(null)}
              />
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
              <textarea
                rows={4}
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={sendingRequest}
                onClick={() => {
                  setRequestTarget(null);
                  setRequestModalError(null);
                }}
              >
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
                  <th key={p.professor_id} className="p-2.5 font-bold text-white">
                    {p.full_name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Score global</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5 text-base font-bold text-[#0D6EFD]">
                    {p.overall_score.toFixed(0)}%
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Spécialisation</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5">
                    {p.academic_specialization}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Compétences / Sémantique / Domaine / Recherche</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5">
                    {p.score_breakdown.technical_skills.toFixed(0)}% /{' '}
                    {p.score_breakdown.semantic_similarity.toFixed(0)}% /{' '}
                    {p.score_breakdown.academic_domain.toFixed(0)}% /{' '}
                    {p.score_breakdown.research_interests.toFixed(0)}%
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Compétences correspondantes</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5">
                    {p.matched_skills.join(', ') || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Non vérifiées</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5 text-amber-800">
                    {p.missing_or_unverified_skills.join(', ') || 'Aucune'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-slate-600">Capacité restante</td>
                {comparedProfessors.map((p) => (
                  <td key={p.professor_id} className="p-2.5">
                    {p.remaining_capacity} / {p.maximum_supervision_capacity}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </AppShell>
  );
};
