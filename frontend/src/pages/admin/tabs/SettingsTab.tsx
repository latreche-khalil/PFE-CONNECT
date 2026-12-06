import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ListChecks,
  Lock,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../../api/client';
import { Badge, Button, Card } from '../../../components/ui';
import { CampaignPhasesState } from '../../../types';
import {
  formatDateRangeFr,
  getPhaseStatusBadge,
  PfeCalendarPhase,
} from '../../../components/CampaignCalendarCard';

const CORE_PHASE_KEYS = new Set([
  'team_formation',
  'topic_publication',
  'project_selection',
  'execution_tracking',
  'final_submission',
  'defenses',
]);

type SettingsSection = 'academic' | 'calendar' | 'stages' | 'phases';

interface StageTemplateDraft {
  order_index: number;
  code: string;
  title: string;
  description: string;
  default_offset_days: number;
  is_required: boolean;
}

interface Props {
  acadYear: string;
  deptName: string;
  specsText: string;
  minGroupSize: number;
  maxGroupSize: number;
  maxProjPerSup: number;
  juryCompText: string;
  defenseDuration: number;
  sameSpecTeam: boolean;
  supOnlyProgress: boolean;
  adminReadonlyPed: boolean;
  auditGrades: boolean;
  savingSettings: boolean;
  campaignPhases: CampaignPhasesState;
  savingPhases: boolean;
  calendarLevel: 'M2' | 'L3';
  calendarPhases: PfeCalendarPhase[];
  enforceDeadlines: boolean;
  savingCalendar: boolean;
  rubricCriteria: { key: string; label: string; weight: number }[];
  onAcadYearChange: (v: string) => void;
  onDeptNameChange: (v: string) => void;
  onSpecsTextChange: (v: string) => void;
  onMinGroupSizeChange: (v: number) => void;
  onMaxGroupSizeChange: (v: number) => void;
  onMaxProjPerSupChange: (v: number) => void;
  onJuryCompTextChange: (v: string) => void;
  onDefenseDurationChange: (v: number) => void;
  onSameSpecTeamChange: (v: boolean) => void;
  onSupOnlyProgressChange: (v: boolean) => void;
  onAdminReadonlyPedChange: (v: boolean) => void;
  onAuditGradesChange: (v: boolean) => void;
  onSaveSettings: (e: React.FormEvent) => void;
  onSavePhases: (phases: CampaignPhasesState) => void;
  onCalendarLevelChange: (lvl: 'M2' | 'L3') => void;
  onCalendarPhaseChange: (phases: PfeCalendarPhase[]) => void;
  onEnforceDeadlinesChange: (v: boolean) => void;
  onSaveCalendar: (e: React.FormEvent) => void;
  onNavigate: (tab: string) => void;
}

export const SettingsTab: React.FC<Props> = ({
  acadYear, deptName, specsText, minGroupSize, maxGroupSize, maxProjPerSup,
  juryCompText, defenseDuration, sameSpecTeam, supOnlyProgress, adminReadonlyPed,
  auditGrades, savingSettings, campaignPhases, savingPhases, calendarLevel,
  calendarPhases, enforceDeadlines, savingCalendar, rubricCriteria,
  onAcadYearChange, onDeptNameChange, onSpecsTextChange, onMinGroupSizeChange,
  onMaxGroupSizeChange, onMaxProjPerSupChange, onJuryCompTextChange,
  onDefenseDurationChange, onSameSpecTeamChange, onSupOnlyProgressChange,
  onAdminReadonlyPedChange, onAuditGradesChange, onSaveSettings, onSavePhases,
  onCalendarLevelChange, onCalendarPhaseChange, onEnforceDeadlinesChange,
  onSaveCalendar, onNavigate,
}) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('academic');
  const [newSpecInput, setNewSpecInput] = useState('');
  const [defaultStages, setDefaultStages] = useState<StageTemplateDraft[]>([]);
  const [savingStages, setSavingStages] = useState(false);
  const [stagesFeedback, setStagesFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    api
      .get('/academic-config/my-stages')
      .then((res) => {
        if (Array.isArray(res.data?.stages)) setDefaultStages(res.data.stages);
      })
      .catch(() => {});
  }, []);

  const handleMoveDefaultStage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= defaultStages.length) return;
    const copy = [...defaultStages];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setDefaultStages(copy.map((s, i) => ({ ...s, order_index: i + 1 })));
  };

  const handleSaveDefaultStages = async (e: React.FormEvent) => {
    e.preventDefault();
    if (defaultStages.length === 0) return;
    setSavingStages(true);
    setStagesFeedback(null);
    try {
      const payload = defaultStages.map((s, i) => ({
        order_index: i + 1,
        code: (s.code || `STAGE_${i + 1}`).trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_').slice(0, 48),
        title: s.title.trim(),
        description: (s.description || '').trim(),
        default_offset_days: Math.max(1, Number(s.default_offset_days || 15)),
        is_required: s.is_required !== false,
      }));
      await api.put('/academic-config/my-stages', payload);
      setDefaultStages(payload);
      setStagesFeedback({
        type: 'success',
        msg: 'Étapes par défaut enregistrées. Elles seront appliquées automatiquement à chaque nouveau projet (et personnalisables par l’encadrant).',
      });
    } catch (err) {
      setStagesFeedback({ type: 'error', msg: extractErrorMessage(err) });
    } finally {
      setSavingStages(false);
    }
  };

  const parsedSpecs = useMemo(
    () =>
      specsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [specsText]
  );

  const phaseItems = [
    {
      key: 'team_formation_open' as const,
      label: '1. Formation des groupes',
      desc: 'Autoriser la création des équipes et les invitations entre étudiants.',
    },
    {
      key: 'topic_selection_open' as const,
      label: '2. Choix / dépôt des sujets',
      desc: 'Autoriser la soumission de sujets et le choix sur la plateforme.',
    },
    {
      key: 'supervisor_selection_open' as const,
      label: "3. Choix de l'encadrant",
      desc: 'Autoriser les demandes et validations d’encadrement.',
    },
    {
      key: 'defense_scheduling_open' as const,
      label: '4. Dates & Jurys',
      desc: 'Autoriser la planification des soutenances et l’affectation des jurys.',
    },
    {
      key: 'grading_open' as const,
      label: '5. Saisie des notes',
      desc: 'Autoriser l’évaluation des jurys et la publication officielle des notes.',
    },
  ];

  const openPhasesCount = phaseItems.filter((item) => Boolean(campaignPhases[item.key])).length;

  const handleAddSpec = () => {
    const cleaned = newSpecInput.trim().replace(/,/g, ' ');
    if (!cleaned) return;
    const exists = parsedSpecs.some((sp) => sp.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      onSpecsTextChange([...parsedSpecs, cleaned].join(', '));
    }
    setNewSpecInput('');
  };

  const handleRemoveSpec = (target: string) => {
    const next = parsedSpecs.filter((sp) => sp !== target);
    onSpecsTextChange(next.join(', '));
  };

  const sectionTabs: {
    id: SettingsSection;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'academic',
      label: 'Règles académiques',
      badge: `${parsedSpecs.length} parcours`,
      icon: <SlidersHorizontal className="h-4 w-4" />,
    },
    {
      id: 'calendar',
      label: 'Calendrier PFE',
      badge: `${calendarPhases.length} phases`,
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      id: 'stages',
      label: 'Étapes PFE par défaut',
      badge: `${defaultStages.length}`,
      icon: <ListChecks className="h-4 w-4" />,
    },
    {
      id: 'phases',
      label: 'Phases actives',
      badge: `${openPhasesCount}/5`,
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Sub-Tabs Switcher */}
      <div className="flex flex-col gap-2.5 rounded-[6px] border border-[#D8DEE6] bg-white p-2.5 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="admin-subtabs"
          role="tablist"
          aria-label="Sections des paramètres académiques"
        >
          {sectionTabs.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSection(tab.id)}
                className={`admin-subtab-btn ${
                  isActive
                    ? 'bg-[#3D4D6B] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#3D4D6B] hover:bg-[#E2E8F0]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="shrink-0">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-100 pt-2.5 lg:border-0 lg:pt-0">
          <Button type="button" size="sm" variant="secondary" className="w-full sm:w-auto justify-center" onClick={() => onNavigate('evaluations')}>
            Grille d&apos;évaluation (100%)
          </Button>
        </div>
      </div>

      {/* Section 1: Règles académiques */}
      {activeSection === 'academic' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <Card title="Paramètres académiques du département">
              <form onSubmit={onSaveSettings} className="space-y-5">
                {/* Subsection 1: Identité & Parcours */}
                <div className="space-y-3 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                    1. Identité &amp; Parcours ouverts
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label-field">Année universitaire <span className="text-red-600">*</span></label>
                      <input
                        required
                        value={acadYear}
                        onChange={(e) => onAcadYearChange(e.target.value)}
                        placeholder="Ex. 2026/2027"
                        className="input-field bg-white"
                      />
                    </div>
                    <div>
                      <label className="label-field">Nom du département <span className="text-red-600">*</span></label>
                      <input
                        required
                        value={deptName}
                        onChange={(e) => onDeptNameChange(e.target.value)}
                        placeholder="Ex. Département d'Informatique"
                        className="input-field bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label-field">
                      Spécialités / Parcours actifs ({parsedSpecs.length}) <span className="text-red-600">*</span>
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5 rounded-[5px] border border-[#D8DEE6] bg-white p-2.5 min-h-[46px]">
                      {parsedSpecs.length === 0 ? (
                        <span className="text-xs text-slate-400">
                          Aucun parcours saisi — ajoutez au moins une spécialité.
                        </span>
                      ) : (
                        parsedSpecs.map((sp) => (
                          <span
                            key={sp}
                            className="inline-flex items-center gap-1 rounded-full border border-[#BFE4F7] bg-[#EBF6FC] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F]"
                          >
                            {sp}
                            <button
                              type="button"
                              onClick={() => handleRemoveSpec(sp)}
                              title={`Retirer ${sp}`}
                              className="rounded-full p-0.5 text-[#21385C] hover:bg-[#DBEAFE] hover:text-red-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newSpecInput}
                        onChange={(e) => setNewSpecInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSpec();
                          }
                        }}
                        placeholder="Ajouter une spécialité (ex. Master 2 — IA)..."
                        className="input-field bg-white w-full sm:flex-1 min-w-0 text-xs"
                      />
                      <Button type="button" size="sm" variant="secondary" className="w-full sm:w-auto justify-center" onClick={handleAddSpec}>
                        <Plus className="h-3.5 w-3.5" /> Ajouter
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Subsection 2: Quotas, Groupes & Soutenances */}
                <div className="space-y-3 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                    2. Quotas, Groupes &amp; Soutenances
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="label-field">Étudiants min / groupe</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={minGroupSize}
                        onChange={(e) => onMinGroupSizeChange(Number(e.target.value))}
                        className="input-field bg-white"
                      />
                    </div>
                    <div>
                      <label className="label-field">Étudiants max / groupe</label>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        value={maxGroupSize}
                        onChange={(e) => onMaxGroupSizeChange(Number(e.target.value))}
                        className="input-field bg-white"
                      />
                    </div>
                    <div>
                      <label className="label-field">Projets max / encadrant</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={maxProjPerSup}
                        onChange={(e) => onMaxProjPerSupChange(Number(e.target.value))}
                        className="input-field bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label-field">Composition officielle du jury <span className="text-red-600">*</span></label>
                      <input
                        required
                        value={juryCompText}
                        onChange={(e) => onJuryCompTextChange(e.target.value)}
                        placeholder="PRESIDENT, EXAMINER"
                        className="input-field bg-white"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {[
                          'PRESIDENT, EXAMINER',
                          'PRESIDENT, EXAMINER, RAPPORTEUR',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onJuryCompTextChange(preset)}
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                              juryCompText.trim().toUpperCase() === preset
                                ? 'border-[#3D4D6B] bg-[#EBF6FC] text-[#1E75AD]'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Durée d&apos;une soutenance (minutes)</label>
                      <input
                        type="number"
                        min={15}
                        max={120}
                        step={5}
                        value={defenseDuration}
                        onChange={(e) => onDefenseDurationChange(Number(e.target.value))}
                        className="input-field bg-white"
                      />
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Plage recommandée : 30 à 60 minutes.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Subsection 3: Politiques pédagogiques */}
                <div className="space-y-2.5 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                    3. Politiques pédagogiques et d&apos;intégrité
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[
                      {
                        state: sameSpecTeam,
                        setter: onSameSpecTeamChange,
                        label: "Imposer la même spécialité et le même niveau au sein d'un groupe",
                      },
                      {
                        state: supOnlyProgress,
                        setter: onSupOnlyProgressChange,
                        label: "Réserver la définition du % d'avancement à l'encadrant",
                      },
                      {
                        state: adminReadonlyPed,
                        setter: onAdminReadonlyPedChange,
                        label: 'Maintenir le responsable en lecture seule sur les tâches étudiant–encadrant',
                      },
                      {
                        state: auditGrades,
                        setter: onAuditGradesChange,
                        label: "Journaliser obligatoirement chaque saisie ou validation de note dans l'Audit Log",
                      },
                    ].map(({ state, setter, label }, i) => (
                      <label
                        key={i}
                        className={`flex items-start justify-between gap-3 rounded-[5px] border p-3 text-xs cursor-pointer transition-colors ${
                          state
                            ? 'border-emerald-200 bg-white text-slate-800'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="font-medium leading-snug">{label}</div>
                          <Badge variant={state ? 'green' : 'neutral'}>
                            {state ? 'Active' : 'Désactivée'}
                          </Badge>
                        </div>
                        <input
                          type="checkbox"
                          checked={state}
                          onChange={(e) => setter(e.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#3D4D6B]"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
                  <Button type="submit" disabled={savingSettings}>
                    {savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres académiques'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          {/* Config Summary */}
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <Card title="Résumé de la configuration active">
              <dl className="space-y-2.5 text-xs">
                {[
                  { label: 'Année universitaire', value: acadYear },
                  { label: 'Département', value: deptName },
                  { label: 'Parcours configurés', value: String(parsedSpecs.length) },
                  { label: 'Taille des groupes', value: `${minGroupSize} à ${maxGroupSize} étudiant(s)` },
                  { label: 'Max projets / encadrant', value: String(maxProjPerSup) },
                  { label: 'Durée soutenance', value: `${defenseDuration} min` },
                  { label: 'Phases ouvertes', value: `${openPhasesCount} / ${phaseItems.length}` },
                  { label: 'Calendrier strict', value: enforceDeadlines ? 'Activé' : 'Désactivé' },
                  { label: "Critères d'évaluation", value: `${rubricCriteria.length} critères (100%)` },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-semibold text-[#1E2D44] text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-full justify-center"
                  onClick={() => setActiveSection('calendar')}
                >
                  <Calendar className="h-3.5 w-3.5" /> Modifier le calendrier PFE
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-full justify-center"
                  onClick={() => setActiveSection('phases')}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Piloter les phases actives
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Section 2: Calendrier PFE */}
      {activeSection === 'calendar' && (
        <Card
          title={`Calendrier PFE — ${calendarLevel === 'L3' ? 'Licence 3' : 'Master 2'}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {enforceDeadlines && <Badge variant="amber">Mode strict</Badge>}
              <div className="inline-flex rounded-[5px] border border-[#D8DEE6] bg-[#F1F5F9] p-0.5 text-xs">
                {(['L3', 'M2'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onCalendarLevelChange(lvl)}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      calendarLevel === lvl ? 'bg-[#3D4D6B] text-white' : 'text-[#3D4D6B] hover:bg-white'
                    }`}
                  >
                    {lvl === 'L3' ? 'Licence 3' : 'Master 2'}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <form onSubmit={onSaveCalendar} className="space-y-4">
            {/* Mobile Stacked Calendar Editor (< md) */}
            <div className="space-y-3 md:hidden">
              {calendarPhases.map((ph, idx) => {
                const isCore = CORE_PHASE_KEYS.has(ph.key);
                const badge = getPhaseStatusBadge(ph.status);
                return (
                  <div
                    key={ph.key}
                    className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#21385C]">Étape {idx + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {isCore ? (
                          <span title="Phase officielle" className="p-1 text-slate-400">
                            <Lock className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const next = calendarPhases.filter((_, i) => i !== idx);
                              onCalendarPhaseChange(next);
                            }}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                            title="Supprimer cette phase"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={160}
                      value={ph.label}
                      onChange={(e) => {
                        const next = [...calendarPhases];
                        next[idx] = { ...next[idx], label: e.target.value };
                        onCalendarPhaseChange(next);
                      }}
                      className="input-field text-xs font-semibold text-[#21385C]"
                      placeholder="Titre de la phase"
                    />
                    <input
                      type="text"
                      maxLength={400}
                      value={ph.description || ''}
                      onChange={(e) => {
                        const next = [...calendarPhases];
                        next[idx] = { ...next[idx], description: e.target.value };
                        onCalendarPhaseChange(next);
                      }}
                      className="input-field text-[11px] text-slate-600"
                      placeholder="Description courte..."
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold text-slate-500">Début</label>
                        <input
                          type="date"
                          required
                          value={ph.start_date}
                          onChange={(e) => {
                            const next = [...calendarPhases];
                            next[idx] = { ...next[idx], start_date: e.target.value };
                            onCalendarPhaseChange(next);
                          }}
                          className="input-field text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold text-slate-500">Fin</label>
                        <input
                          type="date"
                          required
                          value={ph.end_date}
                          onChange={(e) => {
                            const next = [...calendarPhases];
                            next[idx] = { ...next[idx], end_date: e.target.value };
                            onCalendarPhaseChange(next);
                          }}
                          className="input-field text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#1E3A5F] bg-[#F8FAFC] rounded px-2.5 py-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#1E75AD] shrink-0" />
                      <span>{formatDateRangeFr(ph.start_date, ph.end_date)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table Calendar Editor (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-[5px] border border-[#D8DEE6]">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="univ-table-head text-white">
                    <th className="p-3 min-w-[240px]">Phase &amp; description</th>
                    <th className="p-3 w-40">Date de début</th>
                    <th className="p-3 w-40">Date de fin</th>
                    <th className="p-3 min-w-[230px]">Période affichée &amp; état</th>
                    <th className="p-3 w-16 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8DEE6]">
                  {calendarPhases.map((ph, idx) => {
                    const isCore = CORE_PHASE_KEYS.has(ph.key);
                    const badge = getPhaseStatusBadge(ph.status);
                    return (
                      <tr key={ph.key} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                        <td className="p-3 align-top space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#21385C] shrink-0">{idx + 1}.</span>
                            <input
                              type="text"
                              required
                              minLength={3}
                              maxLength={160}
                              value={ph.label}
                              onChange={(e) => {
                                const next = [...calendarPhases];
                                next[idx] = { ...next[idx], label: e.target.value };
                                onCalendarPhaseChange(next);
                              }}
                              className="input-field text-xs font-semibold text-[#21385C]"
                              placeholder="Titre de la phase"
                            />
                          </div>
                          <input
                            type="text"
                            maxLength={400}
                            value={ph.description || ''}
                            onChange={(e) => {
                              const next = [...calendarPhases];
                              next[idx] = { ...next[idx], description: e.target.value };
                              onCalendarPhaseChange(next);
                            }}
                            className="input-field text-[11px] text-slate-600"
                            placeholder="Description courte affichée aux étudiants et encadrants..."
                          />
                        </td>
                        <td className="p-3 align-top">
                          <input
                            type="date"
                            required
                            value={ph.start_date}
                            onChange={(e) => {
                              const next = [...calendarPhases];
                              next[idx] = { ...next[idx], start_date: e.target.value };
                              onCalendarPhaseChange(next);
                            }}
                            className="input-field text-xs"
                          />
                        </td>
                        <td className="p-3 align-top">
                          <input
                            type="date"
                            required
                            value={ph.end_date}
                            onChange={(e) => {
                              const next = [...calendarPhases];
                              next[idx] = { ...next[idx], end_date: e.target.value };
                              onCalendarPhaseChange(next);
                            }}
                            className="input-field text-xs"
                          />
                        </td>
                        <td className="p-3 align-top">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 font-medium text-[#1E3A5F]">
                              <Calendar className="h-3.5 w-3.5 text-[#1E75AD] shrink-0" />
                              <span>{formatDateRangeFr(ph.start_date, ph.end_date)}</span>
                            </div>
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </div>
                        </td>
                        <td className="p-3 align-top text-center">
                          {isCore ? (
                            <span
                              title="Phase officielle liée aux portails"
                              className="inline-flex items-center justify-center rounded p-1.5 text-slate-400"
                            >
                              <Lock className="h-3.5 w-3.5" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const next = calendarPhases.filter((_, i) => i !== idx);
                                onCalendarPhaseChange(next);
                              }}
                              title="Supprimer cette phase personnalisée"
                              className="inline-flex items-center justify-center rounded p-1.5 text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2.5 text-xs font-medium text-[#1E2D44] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enforceDeadlines}
                    onChange={(e) => onEnforceDeadlinesChange(e.target.checked)}
                    className="h-4 w-4 accent-[#3D4D6B]"
                  />
                  <span>
                    <strong>Mode strict :</strong> bloquer les actions hors période
                  </span>
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    onCalendarPhaseChange([
                      ...calendarPhases,
                      {
                        key: `phase_${Date.now()}`,
                        label: 'Nouvelle étape PFE',
                        description: '',
                        start_date: '2026-11-01',
                        end_date: '2026-11-15',
                        status: 'UPCOMING',
                        days_remaining: null,
                        days_until_start: null,
                      },
                    ]);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Ajouter une phase
                </Button>
              </div>
              <Button type="submit" disabled={savingCalendar}>
                {savingCalendar ? 'Enregistrement...' : 'Enregistrer le calendrier'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Section 2b: Étapes PFE par défaut (modèle initial défini par l'administration) */}
      {activeSection === 'stages' && (
        <Card
          title={`Étapes PFE par défaut (${defaultStages.length})`}
          subtitle="Ordre et intitulés initiaux appliqués à chaque nouveau projet. Chaque encadrant peut ensuite les adapter sur ses projets (avec suivi visible par l'administration)."
        >
          <form onSubmit={handleSaveDefaultStages} className="space-y-3.5">
            {stagesFeedback && (
              <div
                className={`rounded-[5px] border px-3.5 py-2.5 text-xs font-medium ${
                  stagesFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {stagesFeedback.msg}
              </div>
            )}

            <div className="space-y-2.5">
              {defaultStages.map((st, idx) => (
                <div
                  key={`${st.code}-${idx}`}
                  className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-3 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#21385C]">Étape {idx + 1}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveDefaultStage(idx, -1)}
                        className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="Monter"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === defaultStages.length - 1}
                        onClick={() => handleMoveDefaultStage(idx, 1)}
                        className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="Descendre"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {defaultStages.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDefaultStages(
                              defaultStages
                                .filter((_, i) => i !== idx)
                                .map((item, i) => ({ ...item, order_index: i + 1 }))
                            )
                          }
                          className="rounded border border-slate-200 bg-white p-1 text-red-600 hover:bg-red-50"
                          title="Supprimer cette étape"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <input
                        required
                        minLength={2}
                        value={st.title}
                        onChange={(e) => {
                          const next = [...defaultStages];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setDefaultStages(next);
                        }}
                        placeholder="Titre de l'étape"
                        className="input-field bg-white text-xs font-semibold"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        value={st.description}
                        onChange={(e) => {
                          const next = [...defaultStages];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setDefaultStages(next);
                        }}
                        placeholder="Description courte..."
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={st.default_offset_days}
                        onChange={(e) => {
                          const next = [...defaultStages];
                          next[idx] = { ...next[idx], default_offset_days: Number(e.target.value) };
                          setDefaultStages(next);
                        }}
                        title="Délai (jours)"
                        placeholder="Jours"
                        className="input-field bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setDefaultStages([
                    ...defaultStages,
                    {
                      order_index: defaultStages.length + 1,
                      code: `STAGE_${defaultStages.length + 1}`,
                      title: `${defaultStages.length + 1}. Nouvelle étape`,
                      description: '',
                      default_offset_days: 15,
                      is_required: true,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter une étape par défaut
              </Button>
              <Button type="submit" size="sm" disabled={savingStages}>
                {savingStages ? 'Enregistrement...' : 'Enregistrer les étapes par défaut'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Section 3: Phases actives */}
      {activeSection === 'phases' && (
        <Card
          title="Pilotage des phases actives de la campagne PFE"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={savingPhases}
                onClick={() =>
                  onSavePhases({
                    team_formation_open: true,
                    topic_selection_open: true,
                    supervisor_selection_open: true,
                    defense_scheduling_open: true,
                    grading_open: true,
                  })
                }
              >
                <Unlock className="h-3.5 w-3.5" /> Tout ouvrir
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingPhases}
                onClick={() =>
                  onSavePhases({
                    team_formation_open: false,
                    topic_selection_open: false,
                    supervisor_selection_open: true,
                    defense_scheduling_open: true,
                    grading_open: true,
                  })
                }
              >
                <Lock className="h-3.5 w-3.5" /> Mode Soutenances
              </Button>
            </div>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {phaseItems.map((item) => {
              const checked = Boolean(campaignPhases[item.key]);
              return (
                <label
                  key={item.key}
                  className={`flex items-start justify-between gap-3 rounded-[6px] border p-4 text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                      : 'border-amber-200 bg-amber-50/60 text-amber-950'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#21385C]">{item.label}</span>
                      <Badge variant={checked ? 'green' : 'amber'}>
                        {checked ? 'Ouverte' : 'Verrouillée'}
                      </Badge>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={savingPhases}
                    onChange={(e) =>
                      onSavePhases({ ...campaignPhases, [item.key]: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#3D4D6B]"
                  />
                </label>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};
