import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Lock, Pencil, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { PhaseDeadlineBanner, PfeCalendarData } from '../../../components/CampaignCalendarCard';
import { t } from '../../../i18n/fr';
import { ProjectAnalysis, ProjectItem, ProjectTopicItem } from '../../../types';

interface Props {
  projects: ProjectItem[];
  teamState: any;
  pfeCalendar: PfeCalendarData | null;
  topicPhaseClosed: boolean;
  hasActiveProject: boolean;
  baseTopic: ProjectTopicItem | null;
  requestBaseProfDirectly: boolean;
  baseProfMessage: string;
  title: string;
  description: string;
  domain: string;
  subdomain: string;
  skillsText: string;
  techText: string;
  researchText: string;
  projectType: 'INDIVIDUAL' | 'TEAM';
  teamMembersText: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  analysis: ProjectAnalysis | null;
  analyzing: boolean;
  submittingProject: boolean;
  onTitleChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onDomainChange: (v: string) => void;
  onSubdomainChange: (v: string) => void;
  onSkillsTextChange: (v: string) => void;
  onTechTextChange: (v: string) => void;
  onResearchTextChange: (v: string) => void;
  onProjectTypeChange: (v: 'INDIVIDUAL' | 'TEAM') => void;
  onTeamMembersTextChange: (v: string) => void;
  onVisibilityChange: (v: 'PRIVATE' | 'PUBLIC') => void;
  onAnalyze: () => void;
  onCreateProject: (e: React.FormEvent) => void;
  onDetachBaseTopic: () => void;
  onRequestBaseProfChange: (v: boolean) => void;
  onBaseProfMessageChange: (v: string) => void;
  onFillMedical: () => void;
  onFillTrustworthyAi: () => void;
  onEditProject: (p: ProjectItem) => void;
  onNavigate: (tab: string) => void;
}

export const ProjectsTab: React.FC<Props> = ({
  projects, teamState, pfeCalendar, topicPhaseClosed, hasActiveProject,
  baseTopic, requestBaseProfDirectly, baseProfMessage,
  title, description, domain, subdomain, skillsText, techText, researchText,
  projectType, teamMembersText, visibility, analysis, analyzing, submittingProject,
  onTitleChange, onDescriptionChange, onDomainChange, onSubdomainChange,
  onSkillsTextChange, onTechTextChange, onResearchTextChange,
  onProjectTypeChange, onTeamMembersTextChange, onVisibilityChange,
  onAnalyze, onCreateProject, onDetachBaseTopic, onRequestBaseProfChange,
  onBaseProfMessageChange, onFillMedical, onFillTrustworthyAi, onEditProject, onNavigate,
}) => {
  const navigate = useNavigate();
  return (
    <div className="space-y-5">
      <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="project_selection" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card
            title="Soumettre mon projet PFE"
            actions={
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" type="button" onClick={onFillMedical}>Exemple IA</Button>
                <Button size="sm" variant="secondary" type="button" onClick={onFillTrustworthyAi}>Exemple Trustworthy AI</Button>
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
                  <Button size="sm" onClick={() => onNavigate('find-supervisor')}>Voir le Matching IA</Button>
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('team')}>Gérer mon groupe</Button>
                </div>
              </div>
            ) : topicPhaseClosed ? (
              <div className="space-y-3 rounded-[4px] border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/70 p-4 text-xs text-amber-950">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Lock className="h-4 w-4 text-amber-700" />
                  Phase de dépôt / choix de sujet clôturée
                </div>
                <p>La période de sélection des sujets est terminée. Si votre groupe et son sujet ont été validés, ils apparaîtront dès leur importation.</p>
              </div>
            ) : (
              <form onSubmit={onCreateProject} className="space-y-4">
                {teamState?.in_team && (
                  <div className="rounded border border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A5F]">
                    <strong>Projet de groupe automatique :</strong> ce projet sera partagé avec tous les membres de votre groupe{' '}
                    <strong>« {teamState.team.name} »</strong> ({teamState.team.members.map((m: any) => m.full_name).join(', ')}).
                  </div>
                )}
                <div>
                  <label className="label-field">Titre du projet *</label>
                  <input required minLength={5} value={title} onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Ex. Classification d'images médicales par réseaux CNN et IA explicable"
                    className="input-field" />
                </div>
                <div>
                  <label className="label-field">Description détaillée (Français ou Anglais) *</label>
                  <textarea required minLength={15} rows={4} value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="Décrivez le contexte, les objectifs techniques, les méthodes ou technologies envisagées..."
                    className="input-field" />
                  <div className="mt-2 flex justify-end">
                    <Button type="button" size="sm" variant="secondary" disabled={analyzing} onClick={onAnalyze}>
                      <Sparkles className="h-3.5 w-3.5 text-[#0D6EFD]" />
                      {analyzing ? 'Analyse...' : 'Analyser avec l\u2019IA'}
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
                      <div><strong>Sous-domaine détecté :</strong> {analysis.subdomain}</div>
                    )}
                    {Object.keys(analysis.evidence).length > 0 && (
                      <div className="text-[11px] text-slate-600">
                        <strong>Preuves textuelles :</strong>{' '}
                        {Object.entries(analysis.evidence).slice(0, 8).map(([k, v]) => `${k} (« ${v} »)`).join(' · ')}
                      </div>
                    )}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Domaine principal</label>
                    <input value={domain} onChange={(e) => onDomainChange(e.target.value)}
                      placeholder="Ex. Intelligence Artificielle" className="input-field" />
                  </div>
                  <div>
                    <label className="label-field">Sous-domaine</label>
                    <input value={subdomain} onChange={(e) => onSubdomainChange(e.target.value)}
                      placeholder="Ex. Vision par Ordinateur" className="input-field" />
                  </div>
                </div>
                <div>
                  <label className="label-field">Compétences techniques (séparées par des virgules)</label>
                  <input value={skillsText} onChange={(e) => onSkillsTextChange(e.target.value)}
                    placeholder="Ex. Deep Learning, CNN, Computer Vision, Explainable AI" className="input-field" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Technologies / Langages préférés</label>
                    <input value={techText} onChange={(e) => onTechTextChange(e.target.value)}
                      placeholder="Ex. Python, PyTorch, OpenCV" className="input-field" />
                  </div>
                  <div>
                    <label className="label-field">Axes de recherche</label>
                    <input value={researchText} onChange={(e) => onResearchTextChange(e.target.value)}
                      placeholder="Ex. Medical AI, Explainable Machine Learning" className="input-field" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Type de projet</label>
                    <select value={projectType} onChange={(e) => onProjectTypeChange(e.target.value as 'INDIVIDUAL' | 'TEAM')} className="input-field">
                      <option value="INDIVIDUAL">Individuel (Monôme)</option>
                      <option value="TEAM">En équipe (Binôme / Trinôme)</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Visibilité auprès des enseignants</label>
                    <select value={visibility} onChange={(e) => onVisibilityChange(e.target.value as 'PRIVATE' | 'PUBLIC')} className="input-field">
                      <option value="PUBLIC">Public (permet aux enseignants de découvrir mon idée)</option>
                      <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
                    </select>
                  </div>
                </div>
                {projectType === 'TEAM' && (
                  <div className="rounded border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] p-3">
                    <label className="label-field">Membres du groupe / Coéquipiers (noms séparés par des virgules)</label>
                    <input value={teamMembersText} onChange={(e) => onTeamMembersTextChange(e.target.value)}
                      placeholder="Ex. Yasmine Amrani, Rayan Saidi" className="input-field" />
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
                          Vous pouvez personnaliser le sujet puis envoyer votre demande directement à cet enseignant.
                        </div>
                      </div>
                      <button type="button" onClick={onDetachBaseTopic}
                        className="text-[11px] font-medium text-slate-500 hover:text-[#2C4B7C]">
                        Détacher
                      </button>
                    </div>
                    {baseTopic.professor_remaining_capacity > 0 ? (
                      <>
                        <label className="flex items-center gap-2 font-medium text-[#2C4B7C] cursor-pointer">
                          <input type="checkbox" checked={requestBaseProfDirectly}
                            onChange={(e) => onRequestBaseProfChange(e.target.checked)}
                            className="h-4 w-4 accent-[#0D6EFD]" />
                          Envoyer automatiquement la demande d&apos;encadrement à {baseTopic.professor_name}
                        </label>
                        {requestBaseProfDirectly && (
                          <textarea rows={2} value={baseProfMessage}
                            onChange={(e) => onBaseProfMessageChange(e.target.value)}
                            placeholder={`Message pour ${baseTopic.professor_name} (facultatif)...`}
                            className="input-field text-xs" />
                        )}
                      </>
                    ) : (
                      <div className="text-red-700 font-medium">
                        Cet enseignant n&apos;a plus de capacité libre — utilisez le matching IA après enregistrement.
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
                      {p.domain} {p.subdomain ? `· ${p.subdomain}` : ''} · {p.visibility === 'PUBLIC' ? 'Public' : 'Privé'}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {[...p.extracted_skills, ...p.preferred_technologies].slice(0, 7).map((sk) => (
                        <Badge key={sk} variant="neutral">{sk}</Badge>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                      <span className="text-xs text-slate-600">
                        {p.supervisor_name ? `Encadrant : ${p.supervisor_name}` : 'Sans encadrant'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {p.status !== 'ARCHIVED' && (
                          <Button size="sm" variant="secondary" onClick={() => onEditProject(p)}>
                            <Pencil className="h-3.5 w-3.5" /> Modifier
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => navigate(`/projects/${p.id}`)}>
                          <ExternalLink className="h-3.5 w-3.5" /> Espace projet
                        </Button>
                        {!p.supervisor_id && (
                          <Button size="sm" onClick={() => onNavigate('find-supervisor')}>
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
  );
};
