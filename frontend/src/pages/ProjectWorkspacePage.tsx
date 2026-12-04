import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Layers,
  MessageSquare,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ConfirmModal,
  DashboardSkeleton,
  EmptyState,
  Modal,
  ScoreBar,
  ToastNotification,
  UniversityLogo,
  statusBadgeVariant,
} from '../components/ui';
import { t } from '../i18n/fr';
import { cleanDisplayName } from '../utils/format';

const DOC_TYPE_LABELS: Record<string, string> = {
  PROPOSAL: 'Proposition PFE',
  REQUIREMENTS: 'Cahier des charges (Requirements)',
  DESIGN: 'Conception & UML (Design)',
  INTERIM_REPORT: 'Rapport intermédiaire',
  FINAL_REPORT: 'Mémoire Final PFE',
  CODE_REPO: 'Dépôt Code / Démo',
};

const ROLE_BADGE_MAP: Record<string, { label: string; variant: 'navy' | 'teal' | 'green' | 'amber' }> = {
  STUDENT_MEMBER: { label: 'Vue Membre Étudiant', variant: 'teal' },
  SUPERVISOR: { label: 'Vue Encadrant PFE', variant: 'navy' },
  JURY_MEMBER: { label: 'Vue Membre du Jury', variant: 'amber' },
  ADMIN: { label: 'Vue Administration', variant: 'green' },
};

export const ProjectWorkspacePage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [subTab, setSubTab] = useState<'overview' | 'tasks' | 'documents' | 'comments' | 'defense'>('overview');

  // Document upload form (Offline Local File OR External URL)
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [docType, setDocType] = useState('REQUIREMENTS');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [reviewDocTarget, setReviewDocTarget] = useState<any | null>(null);
  const [reviewDocFeedback, setReviewDocFeedback] = useState('');
  const [reviewingDoc, setReviewingDoc] = useState(false);
  const [reviewDocError, setReviewDocError] = useState<string | null>(null);
  const [showPvModal, setShowPvModal] = useState(false);

  // Task creation form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Comment composer
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  // Milestone editor / revision modal
  const [editingMs, setEditingMs] = useState<{
    milestone: any;
    progress: number;
    status: string;
    link: string;
    note: string;
  } | null>(null);
  const [savingMs, setSavingMs] = useState(false);
  const [editingMsError, setEditingMsError] = useState<string | null>(null);
  const [revisionMs, setRevisionMs] = useState<any | null>(null);
  const [revisionProgress, setRevisionProgress] = useState<number>(50);
  const [revisionStatus, setRevisionStatus] = useState<string>('IN_PROGRESS');
  const [revisionText, setRevisionText] = useState('');
  const [savingRevisionMs, setSavingRevisionMs] = useState(false);
  const [revisionMsError, setRevisionMsError] = useState<string | null>(null);

  const backPath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'PROFESSOR' ? '/professor' : '/student';

  const loadWorkspace = useCallback(async (silent = false) => {
    if (!projectId) return;
    if (!silent) setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get(`/projects/${projectId}/workspace`);
      setData(res.data);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleToggleDefenseEligible = async () => {
    if (!data?.project) return;
    const p = data.project;
    try {
      await api.patch(`/projects/${p.id}/status`, {
        status: !p.defense_eligible ? 'READY_FOR_DEFENSE' : 'IN_PROGRESS',
        defense_eligible: !p.defense_eligible,
      });
      setBanner({
        type: 'success',
        message: !p.defense_eligible
          ? 'Projet autorisé pour la soutenance (éligible au solveur OR-Tools).'
          : 'Autorisation de soutenance retirée.',
      });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveMilestone = async () => {
    if (!editingMs || !data?.project) return;
    setSavingMs(true);
    setEditingMsError(null);
    try {
      await api.patch(`/projects/${data.project.id}/milestones/${editingMs.milestone.id}`, {
        status: editingMs.status,
        deliverable_link: editingMs.link.trim() || undefined,
        student_note: editingMs.note.trim() || undefined,
      });
      setEditingMs(null);
      setEditingMsError(null);
      setBanner({
        type: 'success',
        message: "Livrable soumis. L'encadrant évaluera et mettra à jour le pourcentage d'avancement.",
      });
      await loadWorkspace(true);
    } catch (err) {
      setEditingMsError(extractErrorMessage(err));
    } finally {
      setSavingMs(false);
    }
  };

  const handleApproveMilestone = async (msId: number) => {
    if (!data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/milestones/${msId}`, {
        status: 'APPROVED',
        progress_pct: 100,
        professor_feedback: 'Étape validée par l’encadrant.',
      });
      setBanner({ type: 'success', message: 'Étape validée (100%).' });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRequestRevisionMs = async () => {
    if (!revisionMs || !data?.project) return;
    setSavingRevisionMs(true);
    setRevisionMsError(null);
    try {
      await api.patch(`/projects/${data.project.id}/milestones/${revisionMs.id}`, {
        status: revisionStatus,
        progress_pct: revisionStatus === 'APPROVED' ? 100 : Number(revisionProgress),
        professor_feedback: revisionText.trim() || undefined,
      });
      setRevisionMs(null);
      setRevisionText('');
      setRevisionMsError(null);
      setBanner({ type: 'success', message: "Avancement et évaluation de l'étape enregistrés." });
      await loadWorkspace(true);
    } catch (err) {
      setRevisionMsError(extractErrorMessage(err));
    } finally {
      setSavingRevisionMs(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project) return;
    setUploadingDoc(true);
    setBanner(null);
    try {
      let versionNum = 1;
      if (uploadMode === 'file') {
        if (!selectedFile) {
          setBanner({ type: 'error', message: 'Veuillez sélectionner un fichier (PDF, DOCX, ZIP...).' });
          setUploadingDoc(false);
          return;
        }
        const formData = new FormData();
        formData.append('doc_type', docType);
        formData.append('title', docTitle);
        formData.append('notes', docNotes);
        formData.append('file', selectedFile);
        const res = await api.post(`/projects/${data.project.id}/documents/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        versionNum = res.data.version_number;
        setSelectedFile(null);
        setFileInputKey((k) => k + 1);
      } else {
        const res = await api.post(`/projects/${data.project.id}/documents`, {
          doc_type: docType,
          title: docTitle,
          file_url: docUrl,
          notes: docNotes,
        });
        versionNum = res.data.version_number;
      }
      setDocTitle('');
      setDocUrl('');
      setDocNotes('');
      setBanner({
        type: 'success',
        message: `Document enregistré en version v${versionNum} !`,
      });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadLocalDoc = async (doc: any) => {
    if (!data?.project) return;
    try {
      const res = await api.get(`/projects/${data.project.id}/documents/${doc.id}/download`, {
        responseType: 'blob',
      });
      let downloadName = `${doc.title.replace(/[^a-z0-9._-]+/gi, '_')}_v${doc.version_number}`;
      const disposition = res.headers?.['content-disposition'] as string | undefined;
      const match = disposition?.match(/filename\*?=(?:UTF-8''|"?)([^";\n]+)"?/i);
      if (match?.[1]) {
        downloadName = decodeURIComponent(match[1].replace(/^"|"$/g, ''));
      } else {
        const extMatch = (doc.file_url || '').match(/(\.[a-z0-9]{2,6})$/i);
        downloadName += extMatch ? extMatch[1] : '.pdf';
      }
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleArchiveProject = async () => {
    if (!data?.project) return;
    try {
      await api.post(`/projects/${data.project.id}/archive`);
      setBanner({
        type: 'success',
        message: 'Projet PFE archivé officiellement avec conservation de ses livrables finaux.',
      });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleReviewDoc = async (status: 'APPROVED' | 'REVISION_REQUESTED' | 'FINAL_APPROVED') => {
    if (!reviewDocTarget || !data?.project) return;
    setReviewingDoc(true);
    setReviewDocError(null);
    try {
      await api.patch(`/projects/${data.project.id}/documents/${reviewDocTarget.id}/review`, {
        status,
        supervisor_feedback: reviewDocFeedback,
      });
      setReviewDocTarget(null);
      setReviewDocFeedback('');
      setReviewDocError(null);
      setBanner({
        type: 'success',
        message:
          status === 'FINAL_APPROVED'
            ? 'Document désigné officiellement comme Version Finale Validée !'
            : 'Évaluation du document enregistrée.',
      });
      await loadWorkspace(true);
    } catch (err) {
      setReviewDocError(extractErrorMessage(err));
    } finally {
      setReviewingDoc(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project || taskTitle.trim().length < 3) return;
    setCreatingTask(true);
    try {
      await api.post(`/projects/${data.project.id}/tasks`, {
        title: taskTitle.trim(),
        assignee_name: taskAssignee.trim(),
        due_date: taskDue || undefined,
      });
      setTaskTitle('');
      setTaskAssignee('');
      setTaskDue('');
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setCreatingTask(false);
    }
  };

  const handleMoveTask = async (taskId: number, status: 'TODO' | 'IN_PROGRESS' | 'DONE') => {
    if (!data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/tasks/${taskId}`, { status });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!data?.project) return;
    try {
      await api.delete(`/projects/${data.project.id}/tasks/${taskId}`);
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project || commentText.trim().length < 2) return;
    setSendingComment(true);
    try {
      await api.post(`/projects/${data.project.id}/comments`, { content: commentText.trim() });
      setCommentText('');
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSendingComment(false);
    }
  };

  const roleBadge = data ? ROLE_BADGE_MAP[data.viewer_role_in_project] : null;
  const perms = data?.permissions || {};
  const proj = data?.project;

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Official University Portal Top Bar */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(backPath)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Retour au tableau de bord
            </button>
            <div className="hidden sm:flex items-center gap-2.5">
              <UniversityLogo size="sm" variant="circle" />
              <div className="text-sm font-bold tracking-wide text-white">
                {t.appName} — Espace Projet
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {roleBadge && (
              <span className="rounded bg-[#F5C518] px-2.5 py-1 text-[11px] font-bold text-[#223247]">
                {roleBadge.label}
              </span>
            )}
            <Link
              to={backPath}
              className="text-xs font-medium text-slate-200 hover:text-white hidden md:inline"
            >
              {user?.full_name.replace(' [Fictif]', '')}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 lg:px-6 space-y-5">
        {banner && (
          <ToastNotification
            type={banner.type}
            message={banner.message}
            onDismiss={() => setBanner(null)}
          />
        )}

        {loading ? (
          <DashboardSkeleton />
        ) : errorMsg || !data ? (
          <Card title="Accès à l'espace projet">
            <EmptyState
              title="Impossible d'ouvrir ce Workspace"
              description={errorMsg || 'Projet introuvable ou accès non autorisé.'}
              action={<Button onClick={() => navigate(backPath)}>Retourner à mon espace</Button>}
            />
          </Card>
        ) : (
          <>
            {/* Centered Official Title + Breadcrumb */}
            <div className="text-center">
              <div className="mb-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <Link to={backPath} className="hover:text-[#0D6EFD] hover:underline">
                  Tableau de bord
                </Link>
                <span>/</span>
                <span className="font-semibold text-[#374A67]">Projet PFE #{proj.id}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
                <span className="univ-pill">{proj.domain}</span>
                {proj.subdomain && <Badge variant="navy">{proj.subdomain}</Badge>}
                <Badge variant={statusBadgeVariant(proj.status)}>
                  {t.projectStatus[proj.status] || proj.status}
                </Badge>
                {proj.defense_eligible && <Badge variant="green">Autorisé Soutenance</Badge>}
              </div>
              <h1 className="text-xl font-bold uppercase tracking-wide text-[#374A67] sm:text-2xl">
                {proj.title}
              </h1>
              <div className="mx-auto mt-2 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />
            </div>

            {/* Unified Lifecycle State Machine Stepper */}
            {data.viewer_role_in_project === 'ADMIN' && (
              <div className="rounded-[4px] border border-[#B6D4FE] border-l-4 border-l-[#374A67] bg-[#EFF6FF] px-4 py-2 text-xs text-[#1E3A5F]">
                Mode supervision (lecture seule sur le suivi pédagogique).
              </div>
            )}
            <div className="rounded-[4px] border border-[#D8DEE6] bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-[#374A67]">
                  Cycle de vie du projet — Étape actuelle :{' '}
                  <span className="text-[#0D6EFD]">{data.lifecycle.current_label}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {perms.can_toggle_defense_eligible && proj.supervisor_id && proj.status !== 'ARCHIVED' && (
                    <Button size="sm" variant="secondary" onClick={handleToggleDefenseEligible}>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {proj.defense_eligible ? 'Retirer autorisation soutenance' : 'Autoriser pour soutenance'}
                    </Button>
                  )}
                  {perms.can_archive && proj.status !== 'ARCHIVED' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setConfirmAction({
                          title: 'Archiver officiellement ce projet PFE ?',
                          message: `Le projet « ${proj.title} » passera en lecture seule et ses livrables finaux seront archivés.`,
                          confirmLabel: 'Archiver le projet',
                          variant: 'danger',
                          onConfirm: handleArchiveProject,
                        })
                      }
                    >
                      Archiver le projet
                    </Button>
                  )}
                </div>
              </div>
              <div className="grid gap-2 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
                {data.lifecycle.steps.map((s: any, idx: number) => (
                  <div
                    key={s.key}
                    className={`rounded-[4px] border px-2.5 py-2 text-center text-[11px] font-semibold transition-colors ${
                      s.state === 'completed'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : s.state === 'current'
                        ? 'border-[#0D6EFD] bg-[#EFF6FF] text-[#0D6EFD] ring-1 ring-[#0D6EFD]/30'
                        : 'border-[#D8DEE6] bg-[#F8FAFC] text-slate-400'
                    }`}
                  >
                    <div className="text-[10px] opacity-75">0{idx + 1}</div>
                    <div className="mt-0.5 leading-tight">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Workspace Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-[#D8DEE6] pb-3">
              {[
                { id: 'overview', label: 'Aperçu & 7 Étapes', icon: <Layers className="h-3.5 w-3.5" /> },
                {
                  id: 'tasks',
                  label: `Tâches (${data.tasks.length})`,
                  icon: <ClipboardList className="h-3.5 w-3.5" />,
                },
                {
                  id: 'documents',
                  label: `Documents & Versions (${data.documents.length})`,
                  icon: <FileText className="h-3.5 w-3.5" />,
                },
                {
                  id: 'comments',
                  label: `Discussion (${data.comments.length})`,
                  icon: <MessageSquare className="h-3.5 w-3.5" />,
                },
                {
                  id: 'defense',
                  label: 'Soutenance & Résultats',
                  icon: <Award className="h-3.5 w-3.5" />,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSubTab(tab.id as any)}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold transition-colors ${
                    subTab === tab.id
                      ? 'bg-[#374A67] text-white shadow-sm'
                      : 'border border-[#D8DEE6] bg-white text-[#374A67] hover:bg-slate-50'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* SUB-TAB 1: OVERVIEW & 7 MILESTONES */}
            {subTab === 'overview' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-4">
                  <Card title="Informations du Projet">
                    <p className="text-xs leading-relaxed text-slate-700">{proj.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {[...(proj.extracted_skills || []), ...(proj.preferred_technologies || [])].map(
                        (sk: string) => (
                          <Badge key={sk} variant="neutral">
                            {sk}
                          </Badge>
                        )
                      )}
                    </div>
                  </Card>

                  <Card title="Acteurs & Groupe PFE">
                    <div className="space-y-3 text-xs">
                      <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                        <div className="text-[11px] font-bold uppercase text-[#374A67]">
                          Encadrant Académique
                        </div>
                        <div className="mt-1 font-bold text-[#2C4B7C]">
                          {proj.supervisor_name || 'En attente de confirmation'}
                        </div>
                        {proj.supervisor_specialization && (
                          <div className="text-slate-600">{proj.supervisor_specialization}</div>
                        )}
                      </div>

                      <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#374A67]">
                          <Users className="h-3.5 w-3.5" />
                          {data.team ? `Groupe : ${data.team.name}` : 'Étudiant(s)'}
                        </div>
                        {data.team ? (
                          <ul className="mt-1.5 space-y-1">
                            {data.team.members.map((m: any) => (
                              <li key={m.student_id} className="flex items-center justify-between">
                                <span className="font-semibold text-[#223247]">{m.full_name}</span>
                                <Badge variant={m.role === 'LEADER' ? 'navy' : 'green'}>
                                  {m.role === 'LEADER' ? 'Chef' : 'Membre'}
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="mt-1">
                            <div className="font-semibold text-[#223247]">{proj.student_name}</div>
                            {proj.team_member_names?.length > 0 && (
                              <div className="text-slate-600">
                                Coéquipiers : {proj.team_member_names.join(', ')}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </div>

                <div className="lg:col-span-8">
                  <Card
                    title="Suivi structuré en 7 étapes officielles"
                    subtitle={`Avancement global : ${proj.overall_progress_pct ?? 0}% · Jalons en retard : ${proj.delayed_milestones_count ?? 0}`}
                  >
                    <div className="mb-4 space-y-2.5 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
                      <ScoreBar
                        label={`Avancement tâches — Étudiant (${data.progress_metrics?.tasks_done ?? 0}/${data.progress_metrics?.tasks_total ?? 0})`}
                        value={data.progress_metrics?.task_completion_pct ?? 0}
                      />
                      <ScoreBar
                        label="Avancement réel — Encadrant"
                        value={data.progress_metrics?.actual_progress_pct ?? proj.overall_progress_pct ?? 0}
                      />
                      <ScoreBar
                        label="Avancement attendu — Planning"
                        value={data.progress_metrics?.expected_progress_pct ?? proj.expected_progress_pct ?? 0}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
                        <span>
                          Écart réel vs attendu :{' '}
                          <strong
                            className={
                              (proj.progress_delta_pct ?? 0) < 0 ? 'text-red-700' : 'text-emerald-700'
                            }
                          >
                            {(proj.progress_delta_pct ?? 0) >= 0 ? '+' : ''}
                            {proj.progress_delta_pct ?? 0}%
                          </strong>
                        </span>
                        <Badge
                          variant={
                            proj.schedule_pace === 'BEHIND'
                              ? 'red'
                              : proj.schedule_pace === 'AHEAD'
                              ? 'green'
                              : 'teal'
                          }
                        >
                          {proj.schedule_pace === 'BEHIND'
                            ? 'En retard sur le planning'
                            : proj.schedule_pace === 'AHEAD'
                            ? 'En avance sur le planning'
                            : 'Rythme conforme au planning'}
                        </Badge>
                      </div>
                    </div>
                    {proj.milestones.length === 0 ? (
                      <EmptyState
                        title="Jalons non encore initialisés"
                        description="Les 7 étapes officielles sont créées automatiquement dès l'acceptation d'un encadrant."
                      />
                    ) : (
                      <div className="space-y-3">
                        {proj.milestones.map((m: any) => (
                          <div
                            key={m.id}
                            className={`rounded-[4px] border p-3.5 ${
                              m.is_delayed
                                ? 'border-red-300 bg-red-50/40'
                                : m.status === 'REVISION_REQUESTED'
                                ? 'border-amber-300 bg-amber-50/40'
                                : 'border-[#D8DEE6] bg-[#F8FAFC]'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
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
                                {m.deliverable_link && (
                                  <div className="mt-1 text-xs">
                                    Livrable :{' '}
                                    <a
                                      href={m.deliverable_link}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-[#0D6EFD] underline"
                                    >
                                      {m.deliverable_link} <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </div>
                                )}
                                {m.professor_feedback && (
                                  <div className="mt-2 rounded border border-[#B6D4FE] bg-white px-3 py-1.5 text-xs text-[#223247]">
                                    <strong>Remarque encadrant :</strong> {m.professor_feedback}
                                  </div>
                                )}
                              </div>

                              {/* Role-aware milestone buttons */}
                              {m.status !== 'APPROVED' && perms.can_update_milestones && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setEditingMsError(null);
                                    setEditingMs({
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
                              {perms.can_review_milestones && (
                                <div className="flex gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setRevisionMsError(null);
                                      setRevisionMs(m);
                                      setRevisionProgress(m.progress_pct ?? 0);
                                      setRevisionStatus(
                                        m.status === 'NOT_STARTED' ? 'IN_PROGRESS' : m.status
                                      );
                                      setRevisionText(m.professor_feedback || '');
                                    }}
                                  >
                                    Évaluer (%)
                                  </Button>
                                  {m.status !== 'APPROVED' && (
                                    <Button size="sm" onClick={() => handleApproveMilestone(m.id)}>
                                      Valider (100%)
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: TASKS KANBAN */}
            {subTab === 'tasks' && (
              <div className="space-y-5">
                {perms.can_manage_tasks && (
                  <Card title="Ajouter une tâche au projet">
                    <form onSubmit={handleCreateTask} className="grid gap-3 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-5">
                        <label className="label-field">Intitulé de la tâche *</label>
                        <input
                          required
                          minLength={3}
                          value={taskTitle}
                          onChange={(e) => setTaskTitle(e.target.value)}
                          placeholder="Ex. Rédiger le diagramme de séquence UML"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="label-field">Responsable</label>
                        <input
                          value={taskAssignee}
                          onChange={(e) => setTaskAssignee(e.target.value)}
                          placeholder="Nom du membre"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="label-field">Échéance</label>
                        <input
                          type="date"
                          value={taskDue}
                          onChange={(e) => setTaskDue(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Button type="submit" disabled={creatingTask} className="w-full">
                          <Plus className="h-3.5 w-3.5" /> {creatingTask ? 'Ajout...' : 'Ajouter'}
                        </Button>
                      </div>
                    </form>
                  </Card>
                )}

                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    { key: 'TODO', label: 'À faire', accent: 'border-t-slate-400' },
                    { key: 'IN_PROGRESS', label: 'En cours', accent: 'border-t-[#0D6EFD]' },
                    { key: 'DONE', label: 'Terminé', accent: 'border-t-emerald-600' },
                  ].map((col) => {
                    const colTasks = data.tasks.filter((tk: any) => tk.status === col.key);
                    return (
                      <div
                        key={col.key}
                        className={`rounded-[4px] border border-[#D8DEE6] border-t-4 ${col.accent} bg-white p-4 shadow-sm`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-xs font-bold uppercase text-[#374A67]">{col.label}</h3>
                          <Badge variant="navy">{colTasks.length}</Badge>
                        </div>
                        {colTasks.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">Aucune tâche.</p>
                        ) : (
                          <div className="space-y-2.5">
                            {colTasks.map((tk: any) => (
                              <div
                                key={tk.id}
                                className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3 text-xs"
                              >
                                <div className="font-semibold text-[#223247]">{tk.title}</div>
                                <div className="mt-1 text-[11px] text-slate-500">
                                  {tk.assignee_name || 'Équipe'} {tk.due_date ? `· ${tk.due_date}` : ''}
                                </div>
                                {perms.can_manage_tasks && (
                                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200 pt-2">
                                    <div className="flex gap-1">
                                      {col.key !== 'TODO' && (
                                        <button
                                          onClick={() => handleMoveTask(tk.id, 'TODO')}
                                          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] hover:bg-slate-100"
                                        >
                                          À faire
                                        </button>
                                      )}
                                      {col.key !== 'IN_PROGRESS' && (
                                        <button
                                          onClick={() => handleMoveTask(tk.id, 'IN_PROGRESS')}
                                          className="rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-[10px] text-[#0D6EFD] hover:bg-blue-100"
                                        >
                                          En cours
                                        </button>
                                      )}
                                      {col.key !== 'DONE' && (
                                        <button
                                          onClick={() => handleMoveTask(tk.id, 'DONE')}
                                          className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700 hover:bg-emerald-100"
                                        >
                                          Terminé
                                        </button>
                                      )}
                                    </div>
                                    <button
                                      onClick={() =>
                                        setConfirmAction({
                                          title: 'Supprimer cette tâche ?',
                                          message: `La tâche « ${tk.title} » sera retirée du tableau Kanban.`,
                                          confirmLabel: 'Supprimer',
                                          variant: 'danger',
                                          onConfirm: () => handleDeleteTask(tk.id),
                                        })
                                      }
                                      className="text-slate-400 hover:text-red-600"
                                      title="Supprimer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SUB-TAB 3: VERSIONED DOCUMENTS & DELIVERABLES */}
            {subTab === 'documents' && (
              <div className="space-y-5">
                {perms.can_upload_documents && (
                  <Card
                    title="Déposer un document"
                    actions={
                      <div className="inline-flex rounded-[4px] border border-[#D8DEE6] bg-[#F1F5F9] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setUploadMode('file')}
                          className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                            uploadMode === 'file' ? 'bg-[#0D6EFD] text-white' : 'text-[#374A67] hover:bg-white'
                          }`}
                        >
                          Fichier
                        </button>
                        <button
                          type="button"
                          onClick={() => setUploadMode('url')}
                          className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                            uploadMode === 'url' ? 'bg-[#0D6EFD] text-white' : 'text-[#374A67] hover:bg-white'
                          }`}
                        >
                          Lien
                        </button>
                      </div>
                    }
                  >
                    <form onSubmit={handleUploadDoc} className="grid gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <label className="label-field">Type de document *</label>
                        <select
                          value={docType}
                          onChange={(e) => setDocType(e.target.value)}
                          className="input-field"
                        >
                          {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="label-field">Titre du livrable *</label>
                        <input
                          required
                          minLength={3}
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          placeholder="Ex. Cahier des charges complet PDF"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        {uploadMode === 'file' ? (
                          <>
                            <label className="label-field">Fichier local (.pdf, .docx, .zip — max 15 Mo) *</label>
                            <input
                              key={fileInputKey}
                              type="file"
                              required
                              accept=".pdf,.docx,.doc,.pptx,.zip,.txt,.md"
                              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                              className="input-field py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-[#EFF6FF] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#0D6EFD]"
                            />
                          </>
                        ) : (
                          <>
                            <label className="label-field">Lien (PDF Drive, Overleaf, GitHub...) *</label>
                            <input
                              required
                              minLength={4}
                              value={docUrl}
                              onChange={(e) => setDocUrl(e.target.value)}
                              placeholder="https://..."
                              className="input-field"
                            />
                          </>
                        )}
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          value={docNotes}
                          onChange={(e) => setDocNotes(e.target.value)}
                          placeholder="Notes de version (ex. Corrections suite aux remarques de l'encadrant)..."
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Button type="submit" disabled={uploadingDoc} className="w-full">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingDoc ? 'Envoi...' : 'Déposer le livrable'}
                        </Button>
                      </div>
                    </form>
                  </Card>
                )}

                <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-3">Type &amp; Version</th>
                        <th className="p-3">Document &amp; Notes</th>
                        <th className="p-3">Statut &amp; Retour Encadrant</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.documents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-slate-500">
                            Aucun document versionné déposé pour ce projet pour le moment.
                          </td>
                        </tr>
                      ) : (
                        data.documents.map((doc: any, idx: number) => (
                          <tr key={doc.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                            <td className="p-3 whitespace-nowrap align-top">
                              <div className="font-bold text-[#2C4B7C]">
                                {DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type}
                              </div>
                              <Badge variant="navy" className="mt-1">
                                Version v{doc.version_number}
                              </Badge>
                            </td>
                            <td className="p-3 align-top">
                              <div className="font-semibold text-[#223247]">{doc.title}</div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                Déposé par {doc.uploaded_by_name}
                              </div>
                              {doc.notes && <p className="mt-1 text-slate-600">{doc.notes}</p>}
                            </td>
                            <td className="p-3 align-top">
                              <div className="flex flex-wrap items-center gap-1">
                                <Badge variant={statusBadgeVariant(doc.status)}>
                                  {doc.is_final_approved
                                    ? '★ Version Finale Validée'
                                    : t.milestoneStatus[doc.status] || doc.status}
                                </Badge>
                              </div>
                              {doc.supervisor_feedback && (
                                <div className="mt-1.5 rounded border border-[#B6D4FE] bg-white px-2.5 py-1.5 text-[11px] text-[#223247]">
                                  <strong>Encadrant :</strong> {doc.supervisor_feedback}
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-right align-top whitespace-nowrap">
                              <div className="flex justify-end gap-1.5">
                                {doc.is_local_file ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => handleDownloadLocalDoc(doc)}
                                  >
                                    <Download className="h-3 w-3" /> Télécharger
                                  </Button>
                                ) : (
                                  <a
                                    href={doc.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0D6EFD] hover:bg-blue-50"
                                  >
                                    Ouvrir <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                {perms.can_review_documents && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setReviewDocError(null);
                                      setReviewDocTarget(doc);
                                      setReviewDocFeedback(doc.supervisor_feedback || '');
                                    }}
                                  >
                                    Évaluer
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SUB-TAB 4: SHARED COMMENTS & FEEDBACK LOG */}
            {subTab === 'comments' && (
              <Card title="Discussion du projet">
                <div className="space-y-3 mb-5">
                  {data.comments.length === 0 ? (
                    <EmptyState
                      title="Aucun commentaire pour l'instant"
                      description="Démarrez la discussion avec votre encadrant ou vos coéquipiers ci-dessous."
                    />
                  ) : (
                    data.comments.map((c: any) => (
                      <div
                        key={c.id}
                        className="rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#2C4B7C]">{c.author_name}</span>
                            <Badge variant="navy">{c.author_role_label}</Badge>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {new Date(c.created_at).toLocaleString('fr-FR')}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-slate-700">{c.content}</p>
                      </div>
                    ))
                  )}
                </div>

                {perms.can_comment && (
                  <form onSubmit={handlePostComment} className="space-y-2.5 border-t border-[#D8DEE6] pt-4">
                    <label className="label-field">Ajouter un message ou une remarque</label>
                    <textarea
                      required
                      minLength={2}
                      rows={3}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Écrivez votre commentaire, question technique ou retour d'encadrement..."
                      className="input-field"
                    />
                    <Button type="submit" disabled={sendingComment}>
                      <Send className="h-3.5 w-3.5" />
                      {sendingComment ? 'Envoi...' : 'Publier le commentaire'}
                    </Button>
                  </form>
                )}
              </Card>
            )}

            {/* SUB-TAB 5: DEFENSE SCHEDULE & OFFICIAL RESULTS */}
            {subTab === 'defense' && (
              <div className="space-y-5">
                <Card
                  title="Soutenance & Commission de Jury"
                  actions={
                    (data.defense_schedule || data.evaluation_summary) && (
                      <Button size="sm" variant="secondary" onClick={() => setShowPvModal(true)}>
                        <Printer className="h-3.5 w-3.5" /> Imprimer PV
                      </Button>
                    )
                  }
                >
                  {!data.defense_schedule ? (
                    <EmptyState
                      title="Soutenance non encore planifiée"
                      description="La date, la salle et le jury apparaîtront ici dès publication du planning."
                    />
                  ) : (
                    <div className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#374A67]">
                            <Calendar className="h-3.5 w-3.5 text-[#0D6EFD]" /> Date &amp; Horaire
                          </div>
                          <div className="mt-1.5 text-sm font-bold text-[#2C4B7C]">
                            {data.defense_schedule.date}
                          </div>
                          <div className="text-slate-600">
                            {data.defense_schedule.start_time} – {data.defense_schedule.end_time}
                          </div>
                        </div>
                        <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs">
                          <div className="text-[11px] font-bold uppercase text-[#374A67]">
                            Salle de soutenance
                          </div>
                          <div className="mt-1.5 text-sm font-bold text-[#2C4B7C]">
                            {data.defense_schedule.room_name}
                          </div>
                          <div className="text-slate-600">{data.defense_schedule.room_building}</div>
                        </div>
                        <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs">
                          <div className="text-[11px] font-bold uppercase text-[#374A67]">
                            Composition du Jury
                          </div>
                          <div className="mt-1.5 text-sm font-bold text-emerald-700">
                            {data.defense_schedule.jury_members.length} enseignant(s)
                          </div>
                          <div className="text-slate-600">Planning validé sans conflit</div>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded border border-slate-300 bg-white">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="univ-table-head text-white">
                              <th className="p-2.5">Rôle dans le Jury</th>
                              <th className="p-2.5">Enseignant</th>
                              <th className="p-2.5">Grade académique</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {data.defense_schedule.jury_members.map((jm: any, i: number) => (
                              <tr key={jm.professor_id} className={i % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                                <td className="p-2.5">
                                  <Badge variant={jm.role === 'PRESIDENT' ? 'navy' : jm.role === 'SUPERVISOR' ? 'green' : 'teal'}>
                                    {t.juryRole[jm.role] || jm.role}
                                  </Badge>
                                </td>
                                <td className="p-2.5 font-bold text-[#2C4B7C]">{jm.professor_name}</td>
                                <td className="p-2.5 text-slate-600">{jm.academic_grade}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </Card>

                <Card
                  title="Note officielle & Synthèse des observations du Jury"
                  subtitle="Calculée à partir des grilles individuelles du jury et publiée après ratification du département."
                >
                  {data.evaluation_summary?.final_score !== null &&
                  data.evaluation_summary?.final_score !== undefined ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-emerald-300 bg-emerald-50/70 p-4">
                        <div>
                          <div className="text-xs font-bold uppercase text-emerald-800">
                            {data.evaluation_summary.is_published
                              ? 'Note finale officielle validée'
                              : 'Moyenne provisoire (en attente validation département)'}
                          </div>
                          <div className="mt-1 text-3xl font-extrabold text-[#223247]">
                            {data.evaluation_summary.final_score.toFixed(2)} / 20
                          </div>
                        </div>
                        <Badge variant="green" className="px-4 py-1.5 text-sm">
                          Mention : {data.evaluation_summary.mention}
                        </Badge>
                      </div>

                      {data.evaluation_summary.organized_feedback?.length > 0 && (
                        <div className="space-y-2">
                          {data.evaluation_summary.organized_feedback.map((fb: any, i: number) => (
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
                      {data.evaluation_summary?.status_message ||
                        "Aucune note officielle n'est encore publiée pour ce projet."}
                    </p>
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </main>

      {/* Student Milestone Submission Modal (Progress % set only by Supervisor) */}
      <Modal
        open={Boolean(editingMs)}
        title={`Soumettre un livrable — ${editingMs?.milestone?.title || ''}`}
        onClose={() => {
          setEditingMs(null);
          setEditingMsError(null);
        }}
      >
        {editingMs && (
          <div className="space-y-4">
            {editingMsError && (
              <AlertBanner
                type="error"
                message={editingMsError}
                onDismiss={() => setEditingMsError(null)}
              />
            )}
            <div className="rounded border border-[#B6D4FE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
              <strong>Avancement défini par l&apos;encadrant : {editingMs.progress}%</strong>
              <div className="mt-0.5 text-[11px] text-slate-600">
                Seul l&apos;encadrant peut modifier le pourcentage d&apos;avancement officiel du mémoire.
              </div>
            </div>
            <div>
              <label className="label-field">Statut</label>
              <select
                value={editingMs.status}
                onChange={(e) => setEditingMs({ ...editingMs, status: e.target.value })}
                className="input-field"
              >
                <option value="IN_PROGRESS">En cours</option>
                <option value="SUBMITTED">Soumis pour validation encadrant</option>
              </select>
            </div>
            <div>
              <label className="label-field">Lien livrable</label>
              <input
                value={editingMs.link}
                onChange={(e) => setEditingMs({ ...editingMs, link: e.target.value })}
                placeholder="https://..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Note</label>
              <textarea
                rows={2}
                value={editingMs.note}
                onChange={(e) => setEditingMs({ ...editingMs, note: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={savingMs}
                onClick={() => {
                  setEditingMs(null);
                  setEditingMsError(null);
                }}
              >
                Annuler
              </Button>
              <Button disabled={savingMs} onClick={handleSaveMilestone}>
                {savingMs ? 'Enregistrement...' : 'Enregistrer le livrable'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Supervisor Progress & Review Modal */}
      <Modal
        open={Boolean(revisionMs)}
        title={`Évaluer l'avancement — ${revisionMs?.title || ''}`}
        onClose={() => {
          setRevisionMs(null);
          setRevisionMsError(null);
        }}
      >
        <div className="space-y-4">
          {revisionMsError && (
            <AlertBanner
              type="error"
              message={revisionMsError}
              onDismiss={() => setRevisionMsError(null)}
            />
          )}
          <div>
            <label className="label-field">
              Pourcentage d&apos;avancement du mémoire :{' '}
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
            <label className="label-field">Remarque de l&apos;encadrant</label>
            <textarea
              rows={3}
              value={revisionText}
              onChange={(e) => setRevisionText(e.target.value)}
              placeholder="Observations, corrections demandées ou validation..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={savingRevisionMs}
              onClick={() => {
                setRevisionMs(null);
                setRevisionMsError(null);
              }}
            >
              Annuler
            </Button>
            <Button disabled={savingRevisionMs} onClick={handleRequestRevisionMs}>
              {savingRevisionMs ? 'Enregistrement...' : "Enregistrer l'avancement"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Supervisor Document Review Modal */}
      <Modal
        open={Boolean(reviewDocTarget)}
        title={`Évaluer le livrable — ${reviewDocTarget?.title || ''} (v${reviewDocTarget?.version_number || ''})`}
        onClose={() => {
          setReviewDocTarget(null);
          setReviewDocError(null);
        }}
      >
        <div className="space-y-4">
          {reviewDocError && (
            <AlertBanner
              type="error"
              message={reviewDocError}
              onDismiss={() => setReviewDocError(null)}
            />
          )}
          <div>
            <label className="label-field">Remarque de l&apos;encadrant</label>
            <textarea
              rows={3}
              value={reviewDocFeedback}
              onChange={(e) => setReviewDocFeedback(e.target.value)}
              placeholder="Observations sur le document, corrections demandées ou validation..."
              className="input-field"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              disabled={reviewingDoc}
              onClick={() => handleReviewDoc('REVISION_REQUESTED')}
            >
              {reviewingDoc ? 'Envoi...' : 'Demander révision'}
            </Button>
            <Button
              variant="secondary"
              disabled={reviewingDoc}
              onClick={() => handleReviewDoc('APPROVED')}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approuver
            </Button>
            <Button disabled={reviewingDoc} onClick={() => handleReviewDoc('FINAL_APPROVED')}>
              <Award className="h-3.5 w-3.5" /> {reviewingDoc ? 'Envoi...' : 'Désigner Version Finale'}
            </Button>
          </div>
        </div>
      </Modal>
      {/* Printable Official Procès-Verbal (PV) Modal */}
      {showPvModal && data && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#1F2D40]/60 backdrop-blur-[1px] p-4 py-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPvModal(false);
          }}
        >
          <div className="print-pv-sheet w-full max-w-3xl rounded-[4px] border border-[#D8DEE6] bg-white p-8 shadow-2xl text-[#223247]">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-xs font-bold uppercase text-[#374A67]">
                Aperçu officiel — Procès-Verbal de Soutenance PFE
              </span>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Imprimer / Sauvegarder PDF
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setShowPvModal(false)}>
                  Fermer
                </Button>
              </div>
            </div>

            <div className="border-b-2 border-[#374A67] pb-4 text-center">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                République Algérienne Démocratique et Populaire · Ministère de l&apos;Enseignement Supérieur
              </div>
              <div className="mt-1 text-sm font-bold text-[#374A67]">
                Faculté d&apos;Informatique et des Mathématiques — {t.departmentDefault}
              </div>
              <h2 className="mt-2 text-lg font-extrabold uppercase tracking-wide text-[#2C4B7C]">
                PROCÈS-VERBAL DE SOUTENANCE DE FIN D&apos;ÉTUDES (PFE)
              </h2>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded border border-slate-300 p-3">
                <div className="font-bold uppercase text-[11px] text-[#374A67]">Projet PFE</div>
                <div className="mt-1 font-bold text-sm text-[#2C4B7C]">{proj.title}</div>
                <div className="mt-1 text-slate-600">
                  Domaine : <strong>{proj.domain}</strong> · Statut :{' '}
                  <strong>{t.projectStatus[proj.status] || proj.status}</strong>
                </div>
              </div>
              <div className="rounded border border-slate-300 p-3">
                <div className="font-bold uppercase text-[11px] text-[#374A67]">
                  Candidat(s) &amp; Encadrant
                </div>
                <div className="mt-1">
                  <strong>Étudiant(s) :</strong>{' '}
                  {data.team
                    ? data.team.members.map((m: any) => cleanDisplayName(m.full_name)).join(', ')
                    : cleanDisplayName(proj.student_name)}
                </div>
                <div className="mt-1">
                  <strong>Encadrant :</strong> {cleanDisplayName(proj.supervisor_name) || '—'}
                </div>
                {data.defense_schedule && (
                  <div className="mt-1">
                    <strong>Date &amp; Salle :</strong> {data.defense_schedule.date} (
                    {data.defense_schedule.start_time}–{data.defense_schedule.end_time}) ·{' '}
                    {data.defense_schedule.room_name}
                  </div>
                )}
              </div>
            </div>

            {data.defense_schedule && (
              <div className="mt-5">
                <div className="mb-2 text-xs font-bold uppercase text-[#374A67]">
                  Commission du Jury &amp; Émargement
                </div>
                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-[#3B4C66] text-white">
                      <th className="border border-slate-400 p-2 text-left">Qualité</th>
                      <th className="border border-slate-400 p-2 text-left">Nom &amp; Prénom</th>
                      <th className="border border-slate-400 p-2 text-left">Grade</th>
                      <th className="border border-slate-400 p-2 text-center w-36">Signature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.defense_schedule.jury_members.map((jm: any) => (
                      <tr key={jm.professor_id}>
                        <td className="border border-slate-300 p-2 font-semibold">
                          {t.juryRole[jm.role] || jm.role}
                        </td>
                        <td className="border border-slate-300 p-2">
                          {cleanDisplayName(jm.professor_name)}
                        </td>
                        <td className="border border-slate-300 p-2">{jm.academic_grade}</td>
                        <td className="border border-slate-300 p-4" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 rounded border-2 border-[#374A67] bg-[#F8FAFC] p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase text-[#374A67]">
                  Décision Officielle du Jury
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#2C4B7C]">
                  {data.evaluation_summary?.final_score !== null &&
                  data.evaluation_summary?.final_score !== undefined
                    ? `${data.evaluation_summary.final_score.toFixed(2)} / 20`
                    : 'En cours de délibération'}
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-sm text-[#2C4B7C]">
                  Mention : {data.evaluation_summary?.mention || '—'}
                </div>
                <div className="text-slate-500 mt-0.5">
                  {data.evaluation_summary?.is_published ? 'Validé par le Département ✓' : 'Provisoire'}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-between text-[11px] text-slate-500 border-t border-slate-200 pt-3">
              <span>Généré localement par PFE CONNECT</span>
              <span>Visa du Chef de Département : ________________________</span>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
};
