import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Layers,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal, ScoreBar, Spinner, statusBadgeVariant } from '../components/ui';
import { t } from '../i18n/fr';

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

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [subTab, setSubTab] = useState<'overview' | 'tasks' | 'documents' | 'comments' | 'defense'>('overview');

  // Document upload form
  const [docType, setDocType] = useState('REQUIREMENTS');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [reviewDocTarget, setReviewDocTarget] = useState<any | null>(null);
  const [reviewDocFeedback, setReviewDocFeedback] = useState('');

  // Task creation form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDue, setTaskDue] = useState('');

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
  const [revisionMs, setRevisionMs] = useState<any | null>(null);
  const [revisionText, setRevisionText] = useState('');

  const backPath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'PROFESSOR' ? '/professor' : '/student';

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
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
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleSaveMilestone = async () => {
    if (!editingMs || !data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/milestones/${editingMs.milestone.id}`, {
        status: editingMs.status,
        progress_pct: Number(editingMs.progress),
        deliverable_link: editingMs.link.trim() || undefined,
        student_note: editingMs.note.trim() || undefined,
      });
      setEditingMs(null);
      setBanner({ type: 'success', message: 'Jalon mis à jour avec succès.' });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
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
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleRequestRevisionMs = async () => {
    if (!revisionMs || !data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/milestones/${revisionMs.id}`, {
        status: 'REVISION_REQUESTED',
        professor_feedback: revisionText.trim() || 'Veuillez apporter les corrections demandées.',
      });
      setRevisionMs(null);
      setRevisionText('');
      setBanner({ type: 'info', message: 'Étape renvoyée en révision avec remarque.' });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project) return;
    setUploadingDoc(true);
    try {
      const res = await api.post(`/projects/${data.project.id}/documents`, {
        doc_type: docType,
        title: docTitle,
        file_url: docUrl,
        notes: docNotes,
      });
      setDocTitle('');
      setDocUrl('');
      setDocNotes('');
      setBanner({
        type: 'success',
        message: `Document enregistré en version v${res.data.version_number} !`,
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleReviewDoc = async (status: 'APPROVED' | 'REVISION_REQUESTED') => {
    if (!reviewDocTarget || !data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/documents/${reviewDocTarget.id}/review`, {
        status,
        supervisor_feedback: reviewDocFeedback,
      });
      setReviewDocTarget(null);
      setReviewDocFeedback('');
      setBanner({ type: 'success', message: 'Évaluation du document enregistrée.' });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project || taskTitle.trim().length < 3) return;
    try {
      await api.post(`/projects/${data.project.id}/tasks`, {
        title: taskTitle.trim(),
        assignee_name: taskAssignee.trim(),
        due_date: taskDue || undefined,
      });
      setTaskTitle('');
      setTaskAssignee('');
      setTaskDue('');
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleMoveTask = async (taskId: number, status: 'TODO' | 'IN_PROGRESS' | 'DONE') => {
    if (!data?.project) return;
    try {
      await api.patch(`/projects/${data.project.id}/tasks/${taskId}`, { status });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', message: extractErrorMessage(err) });
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!data?.project) return;
    try {
      await api.delete(`/projects/${data.project.id}/tasks/${taskId}`);
      await loadWorkspace();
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
      await loadWorkspace();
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
            <div className="hidden sm:block">
              <div className="text-sm font-bold tracking-wide text-white">
                {t.appName} — PROJECT WORKSPACE
              </div>
              <div className="text-[11px] text-slate-300">
                Espace projet centralisé adapté à votre rôle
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
          <AlertBanner type={banner.type} message={banner.message} onDismiss={() => setBanner(null)} />
        )}

        {loading ? (
          <Spinner label="Chargement de l'espace de travail du projet..." />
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
            {/* Centered Official Title + Quick Role Actions */}
            <div className="text-center">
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
            <div className="rounded-[4px] border border-[#D8DEE6] bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-[#374A67]">
                  Cycle de vie du projet — Étape actuelle :{' '}
                  <span className="text-[#0D6EFD]">{data.lifecycle.current_label}</span>
                </div>
                {perms.can_toggle_defense_eligible && proj.supervisor_id && (
                  <Button size="sm" variant="secondary" onClick={handleToggleDefenseEligible}>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {proj.defense_eligible ? 'Retirer autorisation soutenance' : 'Autoriser pour soutenance'}
                  </Button>
                )}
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
                    <div className="mb-4">
                      <ScoreBar
                        label="Progression globale du mémoire & projet"
                        value={proj.overall_progress_pct ?? 0}
                      />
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
                                  onClick={() =>
                                    setEditingMs({
                                      milestone: m,
                                      progress: m.progress_pct,
                                      status: m.status === 'NOT_STARTED' ? 'IN_PROGRESS' : m.status,
                                      link: m.deliverable_link || '',
                                      note: m.student_note || '',
                                    })
                                  }
                                >
                                  Mettre à jour (%)
                                </Button>
                              )}
                              {m.status !== 'APPROVED' && perms.can_review_milestones && (
                                <div className="flex gap-1.5">
                                  <Button size="sm" onClick={() => handleApproveMilestone(m.id)}>
                                    Valider
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setRevisionMs(m);
                                      setRevisionText(m.professor_feedback || '');
                                    }}
                                  >
                                    Révision
                                  </Button>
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
                        <Button type="submit" className="w-full">
                          <Plus className="h-3.5 w-3.5" /> Ajouter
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
                                      onClick={() => handleDeleteTask(tk.id)}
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
                    title="Déposer un document / livrable (Versionnement automatique v1, v2...)"
                    subtitle="Chaque nouveau dépôt pour un même type de document incrémente automatiquement le numéro de version."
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
                        <label className="label-field">Lien (PDF Drive, Overleaf, GitHub...) *</label>
                        <input
                          required
                          minLength={4}
                          value={docUrl}
                          onChange={(e) => setDocUrl(e.target.value)}
                          placeholder="https://..."
                          className="input-field"
                        />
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
                              <Badge variant={statusBadgeVariant(doc.status)}>
                                {t.milestoneStatus[doc.status] || doc.status}
                              </Badge>
                              {doc.supervisor_feedback && (
                                <div className="mt-1.5 rounded border border-[#B6D4FE] bg-white px-2.5 py-1.5 text-[11px] text-[#223247]">
                                  <strong>Encadrant :</strong> {doc.supervisor_feedback}
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-right align-top whitespace-nowrap">
                              <div className="flex justify-end gap-1.5">
                                <a
                                  href={doc.file_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-[4px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0D6EFD] hover:bg-blue-50"
                                >
                                  Ouvrir <ExternalLink className="h-3 w-3" />
                                </a>
                                {perms.can_review_documents && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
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
              <Card
                title="Fil de discussion & remarques du projet"
                subtitle="Échanges centralisés entre les membres du groupe, l'encadrant, le jury et l'administration."
              >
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

            {/* SUB-TAB 5: DEFENSE SCHEDULE (OR-TOOLS) & OFFICIAL RESULTS */}
            {subTab === 'defense' && (
              <div className="space-y-5">
                <Card
                  title="Planning officiel de soutenance & Commission de Jury (OR-Tools CP-SAT)"
                  subtitle="Date, horaire, salle et membres du jury affectés automatiquement sans conflit."
                >
                  {!data.defense_schedule ? (
                    <EmptyState
                      title="Soutenance non encore planifiée"
                      description="Une fois le projet autorisé et le solveur OR-Tools exécuté par l'administration, la date, la salle et le jury apparaîtront ici automatiquement."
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
                          <div className="text-slate-600">Validé sans conflit (OR-Tools)</div>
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

      {/* Student Milestone Edit Modal */}
      <Modal
        open={Boolean(editingMs)}
        title={`Mettre à jour — ${editingMs?.milestone?.title || ''}`}
        onClose={() => setEditingMs(null)}
      >
        {editingMs && (
          <div className="space-y-4">
            <div>
              <label className="label-field">Avancement : {editingMs.progress}%</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={editingMs.progress}
                onChange={(e) => setEditingMs({ ...editingMs, progress: Number(e.target.value) })}
                className="w-full accent-[#0D6EFD]"
              />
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
              <Button variant="secondary" onClick={() => setEditingMs(null)}>
                Annuler
              </Button>
              <Button onClick={handleSaveMilestone}>Enregistrer</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Supervisor Revision Modal */}
      <Modal
        open={Boolean(revisionMs)}
        title={`Demander une révision — ${revisionMs?.title || ''}`}
        onClose={() => setRevisionMs(null)}
      >
        <div className="space-y-4">
          <textarea
            rows={4}
            value={revisionText}
            onChange={(e) => setRevisionText(e.target.value)}
            placeholder="Précisez les corrections attendues par les étudiants..."
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevisionMs(null)}>
              Annuler
            </Button>
            <Button onClick={handleRequestRevisionMs}>Renvoyer en révision</Button>
          </div>
        </div>
      </Modal>

      {/* Supervisor Document Review Modal */}
      <Modal
        open={Boolean(reviewDocTarget)}
        title={`Évaluer le livrable — ${reviewDocTarget?.title || ''} (v${reviewDocTarget?.version_number || ''})`}
        onClose={() => setReviewDocTarget(null)}
      >
        <div className="space-y-4">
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
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => handleReviewDoc('REVISION_REQUESTED')}>
              Demander révision
            </Button>
            <Button onClick={() => handleReviewDoc('APPROVED')}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Approuver ce livrable
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
