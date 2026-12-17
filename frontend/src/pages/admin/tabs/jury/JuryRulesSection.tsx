import React from 'react';
import { Button, Card } from '../../../../components/ui';

interface Props {
  licenceMaxPerRoom: number;
  masterMaxPerRoom: number;
  baseRoomSlots: number;
  neededRoomSlots: number;
  licenceEvalCount: number;
  masterEvalCount: number;
  timeLimitSec: number;
  excludeSup: boolean;
  onLicenceMaxPerRoomChange: (v: number) => void;
  onMasterMaxPerRoomChange: (v: number) => void;
  onLicenceEvalChange: (v: number) => void;
  onMasterEvalChange: (v: number) => void;
  onTimeLimitChange: (v: number) => void;
  onExcludeSupChange: (v: boolean) => void;
  onSaveJuryConfig: () => void;
  onBackToPlanning: () => void;
}

export const JuryRulesSection: React.FC<Props> = ({
  licenceMaxPerRoom,
  masterMaxPerRoom,
  baseRoomSlots,
  neededRoomSlots,
  licenceEvalCount,
  masterEvalCount,
  timeLimitSec,
  excludeSup,
  onLicenceMaxPerRoomChange,
  onMasterMaxPerRoomChange,
  onLicenceEvalChange,
  onMasterEvalChange,
  onTimeLimitChange,
  onExcludeSupChange,
  onSaveJuryConfig,
  onBackToPlanning,
}) => (
  <Card
    title="Règles du jury"
    actions={
      <span className="text-xs font-medium text-slate-600">
        Capacité : <strong className={baseRoomSlots >= Math.max(1, neededRoomSlots) ? 'text-emerald-700' : 'text-red-700'}>{baseRoomSlots}</strong> / {neededRoomSlots} requis
      </span>
    }
  >
    <div className="space-y-4">
      {/* 1. Soutenances simultanées par salle */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] px-3.5 py-2.5">
          <span className="text-xs font-bold text-[#21385C]">Master 2 · / salle</span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((val) => {
              const active = masterMaxPerRoom === val;
              return (
                <button
                  key={`m2-${val}`}
                  type="button"
                  onClick={() => onMasterMaxPerRoomChange(val)}
                  className={`min-w-[44px] rounded-[4px] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                      : 'border-[#CFD9E6] bg-white text-[#21385C] hover:border-[#2E8BC0]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] px-3.5 py-2.5">
          <span className="text-xs font-bold text-[#21385C]">Licence 3 · / salle</span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((val) => {
              const active = licenceMaxPerRoom === val;
              return (
                <button
                  key={`l3-${val}`}
                  type="button"
                  onClick={() => onLicenceMaxPerRoomChange(val)}
                  className={`min-w-[44px] rounded-[4px] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                      : 'border-[#CFD9E6] bg-white text-[#21385C] hover:border-[#2E8BC0]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Paramètres essentiels */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label-field">
            Évaluateurs L3 <span className="text-red-600">*</span>
          </label>
          <input
            type="number"
            min={1}
            max={4}
            value={licenceEvalCount}
            onChange={(e) => onLicenceEvalChange(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
            className="input-field bg-white"
          />
        </div>

        <div>
          <label className="label-field">
            Évaluateurs M2 <span className="text-red-600">*</span>
          </label>
          <input
            type="number"
            min={1}
            max={4}
            value={masterEvalCount}
            onChange={(e) => onMasterEvalChange(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
            className="input-field bg-white"
          />
        </div>

        <div>
          <label className="label-field">
            Temps limite (s) <span className="text-red-600">*</span>
          </label>
          <input
            type="number"
            min={5}
            max={120}
            value={timeLimitSec}
            onChange={(e) => onTimeLimitChange(Math.max(5, Math.min(120, Number(e.target.value) || 5)))}
            className="input-field bg-white"
          />
        </div>
      </div>

      {/* 3. Exclusion + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#21385C] cursor-pointer">
          <input
            type="checkbox"
            checked={excludeSup}
            onChange={(e) => onExcludeSupChange(e.target.checked)}
            className="h-4 w-4 accent-[#2E8BC0]"
          />
          Exclure l&apos;encadrant du jury
        </label>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={onBackToPlanning}>
            Retour au Planning
          </Button>
          <Button size="sm" onClick={onSaveJuryConfig}>
            Enregistrer
          </Button>
        </div>
      </div>
    </div>
  </Card>
);
