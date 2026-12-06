import React from 'react';
import { BookPlus, ChevronDown, ChevronRight, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import { PfeCalendarData, PhaseDeadlineBanner } from '../../../components/CampaignCalendarCard';
import { ProjectTopicItem } from '../../../types';

export interface ProfessorTopicsTabProps {
  pfeCalendar: PfeCalendarData | null;
  topics: ProjectTopicItem[];
  filteredTopics: ProjectTopicItem[];
  showCreateTopicForm: boolean;
  suggestingTopic: boolean;
  creatingTopic: boolean;
  showAdvancedTopicFields: boolean;
  topicTitle: string;
  topicCode: string;
  topicDesc: string;
  topicDomain: string;
  topicDifficulty: string;
  topicSkills: string;
  topicTech: string;
  topicMinTeam: number;
  topicMaxTeam: number;
  topicCapacity: number;
  topicProblem: string;
  topicSecondaryDomains: string;
  topicProfile: string;
  topicPrefSkills: string;
  topicKeywords: string;
  topicDeliverables: string;
  topicObj: string;
  topicSearch: string;
  topicStatusFilter: 'ALL' | 'OPEN' | 'FILLED' | 'CLOSED';
  onToggleCreateForm: (open?: boolean) => void;
  onSuggestMetadata: () => void;
  onCreateTopic: (e: React.FormEvent) => void;
  onToggleAdvancedFields: () => void;
  onChangeTopicTitle: (v: string) => void;
  onChangeTopicCode: (v: string) => void;
  onChangeTopicDesc: (v: string) => void;
  onChangeTopicDomain: (v: string) => void;
  onChangeTopicDifficulty: (v: string) => void;
  onChangeTopicSkills: (v: string) => void;
  onChangeTopicTech: (v: string) => void;
  onChangeTopicMinTeam: (v: number) => void;
  onChangeTopicMaxTeam: (v: number) => void;
  onChangeTopicCapacity: (v: number) => void;
  onChangeTopicProblem: (v: string) => void;
  onChangeTopicSecondaryDomains: (v: string) => void;
  onChangeTopicProfile: (v: string) => void;
  onChangeTopicPrefSkills: (v: string) => void;
  onChangeTopicKeywords: (v: string) => void;
  onChangeTopicDeliverables: (v: string) => void;
  onChangeTopicObj: (v: string) => void;
  onChangeTopicSearch: (v: string) => void;
  onChangeTopicStatusFilter: (v: 'ALL' | 'OPEN' | 'FILLED' | 'CLOSED') => void;
  onOpenEditTopic: (tp: ProjectTopicItem) => void;
  onRequestDeleteTopic: (tp: ProjectTopicItem) => void;
}

export const ProfessorTopicsTab: React.FC<ProfessorTopicsTabProps> = ({
  pfeCalendar,
  topics,
  filteredTopics,
  showCreateTopicForm,
  suggestingTopic,
  creatingTopic,
  showAdvancedTopicFields,
  topicTitle,
  topicCode,
  topicDesc,
  topicDomain,
  topicDifficulty,
  topicSkills,
  topicTech,
  topicMinTeam,
  topicMaxTeam,
  topicCapacity,
  topicProblem,
  topicSecondaryDomains,
  topicProfile,
  topicPrefSkills,
  topicKeywords,
  topicDeliverables,
  topicObj,
  topicSearch,
  topicStatusFilter,
  onToggleCreateForm,
  onSuggestMetadata,
  onCreateTopic,
  onToggleAdvancedFields,
  onChangeTopicTitle,
  onChangeTopicCode,
  onChangeTopicDesc,
  onChangeTopicDomain,
  onChangeTopicDifficulty,
  onChangeTopicSkills,
  onChangeTopicTech,
  onChangeTopicMinTeam,
  onChangeTopicMaxTeam,
  onChangeTopicCapacity,
  onChangeTopicProblem,
  onChangeTopicSecondaryDomains,
  onChangeTopicProfile,
  onChangeTopicPrefSkills,
  onChangeTopicKeywords,
  onChangeTopicDeliverables,
  onChangeTopicObj,
  onChangeTopicSearch,
  onChangeTopicStatusFilter,
  onOpenEditTopic,
  onRequestDeleteTopic,
}) => (
  <div className="space-y-4">
    <PhaseDeadlineBanner calendar={pfeCalendar} phaseKey="topic_publication" />

    {showCreateTopicForm && (
      <Card
        title="Publier un nouveau sujet PFE"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={suggestingTopic}
              onClick={onSuggestMetadata}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {suggestingTopic ? 'Analyse IA...' : 'Suggérer par IA'}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onToggleCreateForm(false)}>
              <X className="h-3.5 w-3.5" /> Fermer
            </Button>
          </div>
        }
      >
        <form onSubmit={onCreateTopic} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label-field">Titre du sujet <span className="text-red-600">*</span></label>
              <input
                required
                minLength={5}
                value={topicTitle}
                onChange={(e) => onChangeTopicTitle(e.target.value)}
                placeholder="Ex: Optimisation hybride par métaheuristiques et ML"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Code sujet (optionnel)</label>
              <input
                value={topicCode}
                onChange={(e) => onChangeTopicCode(e.target.value)}
                placeholder="PFE-2026-111"
                maxLength={48}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-field">Description <span className="text-red-600">*</span></label>
            <textarea
              required
              minLength={15}
              rows={3}
              value={topicDesc}
              onChange={(e) => onChangeTopicDesc(e.target.value)}
              placeholder="Décrivez le contexte et le périmètre du projet. L'IA peut pré-remplir les compétences et mots-clés."
              className="input-field"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Domaine principal <span className="text-red-600">*</span></label>
              <input
                required
                value={topicDomain}
                onChange={(e) => onChangeTopicDomain(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Niveau de difficulté</label>
              <select
                value={topicDifficulty}
                onChange={(e) => onChangeTopicDifficulty(e.target.value)}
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
                onChange={(e) => onChangeTopicSkills(e.target.value)}
                placeholder="Auto-détectées si vide"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Technologies requises (virgules)</label>
              <input
                value={topicTech}
                onChange={(e) => onChangeTopicTech(e.target.value)}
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
                  onChangeTopicMinTeam(nextMin);
                  if (topicMaxTeam < nextMin) onChangeTopicMaxTeam(nextMin);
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
                onChange={(e) => onChangeTopicMaxTeam(Number(e.target.value))}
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
                onChange={(e) => onChangeTopicCapacity(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAdvancedFields}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#1E75AD] hover:underline"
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
                  onChange={(e) => onChangeTopicProblem(e.target.value)}
                  placeholder="Ex: Étudier comment les techniques hybrides améliorent la convergence..."
                  className="input-field bg-white"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Domaines secondaires (virgules)</label>
                  <input
                    value={topicSecondaryDomains}
                    onChange={(e) => onChangeTopicSecondaryDomains(e.target.value)}
                    placeholder="Cybersécurité, Cloud Computing"
                    className="input-field bg-white"
                  />
                </div>
                <div>
                  <label className="label-field">Profil / Filière cible</label>
                  <input
                    value={topicProfile}
                    onChange={(e) => onChangeTopicProfile(e.target.value)}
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
                    onChange={(e) => onChangeTopicPrefSkills(e.target.value)}
                    placeholder="Docker, Quantum Computing"
                    className="input-field bg-white"
                  />
                </div>
                <div>
                  <label className="label-field">Mots-clés (virgules)</label>
                  <input
                    value={topicKeywords}
                    onChange={(e) => onChangeTopicKeywords(e.target.value)}
                    placeholder="Metaheuristics, Hybrid Optimization"
                    className="input-field bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="label-field">Livrables attendus (virgules)</label>
                <input
                  value={topicDeliverables}
                  onChange={(e) => onChangeTopicDeliverables(e.target.value)}
                  placeholder="État de l'art, Prototype, Évaluation expérimentale, Mémoire"
                  className="input-field bg-white"
                />
              </div>
              <div>
                <label className="label-field">Objectifs attendus</label>
                <input
                  value={topicObj}
                  onChange={(e) => onChangeTopicObj(e.target.value)}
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
    )}

    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 min-w-0">
        <input
          value={topicSearch}
          onChange={(e) => onChangeTopicSearch(e.target.value)}
          placeholder="Rechercher dans mes sujets (code, titre, domaine)..."
          className="input-field w-full sm:max-w-md text-xs"
        />
        <select
          aria-label="Filtrer par statut de sujet"
          value={topicStatusFilter}
          onChange={(e) =>
            onChangeTopicStatusFilter(e.target.value as 'ALL' | 'OPEN' | 'FILLED' | 'CLOSED')
          }
          className="input-field w-full sm:w-auto sm:min-w-[160px] text-xs"
        >
          <option value="ALL">Tous les statuts ({topics.length})</option>
          <option value="OPEN">Ouverts ({topics.filter((t) => t.status === 'OPEN').length})</option>
          <option value="FILLED">Pourvus ({topics.filter((t) => t.status === 'FILLED').length})</option>
          <option value="CLOSED">Clôturés ({topics.filter((t) => t.status === 'CLOSED').length})</option>
        </select>
      </div>
      <Button
        size="sm"
        variant={showCreateTopicForm ? 'secondary' : 'primary'}
        className="w-full sm:w-auto justify-center"
        onClick={() => onToggleCreateForm()}
      >
        {showCreateTopicForm ? (
          <>
            <X className="h-3.5 w-3.5" /> Fermer le formulaire
          </>
        ) : (
          <>
            <BookPlus className="h-3.5 w-3.5" /> Publier un sujet
          </>
        )}
      </Button>
    </div>

    <Card title={`Mes sujets publiés (${filteredTopics.length})`}>
      {topics.length === 0 ? (
        <EmptyState
          title="Aucun sujet publié"
          description="Cliquez sur « Publier un sujet » pour proposer un sujet PFE aux étudiants."
          action={
            <Button size="sm" onClick={() => onToggleCreateForm(true)}>
              <BookPlus className="h-3.5 w-3.5" /> Publier un sujet
            </Button>
          }
        />
      ) : filteredTopics.length === 0 ? (
        <EmptyState
          title="Aucun sujet trouvé"
          description="Aucun de vos sujets ne correspond aux critères de recherche."
        />
      ) : (
        <div className="space-y-3">
          {filteredTopics.map((tp) => {
            const teamLabel =
              tp.min_team_size !== undefined && tp.max_team_size !== undefined
                ? tp.min_team_size === tp.max_team_size
                  ? `${tp.min_team_size} étudiant${tp.min_team_size > 1 ? 's' : ''}`
                  : `${tp.min_team_size}–${tp.max_team_size} étudiants`
                : null;
            return (
              <div key={tp.id} className="rounded-[6px] border border-[#D8DEE6] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      {tp.code && (
                        <span className="inline-block rounded bg-[#EBF6FC] border border-[#B6D4FE] px-2 py-0.5 font-mono text-[11px] font-bold text-[#21385C]">
                          {tp.code}
                        </span>
                      )}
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
                      <span className="text-[11px] text-slate-500">
                        {tp.domain}
                        {teamLabel ? ` · Équipe : ${teamLabel}` : ''}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#1E2D44] leading-snug">{tp.title}</h4>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => onOpenEditTopic(tp)}>
                      <Pencil className="h-3 w-3" /> Modifier
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onRequestDeleteTopic(tp)}
                      aria-label="Supprimer le sujet"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
                {tp.problem_statement && tp.problem_statement !== tp.description && (
                  <p className="text-[11px] font-medium text-[#3D4D6B]">
                    Problématique : {tp.problem_statement}
                  </p>
                )}
                <p className="text-xs text-slate-600">{tp.description}</p>
                {(tp.required_skills.length > 0 || tp.required_technologies.length > 0) && (
                  <div className="text-[11px] text-slate-500">
                    <strong>Compétences :</strong>{' '}
                    {[...tp.required_skills, ...tp.required_technologies].join(' · ')}
                  </div>
                )}
                {(tp.expected_deliverables || []).length > 0 && (
                  <div className="text-[11px] text-slate-500">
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
);
