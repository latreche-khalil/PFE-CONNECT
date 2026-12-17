import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ListChecks, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { api, extractErrorMessage } from '../../../api/client';
import { CampaignPhasesState } from '../../../types';
import { PfeCalendarPhase } from '../../../components/CampaignCalendarCard';
import { AcademicRulesSection } from './settings/AcademicRulesSection';
import { CalendarSection } from './settings/CalendarSection';
import { DefaultStagesSection, StageTemplateDraft } from './settings/DefaultStagesSection';
import { CAMPAIGN_PHASE_ITEMS, CampaignPhasesSection } from './settings/CampaignPhasesSection';

type SettingsSection = 'academic' | 'calendar' | 'stages' | 'phases';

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
}

export const SettingsTab: React.FC<Props> = ({
  acadYear, deptName, specsText, minGroupSize, maxGroupSize, maxProjPerSup,
  juryCompText, defenseDuration, sameSpecTeam, supOnlyProgress, adminReadonlyPed,
  auditGrades, savingSettings, campaignPhases, savingPhases, calendarLevel,
  calendarPhases, enforceDeadlines, savingCalendar,
  onAcadYearChange, onDeptNameChange, onSpecsTextChange, onMinGroupSizeChange,
  onMaxGroupSizeChange, onMaxProjPerSupChange, onJuryCompTextChange,
  onDefenseDurationChange, onSameSpecTeamChange, onSupOnlyProgressChange,
  onAdminReadonlyPedChange, onAuditGradesChange, onSaveSettings, onSavePhases,
  onCalendarLevelChange, onCalendarPhaseChange, onEnforceDeadlinesChange,
  onSaveCalendar,
}) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('academic');
  const [defaultStages, setDefaultStages] = useState<StageTemplateDraft[]>([]);
  const [savingStages, setSavingStages] = useState(false);
  const [stagesFeedback, setStagesFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    api
      .get('/academic/my-stages')
      .then((res) => {
        if (Array.isArray(res.data?.stages)) setDefaultStages(res.data.stages);
      })
      .catch((err) => {
        setStagesFeedback({ type: 'error', msg: extractErrorMessage(err) });
      });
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
      await api.put('/academic/my-stages', payload);
      setDefaultStages(payload);
      setStagesFeedback({
        type: 'success',
        msg: 'Étapes par défaut enregistrées. Elles seront appliquées automatiquement à chaque nouveau projet.',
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

  const openPhasesCount = CAMPAIGN_PHASE_ITEMS.filter((item) => Boolean(campaignPhases[item.key])).length;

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
      <div className="rounded-[6px] border border-[#CFD9E6] bg-white p-2">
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
                    ? 'bg-[#2E8BC0] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#2E415B] hover:bg-[#E2E8F0]'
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
      </div>

      {activeSection === 'academic' && (
        <AcademicRulesSection
          acadYear={acadYear}
          deptName={deptName}
          parsedSpecs={parsedSpecs}
          minGroupSize={minGroupSize}
          maxGroupSize={maxGroupSize}
          maxProjPerSup={maxProjPerSup}
          juryCompText={juryCompText}
          defenseDuration={defenseDuration}
          sameSpecTeam={sameSpecTeam}
          supOnlyProgress={supOnlyProgress}
          adminReadonlyPed={adminReadonlyPed}
          auditGrades={auditGrades}
          savingSettings={savingSettings}
          onAcadYearChange={onAcadYearChange}
          onDeptNameChange={onDeptNameChange}
          onSpecsTextChange={onSpecsTextChange}
          onMinGroupSizeChange={onMinGroupSizeChange}
          onMaxGroupSizeChange={onMaxGroupSizeChange}
          onMaxProjPerSupChange={onMaxProjPerSupChange}
          onJuryCompTextChange={onJuryCompTextChange}
          onDefenseDurationChange={onDefenseDurationChange}
          onSameSpecTeamChange={onSameSpecTeamChange}
          onSupOnlyProgressChange={onSupOnlyProgressChange}
          onAdminReadonlyPedChange={onAdminReadonlyPedChange}
          onAuditGradesChange={onAuditGradesChange}
          onSaveSettings={onSaveSettings}
        />
      )}

      {activeSection === 'calendar' && (
        <CalendarSection
          calendarLevel={calendarLevel}
          calendarPhases={calendarPhases}
          enforceDeadlines={enforceDeadlines}
          savingCalendar={savingCalendar}
          onCalendarLevelChange={onCalendarLevelChange}
          onCalendarPhaseChange={onCalendarPhaseChange}
          onEnforceDeadlinesChange={onEnforceDeadlinesChange}
          onSaveCalendar={onSaveCalendar}
        />
      )}

      {activeSection === 'stages' && (
        <DefaultStagesSection
          defaultStages={defaultStages}
          savingStages={savingStages}
          stagesFeedback={stagesFeedback}
          onChangeStages={setDefaultStages}
          onMoveStage={handleMoveDefaultStage}
          onSaveStages={handleSaveDefaultStages}
        />
      )}

      {activeSection === 'phases' && (
        <CampaignPhasesSection
          campaignPhases={campaignPhases}
          savingPhases={savingPhases}
          onSavePhases={onSavePhases}
        />
      )}
    </div>
  );
};
