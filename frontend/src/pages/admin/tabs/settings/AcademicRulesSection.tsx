import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, Card } from '../../../../components/ui';

interface Props {
  acadYear: string;
  deptName: string;
  parsedSpecs: string[];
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
}

export const AcademicRulesSection: React.FC<Props> = ({
  acadYear,
  deptName,
  parsedSpecs,
  minGroupSize,
  maxGroupSize,
  maxProjPerSup,
  juryCompText,
  defenseDuration,
  sameSpecTeam,
  supOnlyProgress,
  adminReadonlyPed,
  auditGrades,
  savingSettings,
  onAcadYearChange,
  onDeptNameChange,
  onSpecsTextChange,
  onMinGroupSizeChange,
  onMaxGroupSizeChange,
  onMaxProjPerSupChange,
  onJuryCompTextChange,
  onDefenseDurationChange,
  onSameSpecTeamChange,
  onSupOnlyProgressChange,
  onAdminReadonlyPedChange,
  onAuditGradesChange,
  onSaveSettings,
}) => {
  const [newSpecInput, setNewSpecInput] = useState('');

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

  return (
    <div className="mx-auto max-w-4xl">
      <Card title="Paramètres académiques du département">
        <form onSubmit={onSaveSettings} className="space-y-5">
          {/* Subsection 1: Identité & Parcours */}
          <div className="space-y-3 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
              1. Identité &amp; Parcours ouverts
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">
                  Année universitaire <span className="text-red-600">*</span>
                </label>
                <input
                  required
                  value={acadYear}
                  onChange={(e) => onAcadYearChange(e.target.value)}
                  placeholder="Ex. 2026/2027"
                  className="input-field bg-white"
                />
              </div>
              <div>
                <label className="label-field">
                  Nom du département <span className="text-red-600">*</span>
                </label>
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
                        aria-label={`Retirer ${sp}`}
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
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-full sm:w-auto justify-center"
                  onClick={handleAddSpec}
                >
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
                  onChange={(e) => onMinGroupSizeChange(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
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
                  onChange={(e) => onMaxGroupSizeChange(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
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
                  onChange={(e) => onMaxProjPerSupChange(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="input-field bg-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">
                  Composition officielle du jury <span className="text-red-600">*</span>
                </label>
                <input
                  required
                  value={juryCompText}
                  onChange={(e) => onJuryCompTextChange(e.target.value)}
                  placeholder="PRESIDENT, EXAMINER"
                  className="input-field bg-white"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {['PRESIDENT, EXAMINER', 'PRESIDENT, EXAMINER, RAPPORTEUR'].map((preset) => (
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
                  onChange={(e) => onDefenseDurationChange(Math.max(15, Math.min(120, Number(e.target.value) || 45)))}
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
                  className={`flex items-center justify-between gap-3 rounded-[5px] border px-3 py-2 text-xs cursor-pointer transition-colors ${
                    state
                      ? 'border-emerald-200 bg-white text-[#1E2D44]'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <span className="font-medium leading-snug">{label}</span>
                  <input
                    type="checkbox"
                    checked={state}
                    onChange={(e) => setter(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[#3D4D6B]"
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
  );
};
