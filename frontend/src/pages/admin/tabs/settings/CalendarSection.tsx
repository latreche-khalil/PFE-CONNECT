import React from 'react';
import { Calendar, Lock, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '../../../../components/ui';
import {
  formatDateRangeFr,
  getPhaseStatusBadge,
  PfeCalendarPhase,
} from '../../../../components/CampaignCalendarCard';

const CORE_PHASE_KEYS = new Set([
  'team_formation',
  'topic_publication',
  'project_selection',
  'execution_tracking',
  'final_submission',
  'defenses',
]);

interface Props {
  calendarLevel: 'M2' | 'L3';
  calendarPhases: PfeCalendarPhase[];
  enforceDeadlines: boolean;
  savingCalendar: boolean;
  onCalendarLevelChange: (lvl: 'M2' | 'L3') => void;
  onCalendarPhaseChange: (phases: PfeCalendarPhase[]) => void;
  onEnforceDeadlinesChange: (v: boolean) => void;
  onSaveCalendar: (e: React.FormEvent) => void;
}

export const CalendarSection: React.FC<Props> = ({
  calendarLevel,
  calendarPhases,
  enforceDeadlines,
  savingCalendar,
  onCalendarLevelChange,
  onCalendarPhaseChange,
  onEnforceDeadlinesChange,
  onSaveCalendar,
}) => (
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
                calendarLevel === lvl ? 'bg-[#2E8BC0] text-white' : 'text-[#2E415B] hover:bg-white'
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
                      onClick={() => onCalendarPhaseChange(calendarPhases.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                      title="Supprimer cette phase"
                      aria-label="Supprimer cette phase"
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
                        onClick={() => onCalendarPhaseChange(calendarPhases.filter((_, i) => i !== idx))}
                        title="Supprimer cette phase personnalisée"
                        aria-label="Supprimer cette phase personnalisée"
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
);
