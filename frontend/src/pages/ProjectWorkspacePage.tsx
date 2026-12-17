import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  History,
  Layers,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { safeExternalHref } from '../utils/url';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  DashboardSkeleton,
  EmptyState,
  ScoreBar,
  ToastNotification,
  UniversityLogo,
  progressBarColor,
  statusBadgeVariant,
} from '../components/ui';
import { WorkspaceModals } from './workspace/WorkspaceModals';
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
  const [subTab, setSubTab] = useState<'overview' | 'documents' | 'defense'>('overview');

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

  // Supervisor stage customization (add / edit / reorder / delete)
  const [stageModalMs, setStageModalMs] = useState<{ milestone: any | null } | null>(null);
  const [stageTitle, setStageTitle] = useState('');
  const [stageDesc, setStageDesc] = useState('');
  const [stageDueDate, setStageDueDate] = useState('');
  const [savingStage, setSavingStage] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [busyReorder, setBusyReorder] = useState(false);
  const [showStageAudit, setShowStageAudit] = useState(true);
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

  const openStageModal = (milestone: any | null) => {
    setStageError(null);
    setStageModalMs({ milestone });
    setStageTitle(milestone ? milestone.title || '' : '');
    setStageDesc(milestone ? milestone.description || '' : '');
    setStageDueDate(milestone?.due_date || '');
  };

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageModalMs || !data?.project) return;
    setSavingStage(true);
    setStageError(null);
    try {
      if (stageModalMs.milestone) {
        await api.patch(`/projects/${data.project.id}/milestones/${stageModalMs.milestone.id}`, {
          title: stageTitle.trim(),
          description: stageDesc.trim(),
          due_date: stageDueDate || undefined,
        });
        setBanner({ type: 'success', message: 'Étape modifiée (tracée pour l’administration).' });
      } else {
        await api.post(`/projects/${data.project.id}/milestones`, {
          title: stageTitle.trim(),
          description: stageDesc.trim(),
          due_date: stageDueDate || null,
        });
        setBanner({ type: 'success', message: 'Nouvelle étape ajoutée au projet.' });
      }
      setStageModalMs(null);
      await loadWorkspace(true);
    } catch (err) {
      setStageError(extractErrorMessage(err));
    } finally {
      setSavingStage(false);
    }
  };

  const handleMoveStage = async (index: number, direction: -1 | 1) => {
    if (!data?.project?.milestones) return;
    const ms = data.project.milestones;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= ms.length) return;
    const ids = ms.map((m: any) => m.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    setBusyReorder(true);
    try {
      await api.post(`/projects/${data.project.id}/milestones/reorder`, { milestone_ids: ids });
      setBanner({ type: 'success', message: 'Ordre des étapes mis à jour.' });
      await loadWorkspace(true);
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setBusyReorder(false);
    }
  };

  const handleDeleteStage = (m: any) => {
    if (!data?.project) return;
    setConfirmAction({
      title: 'Supprimer cette étape ?',
      message: `L'étape « ${m.title} » sera retirée du suivi. Cette modification sera visible par l'administration.`,
      confirmLabel: 'Supprimer',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.delete(`/projects/${data.project.id}/milestones/${m.id}`);
          setBanner({ type: 'info', message: `Étape « ${m.title} » supprimée.` });
          await loadWorkspace(true);
        } catch (err) {
          setBanner({ type: 'error', message: extractErrorMessage(err) });
        }
      },
    });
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

  const roleBadge = data ? ROLE_BADGE_MAP[data.viewer_role_in_project] : null;
  const perms = data?.permissions || {};
  const proj = data?.project;

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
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
              <span className="rounded bg-[#F5C518] px-2.5 py-1 text-[11px] font-bold text-[#1E2D44]">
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
                <Link to={backPath} className="hover:text-[#1E75AD] hover:underline">
                  Tableau de bord
                </Link>
                <span>/</span>
                <span className="font-semibold text-[#3D4D6B]">Projet PFE #{proj.id}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
                <span className="univ-pill">{proj.domain}</span>
                {proj.subdomain && <Badge variant="navy">{proj.subdomain}</Badge>}
                <Badge variant={statusBadgeVariant(proj.status)}>
                  {t.projectStatus[proj.status] || proj.status}
                </Badge>
                {proj.defense_eligible && <Badge variant="green">Autorisé Soutenance</Badge>}
              </div>
              <h1 className="text-xl font-bold uppercase tracking-wide text-[#3D4D6B] sm:text-2xl">
                {proj.title}
              </h1>
              <div className="mx-auto mt-2 h-[3px] w-14 rounded-full bg-[#34A4DF]" />
            </div>

            {/* Unified Lifecycle State Machine Stepper */}
            {data.viewer_role_in_project === 'ADMIN' && (
              <div className="rounded-[4px] border border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-[#EBF6FC] px-4 py-2 text-xs text-[#1E3A5F]">
                Mode supervision (lecture seule sur le suivi pédagogique).
              </div>
            )}
            <div className="rounded-[4px] border border-[#D8DEE6] bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-[#3D4D6B]">
                  Cycle de vie du projet — Étape actuelle :{' '}
                  <span className="text-[#1E75AD]">{data.lifecycle.current_label}</span>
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
                        ? 'border-[#3D4D6B] bg-[#EBF6FC] text-[#1E75AD] ring-1 ring-[#1E75AD]/30'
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
                { id: 'overview', label: `Aperçu & Étapes (${proj.milestones.length})`, icon: <Layers className="h-3.5 w-3.5" /> },
                {
                  id: 'documents',
                  label: `Documents & Versions (${data.documents.length})`,
                  icon: <FileText className="h-3.5 w-3.5" />,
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
                      ? 'bg-[#2E8BC0] text-white shadow-sm'
                      : 'border border-[#D8DEE6] bg-white text-[#2E415B] hover:bg-slate-50'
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
                        <div className="text-[11px] font-bold uppercase text-[#3D4D6B]">
                          Encadrant Académique
                        </div>
                        <div className="mt-1 font-bold text-[#21385C]">
                          {proj.supervisor_name || 'En attente de confirmation'}
                        </div>
                        {proj.supervisor_specialization && (
                          <div className="text-slate-600">{proj.supervisor_specialization}</div>
                        )}
                      </div>

                      <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#3D4D6B]">
                          <Users className="h-3.5 w-3.5" />
                          {data.team ? `Groupe : ${data.team.name}` : 'Étudiant(s)'}
                        </div>
                        {data.team ? (
                          <ul className="mt-1.5 space-y-1">
                            {data.team.members.map((m: any) => (
                              <li key={m.student_id} className="flex items-center justify-between">
                                <span className="font-semibold text-[#1E2D44]">{m.full_name}</span>
                                <Badge variant={m.role === 'LEADER' ? 'navy' : 'green'}>
                                  {m.role === 'LEADER' ? 'Chef' : 'Membre'}
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="mt-1">
                            <div className="font-semibold text-[#1E2D44]">{proj.student_name}</div>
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
                    title={`Suivi structuré (${proj.milestones.length} étapes)`}
                    subtitle={`Avancement global : ${proj.overall_progress_pct ?? 0}% · Jalons en retard : ${proj.delayed_milestones_count ?? 0}`}
                    actions={
                      perms.can_review_milestones ? (
                        <Button size="sm" variant="secondary" onClick={() => openStageModal(null)}>
                          <Plus className="h-3.5 w-3.5" /> Ajouter une étape
                        </Button>
                      ) : undefined
                    }
                  >
                    {/* Admin & Supervisor Visibility: History of Stage Customizations */}
                    {Array.isArray(data.milestone_modifications) && data.milestone_modifications.length > 0 && (
                      <div className="mb-4 rounded-[5px] border border-[#BFE4F7] bg-[#EBF6FC]/60 p-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setShowStageAudit((v) => !v)}
                          className="flex w-full items-center justify-between gap-2 font-semibold text-[#1E3A5F]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <History className="h-3.5 w-3.5 text-[#1E75AD]" />
                            Modifications des étapes par l&apos;encadrant ({data.milestone_modifications.length})
                          </span>
                          <span className="text-[11px] text-[#1E75AD]">
                            {showStageAudit ? 'Masquer' : 'Afficher'}
                          </span>
                        </button>
                        {showStageAudit && (
                          <ul className="mt-2 space-y-1.5 border-t border-[#BFE4F7]/60 pt-2 text-[11px] text-slate-700">
                            {data.milestone_modifications.slice(0, 10).map((mod: any) => {
                              const actionLabel =
                                mod.action === 'MILESTONE_ADDED'
                                  ? `Étape ajoutée : « ${mod.details?.title || ''} »`
                                  : mod.action === 'MILESTONE_DELETED'
                                  ? `Étape supprimée : « ${mod.details?.deleted_title || ''} »`
                                  : mod.action === 'MILESTONE_REORDERED'
                                  ? 'Ordre des étapes modifié'
                                  : `Étape modifiée : « ${mod.details?.new_title || mod.details?.title || ''} »`;
                              return (
                                <li key={mod.id} className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span>
                                    <strong className="text-[#21385C]">{cleanDisplayName(mod.actor_name)}</strong> — {actionLabel}
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {new Date(mod.created_at).toLocaleString('fr-FR')}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                    <div className="mb-4 space-y-2.5 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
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
                        {proj.milestones.map((m: any, mIdx: number) => (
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
                                  <span className="text-sm font-bold text-[#21385C]">{m.title}</span>
                                  <Badge variant={statusBadgeVariant(m.status)}>
                                    {t.milestoneStatus[m.status] || m.status}
                                  </Badge>
                                  <span className="text-xs font-bold text-[#1E2D44]">{m.progress_pct}%</span>
                                  {m.is_delayed && <Badge variant="red">En retard</Badge>}
                                </div>
                                <div className="mt-1.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full transition-all duration-300 ${progressBarColor(m.progress_pct)}`}
                                    style={{ width: `${m.progress_pct}%` }}
                                  />
                                </div>
                                <div className="mt-1 text-xs text-slate-600">
                                  {m.description} {m.due_date ? `· Échéance : ${m.due_date}` : ''}
                                </div>
                                {m.deliverable_link && safeExternalHref(m.deliverable_link) && (
                                  <div className="mt-1 text-xs">
                                    Livrable :{' '}
                                    <a
                                      href={safeExternalHref(m.deliverable_link)!}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#1E75AD] underline"
                                    >
                                      {m.deliverable_link} <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </div>
                                )}
                                {m.professor_feedback && (
                                  <div className="mt-2 rounded border border-[#BFE4F7] bg-white px-3 py-1.5 text-xs text-[#1E2D44]">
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
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={mIdx === 0 || busyReorder}
                                    onClick={() => handleMoveStage(mIdx, -1)}
                                    title="Avancer cette étape"
                                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mIdx === proj.milestones.length - 1 || busyReorder}
                                    onClick={() => handleMoveStage(mIdx, 1)}
                                    title="Reculer cette étape"
                                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStageModal(m)}
                                    title="Modifier cette étape"
                                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#1E75AD]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  {proj.milestones.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStage(m)}
                                      title="Supprimer cette étape"
                                      className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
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

            {/* SUB-TAB 2: VERSIONED DOCUMENTS & DELIVERABLES */}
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
                            uploadMode === 'file' ? 'bg-[#2E8BC0] text-white' : 'text-[#2E415B] hover:bg-white'
                          }`}
                        >
                          Fichier
                        </button>
                        <button
                          type="button"
                          onClick={() => setUploadMode('url')}
                          className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                            uploadMode === 'url' ? 'bg-[#2E8BC0] text-white' : 'text-[#2E415B] hover:bg-white'
                          }`}
                        >
                          Lien
                        </button>
                      </div>
                    }
                  >
                    <form onSubmit={handleUploadDoc} className="grid gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <label className="label-field">Type de document <span className="text-red-600">*</span></label>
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
                        <label className="label-field">Titre du livrable <span className="text-red-600">*</span></label>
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
                            <label className="label-field">Fichier local (.pdf, .docx, .zip — max 15 Mo) <span className="text-red-600">*</span></label>
                            <input
                              key={fileInputKey}
                              type="file"
                              required
                              accept=".pdf,.docx,.doc,.pptx,.zip,.txt,.md"
                              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                              className="input-field py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-[#EBF6FC] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#1E75AD]"
                            />
                          </>
                        ) : (
                          <>
                            <label className="label-field">Lien (PDF Drive, Overleaf, GitHub...) <span className="text-red-600">*</span></label>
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
                              <div className="font-bold text-[#21385C]">
                                {DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type}
                              </div>
                              <Badge variant="navy" className="mt-1">
                                Version v{doc.version_number}
                              </Badge>
                            </td>
                            <td className="p-3 align-top">
                              <div className="font-semibold text-[#1E2D44]">{doc.title}</div>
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
                                <div className="mt-1.5 rounded border border-[#BFE4F7] bg-white px-2.5 py-1.5 text-[11px] text-[#1E2D44]">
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
                                ) : safeExternalHref(doc.file_url) ? (
                                  <a
                                    href={safeExternalHref(doc.file_url)!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#1E75AD] hover:bg-blue-50"
                                  >
                                    Ouvrir <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Lien invalide</span>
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

            {/* SUB-TAB 3: DEFENSE SCHEDULE & OFFICIAL RESULTS */}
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
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#3D4D6B]">
                            <Calendar className="h-3.5 w-3.5 text-[#1E75AD]" /> Date &amp; Horaire
                          </div>
                          <div className="mt-1.5 text-sm font-bold text-[#21385C]">
                            {data.defense_schedule.date}
                          </div>
                          <div className="text-slate-600">
                            {data.defense_schedule.start_time} – {data.defense_schedule.end_time}
                          </div>
                        </div>
                        <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs">
                          <div className="text-[11px] font-bold uppercase text-[#3D4D6B]">
                            Salle de soutenance
                          </div>
                          <div className="mt-1.5 text-sm font-bold text-[#21385C]">
                            {data.defense_schedule.room_name}
                          </div>
                          <div className="text-slate-600">{data.defense_schedule.room_building}</div>
                        </div>
                        <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3.5 text-xs">
                          <div className="text-[11px] font-bold uppercase text-[#3D4D6B]">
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
                                <td className="p-2.5 font-bold text-[#21385C]">{jm.professor_name}</td>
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
                          <div className="mt-1 text-3xl font-extrabold text-[#1E2D44]">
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
                                <span className="font-bold text-[#21385C]">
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

      {/* Modals & Printable PV (extracted to workspace/WorkspaceModals.tsx) */}
      <WorkspaceModals
        data={data}
        proj={proj}
        editingMs={editingMs}
        editingMsError={editingMsError}
        savingMs={savingMs}
        onChangeEditingMs={setEditingMs}
        onDismissEditingMsError={() => setEditingMsError(null)}
        onSaveMilestone={handleSaveMilestone}
        revisionMs={revisionMs}
        revisionMsError={revisionMsError}
        revisionProgress={revisionProgress}
        revisionStatus={revisionStatus}
        revisionText={revisionText}
        savingRevisionMs={savingRevisionMs}
        onCloseRevisionMs={() => { setRevisionMs(null); setRevisionMsError(null); }}
        onDismissRevisionMsError={() => setRevisionMsError(null)}
        onChangeRevisionProgress={setRevisionProgress}
        onChangeRevisionStatus={setRevisionStatus}
        onChangeRevisionText={setRevisionText}
        onSaveRevisionMs={handleRequestRevisionMs}
        reviewDocTarget={reviewDocTarget}
        reviewDocError={reviewDocError}
        reviewDocFeedback={reviewDocFeedback}
        reviewingDoc={reviewingDoc}
        onCloseReviewDoc={() => { setReviewDocTarget(null); setReviewDocError(null); }}
        onDismissReviewDocError={() => setReviewDocError(null)}
        onChangeReviewDocFeedback={setReviewDocFeedback}
        onReviewDoc={handleReviewDoc}
        showPvModal={showPvModal}
        onClosePvModal={() => setShowPvModal(false)}
        stageModalMs={stageModalMs}
        stageError={stageError}
        stageTitle={stageTitle}
        stageDesc={stageDesc}
        stageDueDate={stageDueDate}
        savingStage={savingStage}
        onCloseStageModal={() => { setStageModalMs(null); setStageError(null); }}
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
    </div>
  );
};
