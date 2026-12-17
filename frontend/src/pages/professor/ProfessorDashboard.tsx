import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookPlus,
  Check,
  FolderCheck,
  Inbox,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AppShell, NavGroup, NavItem } from '../../components/layout/AppShell';
import {
  Button,
  DashboardSkeleton,
  EmptyState,
  ToastNotification,
} from '../../components/ui';
import {
  ProfessorOverviewTab,
  ProfessorRequestsTab,
  ProfessorSupervisedTab,
  ProfessorJuriesTab,
  ProfessorTopicsTab,
  ProfessorProfileTab,
} from './tabs';
import { ProfessorModals } from './ProfessorModals';
import { PfeCalendarData } from '../../components/CampaignCalendarCard';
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
  const [availabilitySlots, setAvailabilitySlots] = useState<any[]>([]);
  const [juryAssignments, setJuryAssignments] = useState<any[]>([]);
  const [rubric, setRubric] = useState<{ key: string; label: string; weight: number }[]>([]);
  const [pfeCalendar, setPfeCalendar] = useState<PfeCalendarData | null>(null);
  const [campaignPhases, setCampaignPhases] = useState<CampaignPhasesState | null>(null);

  // Supervisor revision feedback modal
  const [expandedMilestones, setExpandedMilestones] = useState<Record<number, boolean>>({});
  const [revisionTarget, setRevisionTarget] = useState<{ projectId: number; milestone: any } | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState('');

  // Supervisor stage customization modal (add / edit stage)
  const [stageModal, setStageModal] = useState<{ projectId: number; milestone: any | null } | null>(null);
  const [stageTitle, setStageTitle] = useState('');
  const [stageDesc, setStageDesc] = useState('');
  const [stageDueDate, setStageDueDate] = useState('');
  const [savingStage, setSavingStage] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [busyReorderId, setBusyReorderId] = useState<number | null>(null);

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
  const [showCreateTopicForm, setShowCreateTopicForm] = useState(false);
  const [reqStatusFilter, setReqStatusFilter] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED'>('ALL');
  const [topicSearch, setTopicSearch] = useState('');
  const [topicStatusFilter, setTopicStatusFilter] = useState<'ALL' | 'OPEN' | 'FILLED' | 'CLOSED'>('ALL');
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
      const [profRes, reqRes, supRes, topRes, avRes, juryRes, rubRes, calRes, phasesRes] = await Promise.all([
        api.get<ProfessorProfile>('/professors/me'),
        api.get<SupervisionRequestItem[]>('/supervision-requests'),
        api.get('/professors/me/supervised-projects'),
        api.get<ProjectTopicItem[]>('/topics?only_open=false'),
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
      setShowCreateTopicForm(false);
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingTopic(false);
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

  const openStageModal = (projectId: number, milestone: any | null) => {
    setStageError(null);
    setStageModal({ projectId, milestone });
    setStageTitle(milestone ? milestone.title || '' : '');
    setStageDesc(milestone ? milestone.description || '' : '');
    setStageDueDate(milestone?.due_date || '');
  };

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageModal) return;
    setSavingStage(true);
    setStageError(null);
    try {
      if (stageModal.milestone) {
        await api.patch(
          `/projects/${stageModal.projectId}/milestones/${stageModal.milestone.id}`,
          {
            title: stageTitle.trim(),
            description: stageDesc.trim(),
            due_date: stageDueDate || undefined,
          }
        );
        setBanner({ type: 'success', message: 'Étape modifiée (visible dans le suivi administratif).' });
      } else {
        await api.post(`/projects/${stageModal.projectId}/milestones`, {
          title: stageTitle.trim(),
          description: stageDesc.trim(),
          due_date: stageDueDate || null,
        });
        setBanner({ type: 'success', message: 'Nouvelle étape ajoutée au suivi du projet.' });
      }
      setStageModal(null);
      await loadAll(true);
    } catch (err) {
      setStageError(extractErrorMessage(err));
    } finally {
      setSavingStage(false);
    }
  };

  const handleMoveMilestone = async (projectId: number, milestones: any[], index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= milestones.length) return;
    const ids = milestones.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIndex, 0, moved);
    setBusyReorderId(moved);
    try {
      await api.post(`/projects/${projectId}/milestones/reorder`, { milestone_ids: ids });
      setBanner({ type: 'success', message: 'Ordre des étapes mis à jour.' });
      await loadAll(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setBusyReorderId(null);
    }
  };

  const handleDeleteMilestone = (projectId: number, milestone: any) => {
    setConfirmAction({
      title: 'Supprimer cette étape ?',
      message: `L'étape « ${milestone.title} » sera retirée de ce projet. Cette modification sera visible par l'administration.`,
      confirmLabel: 'Supprimer',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.delete(`/projects/${projectId}/milestones/${milestone.id}`);
          setBanner({ type: 'info', message: `Étape « ${milestone.title} » supprimée.` });
          await loadAll(true);
        } catch (err) {
          setBanner({ type: 'error', message: extractErrorMessage(err) });
        }
      },
    });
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
  const filteredRequests = requests.filter((r) => {
    if (reqStatusFilter === 'ALL') return true;
    if (reqStatusFilter === 'PENDING') return r.status === 'PENDING' || r.status === 'REVISION_REQUESTED';
    return r.status === reqStatusFilter;
  });
  const filteredTopics = topics.filter((tp) => {
    const q = topicSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (tp.code || '').toLowerCase().includes(q) ||
      tp.title.toLowerCase().includes(q) ||
      tp.domain.toLowerCase().includes(q);
    const matchesStatus = topicStatusFilter === 'ALL' || tp.status === topicStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const topicSelectionClosed = campaignPhases ? !campaignPhases.topic_selection_open : false;
  const isProfileIncomplete = Boolean(
    profile &&
      ((profile.domains || []).length === 0 ||
        (profile.technical_skills || []).length === 0 ||
        (profile.research_interests || []).length === 0)
  );

  const navGroups: NavGroup[] = [
    {
      section: 'ACCUEIL',
      items: [{ id: 'overview', label: 'Accueil', icon: <LayoutDashboard className="h-4 w-4" /> }],
    },
    ...(!topicSelectionClosed
      ? [
          {
            section: 'SUJETS',
            items: [{ id: 'topics', label: 'Mes Sujets', icon: <BookPlus className="h-4 w-4" />, badge: topics.length }],
          },
        ]
      : []),
    {
      section: 'ENCADREMENT',
      label: 'Encadrement',
      items: [
        { id: 'requests', label: 'Demandes', icon: <Inbox className="h-4 w-4" />, badge: pendingRequests.length },
        { id: 'supervised', label: 'Mes Encadrements', icon: <FolderCheck className="h-4 w-4" />, badge: supervised.length },
      ],
    },
    {
      section: 'JURYS',
      items: [{ id: 'juries', label: 'Jurys & Notes', icon: <Check className="h-4 w-4" />, badge: juryAssignments.length }],
    },
    {
      section: 'PROFIL',
      items: [{ id: 'profile', label: 'Mon Profil', icon: <SlidersHorizontal className="h-4 w-4" /> }],
    },
  ];
  const navItems: NavItem[] = navGroups.flatMap((g) => g.items);

  const dynamicTitle: Record<string, string> = {
    overview: 'Espace Enseignant',
    topics: 'Mes Sujets PFE',
    requests: `Demandes d'Encadrement (${requests.length})`,
    supervised: 'Mes Encadrements',
    juries: 'Mes Jurys & Notes',
    profile: 'Mon Profil Enseignant',
  };

  const capPct =
    profile && profile.maximum_supervision_capacity > 0
      ? Math.round((profile.current_supervision_count / profile.maximum_supervision_capacity) * 100)
      : 0;

  return (
    <AppShell
      navItems={navItems}
      navGroups={navGroups}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      pageTitle={dynamicTitle[activeTab] || 'Espace Enseignant'}
      pageSubtitle={
        activeTab === 'overview'
          ? `${cleanDisplayName(user?.full_name || '')}${profile?.academic_specialization ? ` · ${profile.academic_specialization}` : ''}`
          : undefined
      }
      topNotice={
        !loading && profile && isProfileIncomplete && activeTab !== 'profile' ? (
          <div
            role="alert"
            className="border-t border-amber-300/70 bg-amber-50 text-amber-950"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-4 lg:px-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>
                  <strong>Profil incomplet :</strong> renseignez vos domaines, compétences et axes de recherche dans{' '}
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
        <ToastNotification
          type={banner.type}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : !profile ? (
        <EmptyState
          title="Impossible de charger votre espace enseignant"
          description="Une erreur réseau ou serveur est survenue lors du chargement de votre profil."
          action={<Button onClick={() => loadAll()}>Réessayer</Button>}
        />
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <ProfessorOverviewTab
              profile={profile}
              capPct={capPct}
              pendingRequests={pendingRequests}
              topicSelectionClosed={topicSelectionClosed}
              juryAssignmentsCount={juryAssignments.length}
              topicsCount={topics.length}
              pfeCalendar={pfeCalendar}
              onSelectTab={setActiveTab}
              onOpenDecision={(req, action, defaultNote) => {
                setDecisionError(null);
                setDecisionTarget({ req, action });
                setDecisionNote(defaultNote);
              }}
            />
          )}

          {/* SUPERVISION REQUESTS */}
          {activeTab === 'requests' && (
            <ProfessorRequestsTab
              profile={profile}
              requests={requests}
              filteredRequests={filteredRequests}
              reqStatusFilter={reqStatusFilter}
              onChangeFilter={setReqStatusFilter}
              onOpenDecision={(req, action, defaultNote) => {
                setDecisionError(null);
                setDecisionTarget({ req, action });
                setDecisionNote(defaultNote);
              }}
            />
          )}

          {/* SUPERVISED PROJECTS */}
          {activeTab === 'supervised' && (
            <ProfessorSupervisedTab
              supervised={supervised}
              expandedMilestones={expandedMilestones}
              busyReorderId={busyReorderId}
              onToggleExpandMilestones={(projectId) =>
                setExpandedMilestones((prev) => ({ ...prev, [projectId]: !prev[projectId] }))
              }
              onOpenWorkspace={(projectId) => navigate(`/projects/${projectId}`)}
              onToggleDefenseEligible={handleToggleDefenseEligible}
              onOpenStageModal={openStageModal}
              onMoveMilestone={handleMoveMilestone}
              onDeleteMilestone={handleDeleteMilestone}
              onOpenRevisionModal={(projectId, m) => {
                setRevisionError(null);
                setRevisionTarget({ projectId, milestone: m });
                setRevisionProgress(m.progress_pct ?? 0);
                setRevisionStatus(m.status === 'NOT_STARTED' ? 'IN_PROGRESS' : m.status);
                setRevisionFeedback(m.professor_feedback || '');
              }}
              onApproveMilestone={handleApproveMilestone}
            />
          )}

          {/* SEPARATE JURY MEMBER WORKSPACE (extracted to tabs/JuriesTab.tsx) */}
          {activeTab === 'juries' && (
            <ProfessorJuriesTab
              juryAssignments={juryAssignments}
              availabilitySlots={availabilitySlots}
              verifyingProjId={verifyingProjId}
              onOpenProfileAvailability={() => setActiveTab('profile')}
              onOpenWorkspace={(projectId) => navigate(`/projects/${projectId}`)}
              onRequestPresidentVerify={(ja) =>
                setConfirmAction({
                  title: 'Valider la délibération du jury ?',
                  message: `Vous confirmez la moyenne de ${ja.defense_result.final_score.toFixed(2)}/20 pour « ${ja.project_title} » en tant que Président du Jury. La note sera transmise à l'administration pour publication officielle.`,
                  confirmLabel: 'Valider la délibération',
                  variant: 'primary',
                  onConfirm: () => handlePresidentVerify(ja.project_id),
                })
              }
              onOpenEvaluationModal={openEvaluationModal}
            />
          )}

          {/* PUBLISH & MANAGE TOPICS (extracted to tabs/TopicsTab.tsx) */}
          {activeTab === 'topics' && (
            <ProfessorTopicsTab
              pfeCalendar={pfeCalendar}
              topics={topics}
              filteredTopics={filteredTopics}
              showCreateTopicForm={showCreateTopicForm}
              suggestingTopic={suggestingTopic}
              creatingTopic={creatingTopic}
              showAdvancedTopicFields={showAdvancedTopicFields}
              topicTitle={topicTitle}
              topicCode={topicCode}
              topicDesc={topicDesc}
              topicDomain={topicDomain}
              topicDifficulty={topicDifficulty}
              topicSkills={topicSkills}
              topicTech={topicTech}
              topicMinTeam={topicMinTeam}
              topicMaxTeam={topicMaxTeam}
              topicCapacity={topicCapacity}
              topicProblem={topicProblem}
              topicSecondaryDomains={topicSecondaryDomains}
              topicProfile={topicProfile}
              topicPrefSkills={topicPrefSkills}
              topicKeywords={topicKeywords}
              topicDeliverables={topicDeliverables}
              topicObj={topicObj}
              topicSearch={topicSearch}
              topicStatusFilter={topicStatusFilter}
              onToggleCreateForm={(open) =>
                setShowCreateTopicForm((v) => (open === undefined ? !v : open))
              }
              onSuggestMetadata={handleSuggestTopicMetadata}
              onCreateTopic={handleCreateTopic}
              onToggleAdvancedFields={() => setShowAdvancedTopicFields((v) => !v)}
              onChangeTopicTitle={setTopicTitle}
              onChangeTopicCode={setTopicCode}
              onChangeTopicDesc={setTopicDesc}
              onChangeTopicDomain={setTopicDomain}
              onChangeTopicDifficulty={setTopicDifficulty}
              onChangeTopicSkills={setTopicSkills}
              onChangeTopicTech={setTopicTech}
              onChangeTopicMinTeam={setTopicMinTeam}
              onChangeTopicMaxTeam={setTopicMaxTeam}
              onChangeTopicCapacity={setTopicCapacity}
              onChangeTopicProblem={setTopicProblem}
              onChangeTopicSecondaryDomains={setTopicSecondaryDomains}
              onChangeTopicProfile={setTopicProfile}
              onChangeTopicPrefSkills={setTopicPrefSkills}
              onChangeTopicKeywords={setTopicKeywords}
              onChangeTopicDeliverables={setTopicDeliverables}
              onChangeTopicObj={setTopicObj}
              onChangeTopicSearch={setTopicSearch}
              onChangeTopicStatusFilter={setTopicStatusFilter}
              onOpenEditTopic={openEditTopicModal}
              onRequestDeleteTopic={handleRequestDeleteTopic}
            />
          )}

          {/* PROFILE & AVAILABILITY (extracted to tabs/ProfileTab.tsx) */}
          {activeTab === 'profile' && (
            <ProfessorProfileTab
              profile={profile}
              availabilitySlots={availabilitySlots}
              togglingSlotId={togglingSlotId}
              savingProfile={savingProfile}
              editGrade={editGrade}
              editSpec={editSpec}
              editDomains={editDomains}
              editSkills={editSkills}
              editLangs={editLangs}
              editFrameworks={editFrameworks}
              editResearch={editResearch}
              editPrevExp={editPrevExp}
              editSupHistory={editSupHistory}
              editMaxSup={editMaxSup}
              editMaxJury={editMaxJury}
              editAvail={editAvail}
              onChangeGrade={setEditGrade}
              onChangeSpec={setEditSpec}
              onChangeDomains={setEditDomains}
              onChangeSkills={setEditSkills}
              onChangeLangs={setEditLangs}
              onChangeFrameworks={setEditFrameworks}
              onChangeResearch={setEditResearch}
              onChangePrevExp={setEditPrevExp}
              onChangeSupHistory={setEditSupHistory}
              onChangeMaxSup={setEditMaxSup}
              onChangeMaxJury={setEditMaxJury}
              onChangeAvail={setEditAvail}
              onSaveProfile={handleSaveProfile}
              onToggleAvailabilitySlot={handleToggleAvailabilitySlot}
            />
          )}
        </>
      )}

      {/* Modals (extracted to ProfessorModals.tsx) */}
      <ProfessorModals
        decisionTarget={decisionTarget}
        decisionNote={decisionNote}
        decisionError={decisionError}
        processingDecision={processingDecision}
        onCloseDecision={() => { setDecisionTarget(null); setDecisionError(null); }}
        onDismissDecisionError={() => setDecisionError(null)}
        onChangeDecisionNote={setDecisionNote}
        onConfirmDecision={handleDecision}
        revisionTarget={revisionTarget}
        revisionProgress={revisionProgress}
        revisionStatus={revisionStatus}
        revisionFeedback={revisionFeedback}
        revisionError={revisionError}
        savingRevision={savingRevision}
        onCloseRevision={() => { setRevisionTarget(null); setRevisionError(null); }}
        onChangeRevisionProgress={setRevisionProgress}
        onChangeRevisionStatus={setRevisionStatus}
        onChangeRevisionFeedback={setRevisionFeedback}
        onSaveRevision={handleRequestRevision}
        evalTarget={evalTarget}
        evalError={evalError}
        activeEvalRubric={activeEvalRubric}
        evalScores={evalScores}
        computedPreviewScore={computedPreviewScore}
        evalRevisionReason={evalRevisionReason}
        evalComments={evalComments}
        savingEval={savingEval}
        onCloseEval={() => { setEvalTarget(null); setEvalError(null); }}
        onDismissEvalError={() => setEvalError(null)}
        onChangeEvalScores={setEvalScores}
        onChangeEvalRevisionReason={setEvalRevisionReason}
        onChangeEvalComments={setEvalComments}
        onSaveEvaluation={handleSaveEvaluation}
        editTopicTarget={editTopicTarget}
        editTopicError={editTopicError}
        editTopicTitle={editTopicTitle}
        editTopicDesc={editTopicDesc}
        editTopicDomain={editTopicDomain}
        editTopicStatus={editTopicStatus}
        editTopicSkills={editTopicSkills}
        editTopicTech={editTopicTech}
        editTopicDifficulty={editTopicDifficulty}
        editTopicCapacity={editTopicCapacity}
        savingEditTopic={savingEditTopic}
        onCloseEditTopic={() => { setEditTopicTarget(null); setEditTopicError(null); }}
        onDismissEditTopicError={() => setEditTopicError(null)}
        onChangeEditTopicTitle={setEditTopicTitle}
        onChangeEditTopicDesc={setEditTopicDesc}
        onChangeEditTopicDomain={setEditTopicDomain}
        onChangeEditTopicStatus={setEditTopicStatus}
        onChangeEditTopicSkills={setEditTopicSkills}
        onChangeEditTopicTech={setEditTopicTech}
        onChangeEditTopicDifficulty={setEditTopicDifficulty}
        onChangeEditTopicCapacity={setEditTopicCapacity}
        onSaveEditTopic={handleSaveEditTopic}
        stageModal={stageModal}
        stageError={stageError}
        stageTitle={stageTitle}
        stageDesc={stageDesc}
        stageDueDate={stageDueDate}
        savingStage={savingStage}
        onCloseStage={() => { setStageModal(null); setStageError(null); }}
        onDismissStageError={() => setStageError(null)}
        onChangeStageTitle={setStageTitle}
        onChangeStageDesc={setStageDesc}
        onChangeStageDueDate={setStageDueDate}
        onSaveStage={handleSaveStage}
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
