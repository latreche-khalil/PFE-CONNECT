import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookPlus,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  FolderCheck,
  Inbox,
  LayoutDashboard,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavItem } from '../../components/layout/AppShell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ConfirmModal,
  DashboardSkeleton,
  EmptyState,
  Modal,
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
import { cleanDisplayName } from '../../utils/format';
import {
  CampaignPhasesState,
  ProfessorProfile,
  ProjectTopicItem,
  SupervisionRequestItem,
  TopicMetadataSuggestion,
} from '../../types';

export const ProfessorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshNotifications } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const didAutoRedirectProfileRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [profile, setProfile] = useState<ProfessorProfile | null>(null);
  const [requests, setRequests] = useState<SupervisionRequestItem[]>([]);
  const [supervised, setSupervised] = useState<any[]>([]);
  const [topics, setTopics] = useState<ProjectTopicItem[]>([]);
  const [publicProjects, setPublicProjects] = useState<any[]>([]);
  const [availabilitySlots, setAvailabilitySlots] = useState<any[]>([]);
  const [juryAssignments, setJuryAssignments] = useState<any[]>([]);
  const [rubric, setRubric] = useState<{ key: string; label: string; weight: number }[]>([]);
  const [pfeCalendar, setPfeCalendar] = useState<PfeCalendarData | null>(null);
  const [campaignPhases, setCampaignPhases] = useState<CampaignPhasesState | null>(null);

  // Supervisor revision feedback modal
  const [expandedMilestones, setExpandedMilestones] = useState<Record<number, boolean>>({});
  const [revisionTarget, setRevisionTarget] = useState<{ projectId: number; milestone: any } | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState('');

  // Jury member evaluation rubric modal
  const [evalTarget, setEvalTarget] = useState<any | null>(null);
  const [evalScores, setEvalScores] = useState<Record<string, number>>({});
  const [evalComments, setEvalComments] = useState('');
  const [evalRevisionReason, setEvalRevisionReason] = useState('');
  const [savingEval, setSavingEval] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [verifyingProjId, setVerifyingProjId] = useState<number | null>(null);

  // Request decision modal
  const [decisionTarget, setDecisionTarget] = useState<{
    req: SupervisionRequestItem;
    action: 'accept' | 'reject' | 'revise';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [revisionProgress, setRevisionProgress] = useState<number>(50);
  const [revisionStatus, setRevisionStatus] = useState<string>('IN_PROGRESS');
  const [savingRevision, setSavingRevision] = useState(false);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [processingDecision, setProcessingDecision] = useState(false);

  // Publish topic form
  const [topicCode, setTopicCode] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicDesc, setTopicDesc] = useState('');
  const [topicProblem, setTopicProblem] = useState('');
  const [topicDomain, setTopicDomain] = useState('Intelligence Artificielle');
  const [topicSecondaryDomains, setTopicSecondaryDomains] = useState('');
  const [topicSkills, setTopicSkills] = useState('');
  const [topicPrefSkills, setTopicPrefSkills] = useState('');
  const [topicTech, setTopicTech] = useState('');
  const [topicKeywords, setTopicKeywords] = useState('');
  const [topicObj, setTopicObj] = useState('');
  const [topicDeliverables, setTopicDeliverables] = useState('');
  const [topicDifficulty, setTopicDifficulty] = useState('Intermédiaire');
  const [topicProfile, setTopicProfile] = useState('');
  const [topicMinTeam, setTopicMinTeam] = useState(1);
  const [topicMaxTeam, setTopicMaxTeam] = useState(2);
  const [topicCapacity, setTopicCapacity] = useState(1);
  const [showAdvancedTopicFields, setShowAdvancedTopicFields] = useState(false);
  const [suggestingTopic, setSuggestingTopic] = useState(false);
  const [creatingTopic, setCreatingTopic] = useState(false);

  // Bidirectional interest modal
  const [interestTarget, setInterestTarget] = useState<any | null>(null);
  const [interestMsg, setInterestMsg] = useState('');
  const [sendingInterest, setSendingInterest] = useState(false);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [discoverDomain, setDiscoverDomain] = useState('');
  const [discoverSkill, setDiscoverSkill] = useState('');
  const [discoverOnlyRecommended, setDiscoverOnlyRecommended] = useState(false);

  // Profile edit fields
  const [editGrade, setEditGrade] = useState('');
  const [editSpec, setEditSpec] = useState('');
  const [editDomains, setEditDomains] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editLangs, setEditLangs] = useState('');
  const [editFrameworks, setEditFrameworks] = useState('');
  const [editResearch, setEditResearch] = useState('');
  const [editPrevExp, setEditPrevExp] = useState('');
  const [editSupHistory, setEditSupHistory] = useState('');
  const [editMaxSup, setEditMaxSup] = useState(4);
  const [editMaxJury, setEditMaxJury] = useState(5);
  const [editAvail, setEditAvail] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingSlotId, setTogglingSlotId] = useState<number | null>(null);

  // Edit published topic modal
  const [editTopicTarget, setEditTopicTarget] = useState<ProjectTopicItem | null>(null);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicDesc, setEditTopicDesc] = useState('');
  const [editTopicDomain, setEditTopicDomain] = useState('');
  const [editTopicSkills, setEditTopicSkills] = useState('');
  const [editTopicTech, setEditTopicTech] = useState('');
  const [editTopicDifficulty, setEditTopicDifficulty] = useState('Intermédiaire');
  const [editTopicCapacity, setEditTopicCapacity] = useState(1);
  const [editTopicStatus, setEditTopicStatus] = useState('OPEN');
  const [savingEditTopic, setSavingEditTopic] = useState(false);
  const [editTopicError, setEditTopicError] = useState<string | null>(null);

  // Confirm modal for destructive / deliberation actions
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [profRes, reqRes, supRes, topRes, pubRes, avRes, juryRes, rubRes, calRes, phasesRes] = await Promise.all([
        api.get<ProfessorProfile>('/professors/me'),
        api.get<SupervisionRequestItem[]>('/supervision-requests'),
        api.get('/professors/me/supervised-projects'),
        api.get<ProjectTopicItem[]>('/topics?only_open=false'),
        api.get('/professors/discover-projects'),
        api.get('/professors/me/availability'),
        api.get('/evaluations/my-jury-assignments'),
        api.get('/evaluations/rubric'),
        api.get<PfeCalendarData>('/analytics/calendar'),
        api.get<CampaignPhasesState>('/analytics/phases').catch(() => ({ data: null })),
      ]);
      setPfeCalendar(calRes.data);
      if (phasesRes?.data) setCampaignPhases(phasesRes.data);
      const p = profRes.data;
      setProfile(p);
      setEditGrade(p.academic_grade || '');
      setEditSpec(p.academic_specialization);
      setEditDomains((p.domains || []).join(', '));
      setEditSkills(p.technical_skills.join(', '));
      setEditLangs(p.programming_languages.join(', '));
      setEditFrameworks(p.frameworks.join(', '));
      setEditResearch(p.research_interests.join(', '));
      setEditPrevExp(p.previous_experience || '');
      setEditSupHistory((p.supervision_history || []).join('\n'));
      setEditMaxSup(p.maximum_supervision_capacity);
      setEditMaxJury(p.maximum_jury_capacity);
      setEditAvail(p.availability);

      const profIncomplete =
        (p.domains || []).length === 0 ||
        (p.technical_skills || []).length === 0 ||
        (p.research_interests || []).length === 0;
      if (profIncomplete && !didAutoRedirectProfileRef.current) {
        didAutoRedirectProfileRef.current = true;
        setActiveTab('profile');
      }

      setRequests(reqRes.data);
      setSupervised(supRes.data);
      setTopics(topRes.data.filter((tp) => tp.professor_id === p.id));
      setPublicProjects(pubRes.data);
      setAvailabilitySlots(avRes.data);
      setJuryAssignments(juryRes.data || []);
      setRubric(rubRes.data?.criteria || []);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDecision = async () => {
    if (!decisionTarget) return;
    setProcessingDecision(true);
    setDecisionError(null);
    try {
      const endpoint =
        decisionTarget.action === 'accept'
          ? `/supervision-requests/${decisionTarget.req.id}/accept`
          : decisionTarget.action === 'revise'
          ? `/supervision-requests/${decisionTarget.req.id}/request-revision`
          : `/supervision-requests/${decisionTarget.req.id}/reject`;
      await api.post(endpoint, { note: decisionNote.trim() || undefined });
      setBanner({
        type: 'success',
        message:
          decisionTarget.action === 'accept'
            ? `Demande acceptée ! Le projet « ${decisionTarget.req.project_title} » vous est désormais attribué et votre capacité a été mise à jour.`
            : decisionTarget.action === 'revise'
            ? `Demande de modification envoyée à ${decisionTarget.req.student_name} pour « ${decisionTarget.req.project_title} ».`
            : `Demande refusée pour « ${decisionTarget.req.project_title} ».`,
      });
      setDecisionTarget(null);
      setDecisionNote('');
      setDecisionError(null);
      await loadAll(true);
      await refreshNotifications();
    } catch (err) {
      setDecisionError(extractErrorMessage(err));
    } finally {
      setProcessingDecision(false);
    }
  };

  const handleSuggestTopicMetadata = async () => {
    if (topicTitle.trim().length < 5 || topicDesc.trim().length < 10) {
      setBanner({
        type: 'info',
        message: 'Saisissez d’abord un titre (5+ car.) et une description (10+ car.) pour lancer la suggestion IA.',
      });
      return;
    }
    setSuggestingTopic(true);
    try {
      const res = await api.post<TopicMetadataSuggestion>('/topics/suggest-metadata', {
        title: topicTitle.trim(),
        description: topicDesc.trim(),
        problem_statement: topicProblem.trim(),
      });
      const sug = res.data;
      if (sug.domain) setTopicDomain(sug.domain);
      if (sug.required_skills.length > 0) setTopicSkills(sug.required_skills.join(', '));
      if (sug.required_technologies.length > 0) setTopicTech(sug.required_technologies.join(', '));
      if (sug.keywords.length > 0) setTopicKeywords(sug.keywords.join(', '));
      if (sug.expected_deliverables.length > 0) {
        setTopicDeliverables(sug.expected_deliverables.join(', '));
      }
      setShowAdvancedTopicFields(true);
      setBanner({
        type: 'success',
        message: 'Métadonnées suggérées automatiquement par l’IA locale. Vous pouvez les ajuster avant publication.',
      });
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSuggestingTopic(false);
    }
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(topicMaxTeam) < Number(topicMinTeam)) {
      setBanner({
        type: 'error',
        message: 'La taille maximale de l’équipe doit être supérieure ou égale à la taille minimale.',
      });
      return;
    }
    setCreatingTopic(true);
    const csv = (v: string) =>
      v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    try {
      await api.post('/topics', {
        code: topicCode.trim() || undefined,
        title: topicTitle,
        description: topicDesc,
        problem_statement: topicProblem,
        domain: topicDomain,
        secondary_domains: csv(topicSecondaryDomains),
        required_skills: csv(topicSkills),
        preferred_skills: csv(topicPrefSkills),
        required_technologies: csv(topicTech),
        keywords: csv(topicKeywords),
        expected_objectives: topicObj,
        expected_deliverables: csv(topicDeliverables),
        difficulty_level: topicDifficulty,
        preferred_student_profile: topicProfile,
        min_team_size: Number(topicMinTeam),
        max_team_size: Number(topicMaxTeam),
        available_capacity: Number(topicCapacity),
      });
      setBanner({ type: 'success', message: 'Nouveau sujet PFE publié dans le catalogue.' });
      setTopicCode('');
      setTopicTitle('');
      setTopicDesc('');
      setTopicProblem('');
      setTopicSecondaryDomains('');
      setTopicSkills('');
      setTopicPrefSkills('');
      setTopicTech('');
      setTopicKeywords('');
      setTopicObj('');
      setTopicDeliverables('');
      setTopicProfile('');
      setTopicMinTeam(1);
      setTopicMaxTeam(2);
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingTopic(false);
    }
  };

  const handleExpressInterest = async () => {
    if (!interestTarget) return;
    setSendingInterest(true);
    setInterestError(null);
    try {
      await api.post(`/professors/projects/${interestTarget.id}/interest`, {
        message:
          interestMsg.trim() ||
          `Votre projet « ${interestTarget.title} » correspond à mes axes de recherche. Je serais ravi d'en discuter.`,
      });
      setBanner({
        type: 'success',
        message: `Manifestation d'intérêt envoyée à ${interestTarget.student_display_name}.`,
      });
      setInterestTarget(null);
      setInterestMsg('');
      setInterestError(null);
      await loadAll(true);
    } catch (err) {
      setInterestError(extractErrorMessage(err));
    } finally {
      setSendingInterest(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const csv = (v: string) =>
      v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    try {
      const historyLines = editSupHistory
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean);
      await api.put('/professors/me', {
        academic_grade: editGrade.trim() || undefined,
        academic_specialization: editSpec,
        domains: csv(editDomains),
        technical_skills: csv(editSkills),
        programming_languages: csv(editLangs),
        frameworks: csv(editFrameworks),
        research_interests: csv(editResearch),
        previous_experience: editPrevExp.trim(),
        supervision_history: historyLines,
        maximum_supervision_capacity: Number(editMaxSup),
        maximum_jury_capacity: Number(editMaxJury),
        availability: editAvail,
      });
      setBanner({ type: 'success', message: 'Profil enseignant mis à jour.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const openEditTopicModal = (tp: ProjectTopicItem) => {
    setEditTopicError(null);
    setEditTopicTarget(tp);
    setEditTopicTitle(tp.title);
    setEditTopicDesc(tp.description);
    setEditTopicDomain(tp.domain);
    setEditTopicSkills((tp.required_skills || []).join(', '));
    setEditTopicTech((tp.required_technologies || []).join(', '));
    setEditTopicDifficulty(tp.difficulty_level || 'Intermédiaire');
    setEditTopicCapacity(tp.available_capacity ?? 1);
    setEditTopicStatus(tp.status || 'OPEN');
  };

  const handleSaveEditTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTopicTarget) return;
    setSavingEditTopic(true);
    setEditTopicError(null);
    const csv = (v: string) =>
      v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    try {
      await api.put(`/topics/${editTopicTarget.id}`, {
        title: editTopicTitle.trim(),
        description: editTopicDesc.trim(),
        domain: editTopicDomain.trim(),
        required_skills: csv(editTopicSkills),
        required_technologies: csv(editTopicTech),
        difficulty_level: editTopicDifficulty,
        available_capacity: Number(editTopicCapacity),
        status: editTopicStatus,
      });
      setEditTopicTarget(null);
      setBanner({ type: 'success', message: 'Sujet PFE mis à jour avec succès.' });
      await loadAll(true);
    } catch (err) {
      setEditTopicError(extractErrorMessage(err));
    } finally {
      setSavingEditTopic(false);
    }
  };

  const handleRequestDeleteTopic = (tp: ProjectTopicItem) => {
    setConfirmAction({
      title: 'Supprimer ce sujet PFE ?',
      message: `Le sujet « ${tp.title} » sera définitivement retiré du catalogue. Cette action est irréversible.`,
      confirmLabel: 'Supprimer',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.delete(`/topics/${tp.id}`);
          setBanner({ type: 'info', message: `Sujet « ${tp.title} » supprimé du catalogue.` });
          await loadAll(true);
        } catch (err) {
          setBanner({ type: 'error', message: extractErrorMessage(err) });
        }
      },
    });
  };

  const handleToggleAvailabilitySlot = async (slot: any) => {
    if (togglingSlotId === slot.defense_slot_id) return;
    setTogglingSlotId(slot.defense_slot_id);
    try {
      await api.put('/professors/me/availability', [
        {
          date: slot.date,
          start_time: `${slot.start_time}:00`,
          end_time: `${slot.end_time}:00`,
          is_available: !slot.is_available,
        },
      ]);
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setTogglingSlotId(null);
    }
  };

  const handleToggleDefenseEligible = async (proj: any) => {
    try {
      const nextEligible = !proj.defense_eligible;
      await api.patch(`/projects/${proj.id}/status`, {
        status: nextEligible ? 'READY_FOR_DEFENSE' : 'IN_PROGRESS',
        defense_eligible: nextEligible,
      });
      setBanner({
        type: 'success',
        message: nextEligible
          ? `Projet « ${proj.title} » marqué prêt pour la soutenance.`
          : `Projet « ${proj.title} » repassé en cours.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleApproveMilestone = async (projectId: number, milestoneId: number) => {
    try {
      await api.patch(`/projects/${projectId}/milestones/${milestoneId}`, {
        status: 'APPROVED',
        progress_pct: 100,
        professor_feedback: 'Validé par l’encadrant.',
      });
      setBanner({ type: 'success', message: 'Étape validée (100%).' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRequestRevision = async () => {
    if (!revisionTarget) return;
    setSavingRevision(true);
    setRevisionError(null);
    try {
      await api.patch(
        `/projects/${revisionTarget.projectId}/milestones/${revisionTarget.milestone.id}`,
        {
          status: revisionStatus,
          progress_pct: revisionStatus === 'APPROVED' ? 100 : Number(revisionProgress),
          professor_feedback: revisionFeedback.trim() || undefined,
        }
      );
      setBanner({
        type: 'success',
        message: `Avancement mis à jour (${revisionStatus === 'APPROVED' ? 100 : revisionProgress}%).`,
      });
      setRevisionTarget(null);
      setRevisionFeedback('');
      await loadAll(true);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setRevisionError(msg);
      setBanner({ type: 'error', message: msg });
    } finally {
      setSavingRevision(false);
    }
  };

  const activeEvalRubric: { key: string; label: string; weight: number }[] =
    evalTarget?.rubric && evalTarget.rubric.length > 0 ? evalTarget.rubric : rubric;

  const openEvaluationModal = (item: any) => {
    setEvalError(null);
    setEvalTarget(item);
    const targetRubric = item?.rubric && item.rubric.length > 0 ? item.rubric : rubric;
    const initial: Record<string, number> = {};
    targetRubric.forEach((c: { key: string }) => {
      initial[c.key] = item.my_evaluation?.criteria_scores?.[c.key] ?? 14;
    });
    setEvalScores(initial);
    setEvalComments(item.my_evaluation?.comments || '');
    setEvalRevisionReason('');
  };

  const handleSaveEvaluation = async () => {
    if (!evalTarget) return;
    setEvalError(null);
    for (const c of activeEvalRubric) {
      const val = Number(evalScores[c.key]);
      if (Number.isNaN(val) || val < 0 || val > 20) {
        setEvalError(`La note pour « ${c.label} » doit être comprise entre 0 et 20.`);
        return;
      }
    }
    if (evalTarget.my_evaluation && evalRevisionReason.trim().length < 3) {
      setEvalError('Veuillez indiquer le motif de modification de votre note.');
      return;
    }
    setSavingEval(true);
    try {
      const res = await api.post(`/evaluations/projects/${evalTarget.project_id}`, {
        criteria_scores: evalScores,
        comments: evalComments,
        revision_reason: evalTarget.my_evaluation ? evalRevisionReason.trim() : undefined,
      });
      setBanner({
        type: 'success',
        message: `Évaluation enregistrée (${res.data.weighted_score}/20) en tant que ${t.juryRole[evalTarget.jury_role] || evalTarget.jury_role}.`,
      });
      setEvalTarget(null);
      setEvalRevisionReason('');
      setEvalError(null);
      await loadAll(true);
    } catch (err) {
      setEvalError(extractErrorMessage(err));
    } finally {
      setSavingEval(false);
    }
  };

  const handlePresidentVerify = async (projectId: number) => {
    setVerifyingProjId(projectId);
    try {
      const res = await api.post(`/evaluations/projects/${projectId}/president-verify`, {
        note: 'Délibération vérifiée par le Président du Jury.',
      });
      setBanner({
        type: 'success',
        message: `Délibération vérifiée (${res.data.final_score.toFixed(2)}/20 — ${res.data.mention}). Prête pour publication par le département.`,
      });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setVerifyingProjId(null);
    }
  };

  const computedPreviewScore = activeEvalRubric.reduce((acc, c) => {
    const val = Number(evalScores[c.key] ?? 0);
    return acc + (val * c.weight) / 100;
  }, 0);

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const recommendedPublicCount = publicProjects.filter((p) => p.is_recommended).length;
  const filteredPublicProjects = publicProjects.filter((p) => {
    if (discoverOnlyRecommended && !p.is_recommended) return false;
    if (discoverDomain && !p.domain.toLowerCase().includes(discoverDomain.toLowerCase())) return false;
    if (
      discoverSkill &&
      ![...p.extracted_skills, ...p.preferred_technologies].some((s: string) =>
        s.toLowerCase().includes(discoverSkill.toLowerCase())
      )
    )
      return false;
    return true;
  });

  const topicSelectionClosed = campaignPhases ? !campaignPhases.topic_selection_open : false;
  const isProfileIncomplete = Boolean(
    profile &&
      ((profile.domains || []).length === 0 ||
        (profile.technical_skills || []).length === 0 ||
        (profile.research_interests || []).length === 0)
  );

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Accueil', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'requests', label: 'Demandes', icon: <Inbox className="h-4 w-4" />, badge: pendingRequests.length },
    { id: 'supervised', label: 'Mes Encadrements', icon: <FolderCheck className="h-4 w-4" />, badge: supervised.length },
    { id: 'juries', label: 'Mes Jurys & Notes', icon: <Check className="h-4 w-4" />, badge: juryAssignments.length },
    ...(!topicSelectionClosed
      ? [
          { id: 'topics', label: 'Mes sujets', icon: <BookPlus className="h-4 w-4" /> },
          { id: 'discover', label: 'Idées étudiantes', icon: <Compass className="h-4 w-4" /> },
        ]
      : []),
    { id: 'profile', label: 'Profil', icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

  const capPct =
    profile && profile.maximum_supervision_capacity > 0
      ? Math.round((profile.current_supervision_count / profile.maximum_supervision_capacity) * 100)
      : 0;

  return (
    <AppShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle="Espace Enseignant — PFE CONNECT"
      pageSubtitle={`${cleanDisplayName(user?.full_name || '')} · ${profile?.academic_specialization || ''}`}
    >
      {banner && (
        <ToastNotification
          type={banner.type}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {!loading && profile && isProfileIncomplete && (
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
                Renseignez vos domaines académiques, compétences techniques et axes de recherche
                dans <strong>Profil</strong> pour recevoir des recommandations d&apos;encadrement et
                d&apos;affectation de jurys adaptées.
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

      {loading || !profile ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Charge d&apos;encadrement</div>
                  <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">
                    {profile.current_supervision_count} / {profile.maximum_supervision_capacity}
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded bg-slate-200">
                    <div
                      className={`h-full rounded ${capPct >= 100 ? 'bg-red-600' : 'bg-[#0D6EFD]'}`}
                      style={{ width: `${Math.min(100, capPct)}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {profile.remaining_capacity} place(s) restante(s)
                  </div>
                </Card>

                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Demandes en attente</div>
                  <div className="mt-2 text-2xl font-bold text-amber-700">{pendingRequests.length}</div>
                  <div className="mt-1 text-xs text-slate-500">À examiner</div>
                </Card>

                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">
                    {topicSelectionClosed ? 'Soutenances / Jurys' : 'Sujets publiés'}
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#2C4B7C]">
                    {topicSelectionClosed ? juryAssignments.length : topics.length}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {topicSelectionClosed ? 'Jurys assignés à évaluer' : 'Dans le catalogue PFE'}
                  </div>
                </Card>

                <Card>
                  <div className="text-xs font-medium uppercase text-slate-500">Éligibilité Jurys</div>
                  <div className="mt-2">
                    <Badge variant={profile.is_jury_eligible ? 'green' : 'neutral'}>
                      {profile.is_jury_eligible ? 'Éligible' : 'Non éligible'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-xs text-slate-500">
                    Capacité max jury : {profile.maximum_jury_capacity}
                  </div>
                </Card>
              </div>

              {pendingRequests.length > 0 && (
                <Card
                  title={`Demandes d'encadrement en attente (${pendingRequests.length})`}
                  actions={
                    <Button size="sm" variant="secondary" onClick={() => setActiveTab('requests')}>
                      Tout voir
                    </Button>
                  }
                >
                  <div className="space-y-3">
                    {pendingRequests.slice(0, 3).map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-[#F8FAFC] p-3.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#2C4B7C]">{r.project_title}</span>
                            {r.compatibility_score !== null && (
                              <Badge variant="teal">Compatibilité {r.compatibility_score.toFixed(0)}%</Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600">
                            Étudiant : <strong>{r.student_name}</strong> ({r.student_number}) · {r.project_domain}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={profile.remaining_capacity <= 0}
                            onClick={() => {
                              setDecisionTarget({ req: r, action: 'accept' });
                              setDecisionNote('Sujet validé et bien aligné avec mes thématiques.');
                            }}
                          >
                            <Check className="h-3.5 w-3.5" /> Accepter
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setDecisionTarget({ req: r, action: 'reject' });
                              setDecisionNote('');
                            }}
                          >
                            <X className="h-3.5 w-3.5" /> Refuser
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <CampaignCalendarCard calendar={pfeCalendar} />
              <DepartmentDocumentsCard />
            </div>
          )}

          {/* SUPERVISION REQUESTS */}
          {activeTab === 'requests' && (
            <Card
              title="Gestion des demandes d'encadrement"
              subtitle={`Capacité actuelle : ${profile.current_supervision_count}/${profile.maximum_supervision_capacity} (${profile.remaining_capacity} disponible)`}
            >
              {requests.length === 0 ? (
                <EmptyState
                  title="Aucune demande reçue"
                  description="Les demandes soumises par les étudiants apparaîtront ici avec leur score de compatibilité."
                />
              ) : (
                <div className="space-y-4">
                  {requests.map((r) => (
                    <div key={r.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-bold text-[#2C4B7C]">{r.project_title}</h4>
                            <Badge variant={statusBadgeVariant(r.status)}>
                              {t.requestStatus[r.status] || r.status}
                            </Badge>
                            {r.compatibility_score !== null && (
                              <Badge variant="teal">Score IA : {r.compatibility_score.toFixed(0)}%</Badge>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-600">
                            Étudiant : <strong>{r.student_name}</strong> ({r.student_number} · {r.student_email})
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            Domaine : {r.project_domain} {r.project_subdomain ? `· ${r.project_subdomain}` : ''}
                          </div>
                        </div>

                        {(r.status === 'PENDING' || r.status === 'REVISION_REQUESTED') && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              disabled={profile.remaining_capacity <= 0}
                              onClick={() => {
                                setDecisionError(null);
                                setDecisionTarget({ req: r, action: 'accept' });
                                setDecisionNote('Projet pertinent, j’accepte l’encadrement.');
                              }}
                            >
                              <Check className="h-3.5 w-3.5" /> Accepter
                            </Button>
                            {r.status === 'PENDING' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setDecisionError(null);
                                  setDecisionTarget({ req: r, action: 'revise' });
                                  setDecisionNote('');
                                }}
                              >
                                Demander modification
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setDecisionError(null);
                                setDecisionTarget({ req: r, action: 'reject' });
                                setDecisionNote('');
                              }}
                            >
                              <X className="h-3.5 w-3.5" /> Refuser
                            </Button>
                          </div>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-slate-700 leading-relaxed">{r.project_description}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {[...r.project_skills, ...r.project_technologies].map((sk) => (
                          <Badge key={sk} variant="neutral">
                            {sk}
                          </Badge>
                        ))}
                      </div>

                      {r.message && (
                        <div className="mt-3 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                          <strong>Message de l&apos;étudiant :</strong> {r.message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* SUPERVISED PROJECTS */}
          {activeTab === 'supervised' && (
            <Card title={`Mes projets encadrés (${supervised.length})`}>
              {supervised.length === 0 ? (
                <EmptyState
                  title="Aucun projet encadré actuellement"
                  description="Acceptez une demande d'encadrement pour commencer le suivi d'un projet."
                />
              ) : (
                <div className="space-y-4">
                  {supervised.map((p) => (
                    <div key={p.id} className="rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-bold text-[#2C4B7C]">{p.title}</h4>
                            <Badge variant={statusBadgeVariant(p.status)}>
                              {t.projectStatus[p.status] || p.status}
                            </Badge>
                            <Badge variant="navy">
                              Réel : {p.overall_progress_pct ?? 0}% · Attendu : {p.expected_progress_pct ?? 0}%
                            </Badge>
                            {p.schedule_pace === 'BEHIND' && (
                              <Badge variant="red">En retard sur planning</Badge>
                            )}
                            {p.schedule_pace === 'AHEAD' && (
                              <Badge variant="green">En avance</Badge>
                            )}
                            {p.delayed_milestones_count > 0 && (
                              <Badge variant="red">{p.delayed_milestones_count} étape(s) en retard</Badge>
                            )}
                            {p.defense_eligible && <Badge variant="green">Autorisé soutenance</Badge>}
                          </div>
                          <div className="mt-1 text-xs text-slate-600">
                            Étudiant : <strong>{p.student_name}</strong> ({p.student_number}) · {p.domain}
                            {p.team_member_names?.length > 0 && (
                              <span> · Groupe : {p.team_member_names.join(', ')}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            onClick={() => navigate(`/projects/${p.id}`)}
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Ouvrir l&apos;espace projet
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleToggleDefenseEligible(p)}
                          >
                            {p.defense_eligible ? 'Retirer autorisation' : 'Autoriser soutenance'}
                          </Button>
                        </div>
                      </div>

                      {p.milestones && p.milestones.length > 0 && (() => {
                        const isExpanded = !!expandedMilestones[p.id];
                        const approvedCount = p.milestones.filter((m: any) => m.status === 'APPROVED').length;
                        return (
                          <div className="mt-3 border-t border-[#D8DEE6] pt-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMilestones((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                              }
                              aria-expanded={isExpanded}
                              className="flex w-full items-center justify-between rounded-[4px] border border-[#D8DEE6] bg-white px-3 py-2 text-left text-xs font-bold text-[#374A67] transition hover:bg-[#F0F4F8]"
                            >
                              <span className="flex items-center gap-2">
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4 text-[#0D6EFD]" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-[#0D6EFD]" />
                                )}
                                Suivi des 7 étapes du mémoire
                                <span className="font-normal text-slate-500">
                                  ({approvedCount}/{p.milestones.length} validées)
                                </span>
                              </span>
                              <span className="text-[11px] font-semibold text-[#0D6EFD]">
                                {isExpanded ? 'Masquer les détails' : 'Afficher les détails'}
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                                {p.milestones.map((m: any) => (
                                  <div
                                    key={m.id}
                                    className={`rounded-[4px] border bg-white p-3 text-xs ${
                                      m.is_delayed ? 'border-red-300' : 'border-[#D8DEE6]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-[#223247]">{m.title}</span>
                                      <span className="font-bold text-[#0D6EFD]">{m.progress_pct ?? 0}%</span>
                                    </div>
                                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                      <div
                                        className={`h-full ${
                                          m.status === 'APPROVED'
                                            ? 'bg-emerald-600'
                                            : m.is_delayed
                                            ? 'bg-red-600'
                                            : 'bg-[#0D6EFD]'
                                        }`}
                                        style={{ width: `${m.progress_pct ?? 0}%` }}
                                      />
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-1">
                                        <Badge variant={statusBadgeVariant(m.status)}>
                                          {t.milestoneStatus[m.status] || m.status}
                                        </Badge>
                                        {m.is_delayed && <Badge variant="red">En retard</Badge>}
                                      </div>
                                      <div className="flex gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          onClick={() => {
                                            setRevisionError(null);
                                            setRevisionTarget({ projectId: p.id, milestone: m });
                                            setRevisionProgress(m.progress_pct ?? 0);
                                            setRevisionStatus(
                                              m.status === 'NOT_STARTED' ? 'IN_PROGRESS' : m.status
                                            );
                                            setRevisionFeedback(m.professor_feedback || '');
                                          }}
                                        >
                                          Évaluer (%)
                                        </Button>
                                        {m.status !== 'APPROVED' && (
                                          <Button
                                            size="sm"
                                            onClick={() => handleApproveMilestone(p.id, m.id)}
                                          >
                                            Valider
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                    {m.deliverable_link && (
                                      <div className="mt-1.5 truncate text-[11px]">
                                        Livrable :{' '}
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
                                      <div className="mt-1 text-[11px] italic text-slate-600">
                                        Remarque : {m.professor_feedback}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* SEPARATE JURY MEMBER WORKSPACE */}
          {activeTab === 'juries' && (
            <Card title={`Mes jurys & soutenances (${juryAssignments.length})`}>
              {juryAssignments.length === 0 ? (
                <EmptyState
                  title="Aucune soutenance affectée"
                  description="Vos soutenances (Président / Examinateur) apparaîtront ici dès publication du planning."
                />
              ) : (
                <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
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
                        <tr key={ja.assignment_id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                          <td className="p-3 whitespace-nowrap">
                            <div className="font-bold text-[#223247]">{ja.date}</div>
                            <div className="text-[11px] text-slate-600">
                              {ja.start_time}–{ja.end_time} · {ja.room_name}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#2C4B7C]">{ja.project_title}</span>
                              {ja.academic_level && (
                                <Badge variant={ja.academic_level === 'L3' ? 'amber' : 'navy'}>
                                  {ja.academic_level}
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Étudiant : {ja.student_name} · Encadrant : {ja.supervisor_name}
                            </div>
                          </td>
                          <td className="p-3">
                            <Badge variant={ja.jury_role === 'PRESIDENT' ? 'navy' : 'teal'}>
                              {t.juryRole[ja.jury_role] || ja.jury_role}
                            </Badge>
                          </td>
                          <td className="p-3">
                            {ja.my_evaluation ? (
                              <div>
                                <span className="text-sm font-extrabold text-[#0D6EFD]">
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
                              <Badge variant="amber">Non évalué</Badge>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => navigate(`/projects/${ja.project_id}`)}
                              >
                                <ExternalLink className="h-3.5 w-3.5" /> Dossier
                              </Button>
                              {ja.jury_role === 'PRESIDENT' &&
                                ja.defense_result?.status === 'DRAFT' && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={verifyingProjId === ja.project_id}
                                    onClick={() =>
                                      setConfirmAction({
                                        title: 'Valider la délibération du jury ?',
                                        message: `Vous confirmez la moyenne de ${ja.defense_result.final_score.toFixed(2)}/20 pour « ${ja.project_title} » en tant que Président du Jury. La note sera transmise à l'administration pour publication officielle.`,
                                        confirmLabel: 'Valider la délibération',
                                        variant: 'primary',
                                        onConfirm: () => handlePresidentVerify(ja.project_id),
                                      })
                                    }
                                  >
                                    {verifyingProjId === ja.project_id
                                      ? '...'
                                      : 'Valider délibération'}
                                  </Button>
                                )}
                              <Button size="sm" onClick={() => openEvaluationModal(ja)}>
                                {ja.my_evaluation ? 'Modifier ma note' : 'Évaluer'}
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
          )}

          {/* PUBLISH & MANAGE TOPICS */}
          {activeTab === 'topics' && (
            <div className="space-y-5">
              <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="topic_publication" />
              <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <Card
                  title="Publier un nouveau sujet PFE"
                  actions={
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={suggestingTopic}
                      onClick={handleSuggestTopicMetadata}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {suggestingTopic ? 'Analyse IA...' : 'Suggérer par IA'}
                    </Button>
                  }
                >
                  <form onSubmit={handleCreateTopic} className="space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="label-field">Titre du sujet *</label>
                        <input
                          required
                          minLength={5}
                          value={topicTitle}
                          onChange={(e) => setTopicTitle(e.target.value)}
                          placeholder="Ex: Optimisation hybride par métaheuristiques et ML"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Code sujet (optionnel)</label>
                        <input
                          value={topicCode}
                          onChange={(e) => setTopicCode(e.target.value)}
                          placeholder="PFE-2026-111"
                          maxLength={48}
                          className="input-field"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Description *</label>
                      <textarea
                        required
                        minLength={15}
                        rows={3}
                        value={topicDesc}
                        onChange={(e) => setTopicDesc(e.target.value)}
                        placeholder="Décrivez le contexte et le périmètre du projet. L'IA peut pré-remplir les compétences et mots-clés."
                        className="input-field"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Domaine principal *</label>
                        <input
                          required
                          value={topicDomain}
                          onChange={(e) => setTopicDomain(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Niveau de difficulté</label>
                        <select
                          value={topicDifficulty}
                          onChange={(e) => setTopicDifficulty(e.target.value)}
                          className="input-field"
                        >
                          <option value="Intermédiaire">Intermédiaire</option>
                          <option value="Master 2">Master 2</option>
                          <option value="Avancé">Avancé</option>
                          <option value="Recherche">Recherche</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Compétences requises (virgules)</label>
                        <input
                          value={topicSkills}
                          onChange={(e) => setTopicSkills(e.target.value)}
                          placeholder="Auto-détectées si vide"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Technologies requises (virgules)</label>
                        <input
                          value={topicTech}
                          onChange={(e) => setTopicTech(e.target.value)}
                          placeholder="Python, PyTorch"
                          className="input-field"
                        />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="label-field">Équipe min</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={topicMinTeam}
                          onChange={(e) => {
                            const nextMin = Number(e.target.value);
                            setTopicMinTeam(nextMin);
                            if (topicMaxTeam < nextMin) setTopicMaxTeam(nextMin);
                          }}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Équipe max</label>
                        <input
                          type="number"
                          min={topicMinTeam}
                          max={6}
                          value={topicMaxTeam}
                          onChange={(e) => setTopicMaxTeam(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Capacité sujets</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={topicCapacity}
                          onChange={(e) => setTopicCapacity(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAdvancedTopicFields((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#0D6EFD] hover:underline"
                    >
                      {showAdvancedTopicFields ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      Champs structurés avancés (problématique, bonus, livrables, multi-domaines)
                    </button>

                    {showAdvancedTopicFields && (
                      <div className="space-y-3 rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                        <div>
                          <label className="label-field">Problématique scientifique</label>
                          <textarea
                            rows={2}
                            value={topicProblem}
                            onChange={(e) => setTopicProblem(e.target.value)}
                            placeholder="Ex: Étudier comment les techniques hybrides améliorent la convergence..."
                            className="input-field bg-white"
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="label-field">Domaines secondaires (virgules)</label>
                            <input
                              value={topicSecondaryDomains}
                              onChange={(e) => setTopicSecondaryDomains(e.target.value)}
                              placeholder="Cybersécurité, Cloud Computing"
                              className="input-field bg-white"
                            />
                          </div>
                          <div>
                            <label className="label-field">Profil / Filière cible</label>
                            <input
                              value={topicProfile}
                              onChange={(e) => setTopicProfile(e.target.value)}
                              placeholder="Destiné à : master2_ia"
                              className="input-field bg-white"
                            />
                          </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="label-field">Compétences appréciées / bonus</label>
                            <input
                              value={topicPrefSkills}
                              onChange={(e) => setTopicPrefSkills(e.target.value)}
                              placeholder="Docker, Quantum Computing"
                              className="input-field bg-white"
                            />
                          </div>
                          <div>
                            <label className="label-field">Mots-clés (virgules)</label>
                            <input
                              value={topicKeywords}
                              onChange={(e) => setTopicKeywords(e.target.value)}
                              placeholder="Metaheuristics, Hybrid Optimization"
                              className="input-field bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="label-field">Livrables attendus (virgules)</label>
                          <input
                            value={topicDeliverables}
                            onChange={(e) => setTopicDeliverables(e.target.value)}
                            placeholder="État de l'art, Prototype, Évaluation expérimentale, Mémoire"
                            className="input-field bg-white"
                          />
                        </div>
                        <div>
                          <label className="label-field">Objectifs attendus</label>
                          <input
                            value={topicObj}
                            onChange={(e) => setTopicObj(e.target.value)}
                            className="input-field bg-white"
                          />
                        </div>
                      </div>
                    )}

                    <Button type="submit" disabled={creatingTopic}>
                      {creatingTopic ? 'Publication...' : 'Publier dans le catalogue'}
                    </Button>
                  </form>
                </Card>
              </div>

              <div className="lg:col-span-6">
                <Card title={`Mes sujets publiés (${topics.length})`}>
                  {topics.length === 0 ? (
                    <EmptyState
                      title="Aucun sujet publié"
                      description="Publiez vos propositions PFE afin que les étudiants puissent les explorer."
                    />
                  ) : (
                    <div className="space-y-3">
                      {topics.map((tp) => {
                        const extraDomains = (tp.domains || []).filter(
                          (d) => d.toLowerCase() !== tp.domain.toLowerCase()
                        );
                        const teamLabel =
                          tp.min_team_size !== undefined && tp.max_team_size !== undefined
                            ? tp.min_team_size === tp.max_team_size
                              ? `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`
                              : `${tp.min_team_size}–${tp.max_team_size} étudiants`
                            : null;
                        return (
                          <div key={tp.id} className="rounded border border-slate-200 bg-[#F8FAFC] p-3.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                  {tp.code && <Badge variant="navy">{tp.code}</Badge>}
                                  <Badge variant="teal">{tp.domain}</Badge>
                                  <Badge
                                    variant={
                                      tp.status === 'OPEN'
                                        ? 'green'
                                        : tp.status === 'FILLED'
                                        ? 'amber'
                                        : 'neutral'
                                    }
                                  >
                                    {tp.status === 'OPEN'
                                      ? 'Ouvert'
                                      : tp.status === 'FILLED'
                                      ? 'Pourvu'
                                      : 'Clôturé'}
                                  </Badge>
                                  {extraDomains.map((d) => (
                                    <Badge key={d} variant="neutral">
                                      {d}
                                    </Badge>
                                  ))}
                                  {teamLabel && <Badge variant="neutral">Équipe : {teamLabel}</Badge>}
                                </div>
                                <h4 className="text-sm font-bold text-[#2C4B7C]">{tp.title}</h4>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openEditTopicModal(tp)}
                                >
                                  <Pencil className="h-3 w-3" /> Modifier
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => handleRequestDeleteTopic(tp)}
                                  aria-label="Supprimer le sujet"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            {tp.problem_statement && tp.problem_statement !== tp.description && (
                              <p className="mt-1.5 text-[11px] font-medium text-[#374A67]">
                                Problématique : {tp.problem_statement}
                              </p>
                            )}
                            <p className="mt-1 text-xs text-slate-600">{tp.description}</p>
                            <div className="mt-2 flex flex-wrap gap-1">
                              {[...tp.required_skills, ...tp.required_technologies].map((s) => (
                                <Badge key={s} variant="neutral">
                                  {s}
                                </Badge>
                              ))}
                              {(tp.preferred_skills || []).map((s) => (
                                <Badge key={`pref-${s}`} variant="teal">
                                  + {s}
                                </Badge>
                              ))}
                            </div>
                            {(tp.expected_deliverables || []).length > 0 && (
                              <div className="mt-2 text-[11px] text-slate-500">
                                <strong>Livrables :</strong> {(tp.expected_deliverables || []).join(' · ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
            </div>
            </div>
          )}

          {/* BIDIRECTIONAL DISCOVERY OF PUBLIC STUDENT PROJECTS */}
          {activeTab === 'discover' && (
            <Card
              title="Idées étudiantes publiques"
              subtitle="Classées automatiquement par compatibilité IA avec votre spécialité, vos compétences et vos axes de recherche"
            >
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiscoverOnlyRecommended(false)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    !discoverOnlyRecommended
                      ? 'bg-[#0D6EFD] text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Toutes les idées ({publicProjects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDiscoverOnlyRecommended(true)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    discoverOnlyRecommended
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Recommandées pour mon profil ({recommendedPublicCount})
                </button>
              </div>

              <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <input
                  value={discoverDomain}
                  onChange={(e) => setDiscoverDomain(e.target.value)}
                  placeholder="Filtrer par domaine..."
                  className="input-field"
                />
                <input
                  value={discoverSkill}
                  onChange={(e) => setDiscoverSkill(e.target.value)}
                  placeholder="Filtrer par compétence..."
                  className="input-field"
                />
                <div className="flex items-center text-xs text-slate-500">
                  {filteredPublicProjects.length} proposition(s) affichée(s) · triées par score IA
                </div>
              </div>

              {filteredPublicProjects.length === 0 ? (
                <EmptyState
                  title={
                    discoverOnlyRecommended
                      ? 'Aucune idée fortement recommandée pour votre profil actuellement'
                      : 'Aucune proposition étudiante publique disponible'
                  }
                  description={
                    discoverOnlyRecommended
                      ? 'Affichez toutes les idées pour explorer les autres propositions du département.'
                      : 'Les projets publics sans encadrant apparaîtront ici.'
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filteredPublicProjects.map((p) => {
                    const matchedSet = new Set(
                      (p.matched_skills || []).map((s: string) => s.toLowerCase())
                    );
                    const score = typeof p.compatibility_score === 'number' ? p.compatibility_score : null;
                    return (
                      <div
                        key={p.id}
                        className={`rounded border p-4 ${
                          p.is_recommended
                            ? 'border-emerald-200 bg-emerald-50/30'
                            : 'border-slate-200 bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="teal">{p.domain}</Badge>
                            <Badge variant="neutral">
                              {p.project_type === 'TEAM' ? 'Équipe' : 'Individuel'}
                            </Badge>
                          </div>
                          {score !== null && (
                            <Badge variant={p.is_recommended ? 'green' : 'neutral'}>
                              Compatibilité IA : {score.toFixed(0)}%
                            </Badge>
                          )}
                        </div>
                        <h4 className="mt-2 text-sm font-bold text-[#2C4B7C]">{p.title}</h4>
                        <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                        {p.match_reasons && p.match_reasons.length > 0 && (
                          <div className="mt-2 rounded border border-blue-100 bg-blue-50/70 px-2.5 py-1.5 text-[11px] text-[#2C4B7C]">
                            <Sparkles className="mr-1 inline h-3 w-3 text-[#0D6EFD]" />
                            {p.match_reasons[0]}
                          </div>
                        )}
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {[...p.extracted_skills, ...p.preferred_technologies].map((s: string) => (
                            <Badge
                              key={s}
                              variant={matchedSet.has(s.toLowerCase()) ? 'green' : 'neutral'}
                            >
                              {s}
                            </Badge>
                          ))}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs">
                          <span className="text-slate-600">
                            {p.student_display_name} · {p.student_specialization}
                          </span>
                          {p.my_interest_status ? (
                            <Badge variant={statusBadgeVariant(p.my_interest_status)}>
                              Intérêt : {p.my_interest_status}
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setInterestTarget(p);
                                setInterestMsg(
                                  `Votre proposition « ${p.title} » correspond à mes thématiques d'encadrement. N'hésitez pas à me contacter.`
                                );
                              }}
                            >
                              <Sparkles className="h-3.5 w-3.5" /> Manifester mon intérêt
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* PROFILE & AVAILABILITY */}
          {activeTab === 'profile' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <Card title="Mon profil technique & capacité d'encadrement">
                  <form onSubmit={handleSaveProfile} className="space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Grade académique</label>
                        <select
                          value={editGrade}
                          onChange={(e) => setEditGrade(e.target.value)}
                          className="input-field"
                        >
                          <option value="">— Sélectionner —</option>
                          <option value="Professeur">Professeur</option>
                          <option value="MCA">MCA (Maître de Conférences A)</option>
                          <option value="MCB">MCB (Maître de Conférences B)</option>
                          <option value="MAA">MAA (Maître Assistant A)</option>
                          <option value="MAB">MAB (Maître Assistant B)</option>
                          {editGrade &&
                            !['Professeur', 'MCA', 'MCB', 'MAA', 'MAB'].includes(editGrade) && (
                              <option value={editGrade}>{editGrade}</option>
                            )}
                        </select>
                      </div>
                      <div>
                        <label className="label-field">Spécialisation académique</label>
                        <input
                          value={editSpec}
                          onChange={(e) => setEditSpec(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Domaines académiques (virgules)</label>
                      <input
                        value={editDomains}
                        onChange={(e) => setEditDomains(e.target.value)}
                        placeholder="Ex. Intelligence Artificielle, Génie Logiciel, Sécurité"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">Compétences techniques (virgules)</label>
                      <input
                        value={editSkills}
                        onChange={(e) => setEditSkills(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Langages de programmation</label>
                        <input
                          value={editLangs}
                          onChange={(e) => setEditLangs(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Frameworks &amp; Outils</label>
                        <input
                          value={editFrameworks}
                          onChange={(e) => setEditFrameworks(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Axes de recherche</label>
                      <input
                        value={editResearch}
                        onChange={(e) => setEditResearch(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">Expérience antérieure &amp; bio académique</label>
                      <textarea
                        rows={2}
                        value={editPrevExp}
                        onChange={(e) => setEditPrevExp(e.target.value)}
                        placeholder="Ex. 12 ans d'enseignement en apprentissage automatique et systèmes distribués..."
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">Historique d&apos;encadrement (un sujet par ligne)</label>
                      <textarea
                        rows={3}
                        value={editSupHistory}
                        onChange={(e) => setEditSupHistory(e.target.value)}
                        placeholder="Ex. Détection d'anomalies réseau par Deep Learning (2025)"
                        className="input-field"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="label-field">Capacité max encadrement</label>
                        <input
                          type="number"
                          min={profile.current_supervision_count}
                          max={20}
                          value={editMaxSup}
                          onChange={(e) => setEditMaxSup(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Capacité max jury</label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={editMaxJury}
                          onChange={(e) => setEditMaxJury(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-[#2C4B7C] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editAvail}
                            onChange={(e) => setEditAvail(e.target.checked)}
                            className="h-4 w-4 accent-[#0D6EFD]"
                          />
                          Disponible pour encadrer
                        </label>
                      </div>
                    </div>
                    <Button type="submit" disabled={savingProfile}>
                      {savingProfile ? 'Enregistrement...' : 'Enregistrer le profil'}
                    </Button>
                  </form>
                </Card>
              </div>

              <div className="lg:col-span-5">
                <Card title="Disponibilités pour les jurys">
                  <div className="space-y-2">
                    {availabilitySlots.map((sl) => (
                      <div
                        key={sl.defense_slot_id}
                        className="flex items-center justify-between rounded border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-slate-400" />
                          <div>
                            <div className="font-semibold text-[#2C4B7C]">
                              {sl.date} · {sl.start_time}–{sl.end_time}
                            </div>
                            <div className="text-[11px] text-slate-500">{sl.label}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={togglingSlotId === sl.defense_slot_id}
                          onClick={() => handleToggleAvailabilitySlot(sl)}
                          className={`rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                            sl.is_available
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-red-300 bg-red-50 text-red-800'
                          }`}
                        >
                          {togglingSlotId === sl.defense_slot_id
                            ? '...'
                            : sl.is_available
                            ? 'Disponible'
                            : 'Indisponible'}
                        </button>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* Accept / Revise / Reject Modal */}
      <Modal
        open={Boolean(decisionTarget)}
        title={
          decisionTarget?.action === 'accept'
            ? "Confirmer l'acceptation d'encadrement"
            : decisionTarget?.action === 'revise'
            ? "Demander une modification de l'idée PFE"
            : 'Refuser la demande d’encadrement'
        }
        onClose={() => {
          setDecisionTarget(null);
          setDecisionError(null);
        }}
      >
        {decisionTarget && (
          <div className="space-y-4">
            {decisionError && (
              <AlertBanner
                type="error"
                message={decisionError}
                onDismiss={() => setDecisionError(null)}
              />
            )}
            <p className="text-xs text-slate-700">
              Projet : <strong>{decisionTarget.req.project_title}</strong> — Étudiant :{' '}
              <strong>{decisionTarget.req.student_name}</strong>
            </p>
            <div>
              <label className="label-field">
                {decisionTarget.action === 'revise'
                  ? 'Modifications demandées sur le sujet (obligatoire) *'
                  : 'Commentaire / Motif (facultatif)'}
              </label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder={
                  decisionTarget.action === 'revise'
                    ? 'Ex. Précisez le jeu de données cible et la méthodologie d’évaluation avant validation...'
                    : ''
                }
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={processingDecision}
                onClick={() => {
                  setDecisionTarget(null);
                  setDecisionError(null);
                }}
              >
                Annuler
              </Button>
              <Button
                variant={
                  decisionTarget.action === 'reject'
                    ? 'danger'
                    : decisionTarget.action === 'revise'
                    ? 'secondary'
                    : 'primary'
                }
                disabled={processingDecision}
                onClick={handleDecision}
              >
                {processingDecision
                  ? 'Traitement...'
                  : decisionTarget.action === 'accept'
                  ? "Confirmer l'acceptation"
                  : decisionTarget.action === 'revise'
                  ? 'Envoyer la demande de modification'
                  : 'Confirmer le refus'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Supervisor Milestone Progress & Review Modal */}
      <Modal
        open={Boolean(revisionTarget)}
        title={`Définir l'avancement — ${revisionTarget?.milestone?.title || ''}`}
        onClose={() => {
          setRevisionTarget(null);
          setRevisionError(null);
        }}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            En tant qu&apos;encadrant, vous définissez le pourcentage officiel d&apos;avancement de cette étape du mémoire.
          </p>
          {revisionError && (
            <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {revisionError}
            </div>
          )}
          <div>
            <label className="label-field">
              Pourcentage d&apos;avancement :{' '}
              <strong className="text-[#0D6EFD]">
                {revisionStatus === 'APPROVED' ? 100 : revisionProgress}%
              </strong>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={revisionStatus === 'APPROVED'}
              value={revisionStatus === 'APPROVED' ? 100 : revisionProgress}
              onChange={(e) => setRevisionProgress(Number(e.target.value))}
              className="w-full accent-[#0D6EFD]"
            />
          </div>
          <div>
            <label className="label-field">Statut de l&apos;étape</label>
            <select
              value={revisionStatus}
              onChange={(e) => {
                setRevisionStatus(e.target.value);
                if (e.target.value === 'APPROVED') setRevisionProgress(100);
              }}
              className="input-field"
            >
              <option value="NOT_STARTED">Non commencé</option>
              <option value="IN_PROGRESS">En cours</option>
              <option value="SUBMITTED">Soumis par l&apos;étudiant (en revue)</option>
              <option value="REVISION_REQUESTED">Révision demandée</option>
              <option value="APPROVED">Validé (100%)</option>
            </select>
          </div>
          <div>
            <label className="label-field">Remarques / Corrections demandées</label>
            <textarea
              rows={3}
              value={revisionFeedback}
              onChange={(e) => setRevisionFeedback(e.target.value)}
              placeholder="Ex. Compléter les diagrammes de séquence UML et préciser les métriques de test..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={savingRevision}
              onClick={() => {
                setRevisionTarget(null);
                setRevisionError(null);
              }}
            >
              Annuler
            </Button>
            <Button disabled={savingRevision} onClick={handleRequestRevision}>
              {savingRevision ? 'Enregistrement...' : "Enregistrer l'avancement"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Jury Member Official Rubric Evaluation Modal */}
      <Modal
        open={Boolean(evalTarget)}
        title={`Évaluation Jury (${evalTarget ? t.juryRole[evalTarget.jury_role] || evalTarget.jury_role : ''})`}
        onClose={() => {
          setEvalTarget(null);
          setEvalError(null);
        }}
        maxWidth="max-w-2xl"
      >
        {evalTarget && (
          <div className="space-y-4">
            {evalError && (
              <AlertBanner
                type="error"
                message={evalError}
                onDismiss={() => setEvalError(null)}
              />
            )}
            <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-3 text-xs">
              <div className="font-bold text-[#2C4B7C]">{evalTarget.project_title}</div>
              <div className="mt-0.5 text-slate-600">
                Étudiant : <strong>{evalTarget.student_name}</strong> · Soutenance : {evalTarget.date}{' '}
                {evalTarget.start_time} ({evalTarget.room_name})
              </div>
            </div>

            <div className="space-y-3">
              {activeEvalRubric.map((c) => (
                <div
                  key={c.key}
                  className="grid grid-cols-12 items-center gap-3 rounded border border-[#D8DEE6] bg-white px-3 py-2.5 text-xs"
                >
                  <div className="col-span-7">
                    <div className="font-semibold text-[#223247]">{c.label}</div>
                    <div className="text-[11px] text-slate-500">Poids : {c.weight}%</div>
                  </div>
                  <div className="col-span-5 flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.5}
                      value={evalScores[c.key] ?? 0}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const clamped = Number.isNaN(raw) ? 0 : Math.max(0, Math.min(20, raw));
                        setEvalScores({ ...evalScores, [c.key]: clamped });
                      }}
                      className="input-field text-right font-bold"
                    />
                    <span className="text-slate-500">/ 20</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded border border-emerald-300 bg-emerald-50 px-4 py-3">
              <span className="text-xs font-bold uppercase text-emerald-900">
                Note pondérée ({evalTarget.academic_level === 'L3' ? 'Grille L3' : 'Grille M2'})
              </span>
              <span className="text-xl font-extrabold text-[#223247]">
                {computedPreviewScore.toFixed(2)} / 20
              </span>
            </div>

            {evalTarget.my_evaluation && (
              <div>
                <label className="label-field">Motif de modification de la note *</label>
                <input
                  required
                  minLength={3}
                  value={evalRevisionReason}
                  onChange={(e) => setEvalRevisionReason(e.target.value)}
                  placeholder="Ex. Ajustement suite à la délibération du jury..."
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label className="label-field">Observations &amp; remarques du membre de jury</label>
              <textarea
                rows={3}
                value={evalComments}
                onChange={(e) => setEvalComments(e.target.value)}
                placeholder="Points forts, points à améliorer, qualité de la présentation..."
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={savingEval}
                onClick={() => {
                  setEvalTarget(null);
                  setEvalError(null);
                }}
              >
                Annuler
              </Button>
              <Button disabled={savingEval} onClick={handleSaveEvaluation}>
                {savingEval ? 'Enregistrement...' : 'Enregistrer mon évaluation'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Express Interest Modal */}
      <Modal
        open={Boolean(interestTarget)}
        title={`Manifester votre intérêt — ${interestTarget?.title || ''}`}
        onClose={() => {
          setInterestTarget(null);
          setInterestError(null);
        }}
      >
        <div className="space-y-4">
          {interestError && (
            <AlertBanner
              type="error"
              message={interestError}
              onDismiss={() => setInterestError(null)}
            />
          )}
          <p className="text-xs text-slate-600">
            L&apos;étudiant recevra une notification et restera libre d&apos;accepter ou de décliner.
          </p>
          <div>
            <label className="label-field">Message à l&apos;étudiant</label>
            <textarea
              rows={3}
              value={interestMsg}
              onChange={(e) => setInterestMsg(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={sendingInterest}
              onClick={() => {
                setInterestTarget(null);
                setInterestError(null);
              }}
            >
              Annuler
            </Button>
            <Button disabled={sendingInterest} onClick={handleExpressInterest}>
              {sendingInterest ? 'Envoi...' : 'Envoyer'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Published Topic Modal */}
      <Modal
        open={Boolean(editTopicTarget)}
        title="Modifier le sujet PFE"
        onClose={() => {
          setEditTopicTarget(null);
          setEditTopicError(null);
        }}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveEditTopic} className="space-y-3.5">
          {editTopicError && (
            <AlertBanner
              type="error"
              message={editTopicError}
              onDismiss={() => setEditTopicError(null)}
            />
          )}
          <div>
            <label className="label-field">Titre du sujet *</label>
            <input
              required
              minLength={5}
              value={editTopicTitle}
              onChange={(e) => setEditTopicTitle(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Description *</label>
            <textarea
              required
              minLength={15}
              rows={3}
              value={editTopicDesc}
              onChange={(e) => setEditTopicDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Domaine principal *</label>
              <input
                required
                value={editTopicDomain}
                onChange={(e) => setEditTopicDomain(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Statut</label>
              <select
                value={editTopicStatus}
                onChange={(e) => setEditTopicStatus(e.target.value)}
                className="input-field"
              >
                <option value="OPEN">Ouvert (OPEN)</option>
                <option value="FILLED">Pourvu (FILLED)</option>
                <option value="CLOSED">Clôturé (CLOSED)</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Compétences requises (virgules)</label>
              <input
                value={editTopicSkills}
                onChange={(e) => setEditTopicSkills(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Technologies requises (virgules)</label>
              <input
                value={editTopicTech}
                onChange={(e) => setEditTopicTech(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Niveau de difficulté</label>
              <select
                value={editTopicDifficulty}
                onChange={(e) => setEditTopicDifficulty(e.target.value)}
                className="input-field"
              >
                <option value="Intermédiaire">Intermédiaire</option>
                <option value="Master 2">Master 2</option>
                <option value="Avancé">Avancé</option>
                <option value="Recherche">Recherche</option>
              </select>
            </div>
            <div>
              <label className="label-field">Capacité disponible</label>
              <input
                type="number"
                min={0}
                max={6}
                value={editTopicCapacity}
                onChange={(e) => setEditTopicCapacity(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={savingEditTopic}
              onClick={() => {
                setEditTopicTarget(null);
                setEditTopicError(null);
              }}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={savingEditTopic}>
              {savingEditTopic ? 'Enregistrement...' : 'Enregistrer les modifications'}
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
