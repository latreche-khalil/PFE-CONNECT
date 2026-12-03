import React from 'react';
import { Lock } from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';
import { CampaignPhasesState } from '../../../types';
import { PfeCalendarPhase } from '../../../components/CampaignCalendarCard';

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
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Campaign Phase Toggles */}
      <div className="lg:col-span-12">
        <Card
          title="Pilotage des phases actives de la campagne PFE"
          actions={
            <Button
              type="button" size="sm" disabled={savingPhases}
              onClick={() => onSavePhases({
                team_formation_open: false,
                topic_selection_open: false,
                supervisor_selection_open: true,
                defense_scheduling_open: true,
                grading_open: true,
              })}
            >
              <Lock className="h-3.5 w-3.5" />
              Activer : Encadrants + Soutenances + Notes
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { key: 'team_formation_open' as const, label: '1. Formation des groupes' },
              { key: 'topic_selection_open' as const, label: '2. Choix / dépôt des sujets' },
              { key: 'supervisor_selection_open' as const, label: "3. Choix de l'encadrant" },
              { key: 'defense_scheduling_open' as const, label: '4. Dates & Jurys' },
              { key: 'grading_open' as const, label: '5. Saisie des notes' },
            ].map((item) => {
              const checked = Boolean(campaignPhases[item.key]);
              return (
                <label
                  key={item.key}
                  className={`flex items-center justify-between gap-2 rounded-[5px] border p-3 text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                      : 'border-amber-200 bg-amber-50/70 text-amber-950'
                  }`}
                >
                  <span className="font-semibold">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={savingPhases}
                    onChange={(e) => onSavePhases({ ...campaignPhases, [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[#0D6EFD]"
                  />
                </label>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Academic Settings Form */}
      <div className="lg:col-span-8">
        <Card title="Paramètres académiques">
          <form onSubmit={onSaveSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Année universitaire *</label>
                <input required value={acadYear} onChange={(e) => onAcadYearChange(e.target.value)}
                  placeholder="Ex. 2026/2027" className="input-field" />
              </div>
              <div>
                <label className="label-field">Nom du département *</label>
                <input required value={deptName} onChange={(e) => onDeptNameChange(e.target.value)}
                  placeholder="Ex. Département d'Informatique" className="input-field" />
              </div>
            </div>

            <div>
              <label className="label-field">Spécialités / Parcours ouverts (séparés par des virgules) *</label>
              <textarea required rows={2} value={specsText}
                onChange={(e) => onSpecsTextChange(e.target.value)}
                placeholder="Ex. Licence 3 — ISIL, Master 2 — IA, Master 2 — Sécurité"
                className="input-field" />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label-field">Étudiants min / groupe</label>
                <input type="number" min={1} max={5} value={minGroupSize}
                  onChange={(e) => onMinGroupSizeChange(Number(e.target.value))} className="input-field" />
              </div>
              <div>
                <label className="label-field">Étudiants max / groupe</label>
                <input type="number" min={1} max={6} value={maxGroupSize}
                  onChange={(e) => onMaxGroupSizeChange(Number(e.target.value))} className="input-field" />
              </div>
              <div>
                <label className="label-field">Projets max / encadrant</label>
                <input type="number" min={1} max={20} value={maxProjPerSup}
                  onChange={(e) => onMaxProjPerSupChange(Number(e.target.value))} className="input-field" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Composition officielle du jury *</label>
                <input required value={juryCompText} onChange={(e) => onJuryCompTextChange(e.target.value)}
                  placeholder="PRESIDENT, EXAMINER" className="input-field" />
                <p className="mt-1 text-[11px] text-slate-500">
                  Exemples : <code>PRESIDENT, EXAMINER</code> ou <code>PRESIDENT, EXAMINER, RAPPORTEUR</code>
                </p>
              </div>
              <div>
                <label className="label-field">Durée d&apos;une soutenance (minutes)</label>
                <input type="number" min={15} max={120} step={5} value={defenseDuration}
                  onChange={(e) => onDefenseDurationChange(Number(e.target.value))} className="input-field" />
                <p className="mt-1 text-[11px] text-slate-500">Plage recommandée : 30 à 60 minutes.</p>
              </div>
            </div>

            <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="text-xs font-bold text-[#2C4B7C]">Politiques pédagogiques et d&apos;intégrité actives</div>
              {[
                { state: sameSpecTeam, setter: onSameSpecTeamChange, label: "Imposer la même spécialité et le même niveau au sein d'un groupe" },
                { state: supOnlyProgress, setter: onSupOnlyProgressChange, label: "Réserver la définition du % d'avancement à l'encadrant" },
                { state: adminReadonlyPed, setter: onAdminReadonlyPedChange, label: "Maintenir le responsable en lecture seule sur les tâches étudiant–encadrant" },
                { state: auditGrades, setter: onAuditGradesChange, label: "Journaliser obligatoirement chaque saisie ou validation de note dans l'Audit Log" },
              ].map(({ state, setter, label }, i) => (
                <label key={i} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={state} onChange={(e) => setter(e.target.checked)}
                    className="h-4 w-4 accent-[#0D6EFD]" />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <Button type="button" size="sm" variant="secondary" onClick={() => onNavigate('evaluations')}>
                Configurer la grille d&apos;évaluation (100%)
              </Button>
              <Button type="submit" disabled={savingSettings}>
                {savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres académiques'}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Config Summary */}
      <div className="space-y-4 lg:col-span-4">
        <Card title="Résumé de la configuration active">
          <dl className="space-y-2.5 text-xs">
            {[
              { label: 'Année universitaire', value: acadYear },
              { label: 'Département', value: deptName },
              { label: 'Taille des groupes', value: `${minGroupSize} à ${maxGroupSize} étudiant(s)` },
              { label: 'Max projets / encadrant', value: String(maxProjPerSup) },
              { label: 'Durée soutenance', value: `${defenseDuration} min` },
              { label: 'Critères d\'évaluation', value: `${rubricCriteria.length} critères (100%)` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{label}</dt>
                <dd className="font-semibold text-[#223247] text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      {/* Campaign Calendar Editor */}
      <div className="lg:col-span-12">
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
                      calendarLevel === lvl ? 'bg-[#374A67] text-white' : 'text-[#374A67] hover:bg-white'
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
            <div className="overflow-x-auto rounded-[5px] border border-[#D8DEE6]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="univ-table-head text-white">
                    <th className="p-3">Phase</th>
                    <th className="p-3 w-44">Début</th>
                    <th className="p-3 w-44">Fin</th>
                    <th className="p-3 w-36 text-center">État</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8DEE6]">
                  {calendarPhases.map((ph, idx) => (
                    <tr key={ph.key} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                      <td className="p-3 font-semibold text-[#2C4B7C]">{idx + 1}. {ph.label}</td>
                      <td className="p-3">
                        <input type="date" required value={ph.start_date}
                          onChange={(e) => {
                            const next = [...calendarPhases];
                            next[idx] = { ...next[idx], start_date: e.target.value };
                            onCalendarPhaseChange(next);
                          }}
                          className="input-field text-xs" />
                      </td>
                      <td className="p-3">
                        <input type="date" required value={ph.end_date}
                          onChange={(e) => {
                            const next = [...calendarPhases];
                            next[idx] = { ...next[idx], end_date: e.target.value };
                            onCalendarPhaseChange(next);
                          }}
                          className="input-field text-xs" />
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant={(ph as any).status === 'OPEN' ? 'green' : (ph as any).status === 'CLOSED' ? 'red' : 'teal'}>
                          {(ph as any).status === 'OPEN'
                            ? `Ouverte (J-${(ph as any).days_remaining})`
                            : (ph as any).status === 'CLOSED'
                            ? 'Clôturée'
                            : `Dans ${(ph as any).days_until_start} j`}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3.5">
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#223247] cursor-pointer">
                <input type="checkbox" checked={enforceDeadlines}
                  onChange={(e) => onEnforceDeadlinesChange(e.target.checked)}
                  className="h-4 w-4 accent-[#0D6EFD]" />
                <span><strong>Mode strict :</strong> bloquer les actions hors période</span>
              </label>
              <Button type="submit" disabled={savingCalendar}>
                {savingCalendar ? 'Enregistrement...' : 'Enregistrer le calendrier'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
