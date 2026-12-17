import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Play,
  Printer,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ScheduleResponse } from '../../../types';
import { cleanDisplayName } from '../../../utils/format';
import { printDefenseSchedule } from './jury/printSchedule';
import { JuryRulesSection } from './jury/JuryRulesSection';
import { JuryResourcesSection } from './jury/JuryResourcesSection';
import { JuryConflictsSection } from './jury/JuryConflictsSection';

type JurySection = 'planning' | 'rules' | 'resources' | 'conflicts';
type ScheduleLevelFilter = 'ALL' | 'M2' | 'L3';

const DEFENSES_PAGE_SIZE = 25;

interface Props {
  projects: any[];
  professors: any[];
  rooms: any[];
  slots: any[];
  conflicts: any[];
  schedule: ScheduleResponse | null;
  solving: boolean;
  lastSolveResult: any;
  rolesInput: string;
  licenceEvalCount: number;
  masterEvalCount: number;
  maxDefensesPerRoomSlot: number;
  licenceMaxPerRoom: number;
  masterMaxPerRoom: number;
  excludeSup: boolean;
  timeLimitSec: number;
  newRoomName: string;
  newRoomCap: number;
  newRoomLoc: string;
  newSlotDate: string;
  newSlotStart: string;
  newSlotEnd: string;
  newSlotLabel: string;
  conflictProjId: number;
  conflictProfId: number;
  conflictReason: string;
  batchStartDate: string;
  batchEndDate: string;
  batchDailyStart: string;
  batchDailyEnd: string;
  batchDuration: number;
  batchBreak: number;
  generatingSlots: boolean;
  onRolesInputChange: (v: string) => void;
  onLicenceEvalChange: (v: number) => void;
  onMasterEvalChange: (v: number) => void;
  onMaxDefensesPerRoomSlotChange: (v: number) => void;
  onLicenceMaxPerRoomChange: (v: number) => void;
  onMasterMaxPerRoomChange: (v: number) => void;
  onDismissPreview: () => void;
  onExcludeSupChange: (v: boolean) => void;
  onTimeLimitChange: (v: number) => void;
  onSaveJuryConfig: () => void;
  onRunSolver: () => void;
  onPublishSchedule: () => void;
  onClearSchedule: () => void;
  onEditDefenseSchedule: (d: any) => void;
  onAddRoom: (e: React.FormEvent) => void;
  onToggleRoom: (id: number) => void;
  onDeleteRoom: (id: number) => void;
  onAddSlot: (e: React.FormEvent) => void;
  onDeleteSlot: (id: number) => void;
  onBatchGenerateSlots: (e: React.FormEvent) => void;
  onAddConflict: (e: React.FormEvent) => void;
  onDeleteConflict: (id: number) => void;
  onMarkAllEligible: () => void;
  onOpenImport: () => void;
  onDownloadCsv: (path: string, filename: string) => void;
  onNewRoomNameChange: (v: string) => void;
  onNewRoomCapChange: (v: number) => void;
  onNewRoomLocChange: (v: string) => void;
  onNewSlotDateChange: (v: string) => void;
  onNewSlotStartChange: (v: string) => void;
  onNewSlotEndChange: (v: string) => void;
  onNewSlotLabelChange: (v: string) => void;
  onConflictProjIdChange: (v: number) => void;
  onConflictProfIdChange: (v: number) => void;
  onConflictReasonChange: (v: string) => void;
  onBatchStartDateChange: (v: string) => void;
  onBatchEndDateChange: (v: string) => void;
  onBatchDailyStartChange: (v: string) => void;
  onBatchDailyEndChange: (v: string) => void;
  onBatchDurationChange: (v: number) => void;
  onBatchBreakChange: (v: number) => void;
}

export const JuryTab: React.FC<Props> = ({
  projects, professors, rooms, slots, conflicts, schedule,
  solving, lastSolveResult, licenceEvalCount, masterEvalCount, maxDefensesPerRoomSlot,
  licenceMaxPerRoom, masterMaxPerRoom,
  excludeSup, timeLimitSec, newRoomName, newRoomCap, newRoomLoc,
  newSlotDate, newSlotStart, newSlotEnd, newSlotLabel,
  conflictProjId, conflictProfId, conflictReason,
  batchStartDate, batchEndDate, batchDailyStart, batchDailyEnd,
  batchDuration, batchBreak, generatingSlots,
  onLicenceEvalChange, onMasterEvalChange, onMaxDefensesPerRoomSlotChange,
  onLicenceMaxPerRoomChange, onMasterMaxPerRoomChange, onDismissPreview,
  onExcludeSupChange, onTimeLimitChange, onSaveJuryConfig, onRunSolver, onPublishSchedule, onClearSchedule, onEditDefenseSchedule,
  onAddRoom, onToggleRoom, onDeleteRoom, onAddSlot, onDeleteSlot, onBatchGenerateSlots, onAddConflict, onDeleteConflict,
  onMarkAllEligible, onOpenImport, onDownloadCsv,
  onNewRoomNameChange, onNewRoomCapChange, onNewRoomLocChange,
  onNewSlotDateChange, onNewSlotStartChange, onNewSlotEndChange, onNewSlotLabelChange,
  onConflictProjIdChange, onConflictProfIdChange, onConflictReasonChange,
  onBatchStartDateChange, onBatchEndDateChange, onBatchDailyStartChange,
  onBatchDailyEndChange, onBatchDurationChange, onBatchBreakChange,
}) => {
  const [activeSection, setActiveSection] = useState<JurySection>('planning');
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<ScheduleLevelFilter>('ALL');
  const [programFilter, setProgramFilter] = useState<string>('ALL');
  const [defensePage, setDefensePage] = useState(1);
  const [showValidationDetails, setShowValidationDetails] = useState(false);

  const handleSelectLevelFilter = (lvl: ScheduleLevelFilter) => {
    setLevelFilter(lvl);
    setProgramFilter('ALL');
  };

  const eligibleCount = projects.filter((p) => p.defense_eligible).length;
  const activeProjectsCount = projects.filter((p) => p.status !== 'ARCHIVED').length;
  const supervisedNotEligible = projects.filter(
    (p) => Boolean(p.supervisor_id) && !p.defense_eligible && p.status !== 'ARCHIVED'
  );
  const activeRoomsCount = rooms.filter((r) => r.is_active !== false).length;
  const l3MaxRoom = Math.max(1, Math.min(3, licenceMaxPerRoom || maxDefensesPerRoomSlot || 1));
  const m2MaxRoom = Math.max(1, Math.min(3, masterMaxPerRoom || 1));
  const baseRoomSlots = activeRoomsCount * slots.length;
  const eligibleM2Count = projects.filter((p) => {
    if (!p.defense_eligible) return false;
    const lvl = String(p.level_code || p.academic_level || p.student_academic_year || '').toLowerCase();
    return !(lvl.includes('l3') || lvl.includes('licence'));
  }).length;
  const eligibleL3Count = Math.max(0, eligibleCount - eligibleM2Count);
  const neededRoomSlots =
    Math.ceil(eligibleM2Count / m2MaxRoom) + Math.ceil(eligibleL3Count / l3MaxRoom);
  const capacityEnough = baseRoomSlots >= Math.max(1, neededRoomSlots);

  const isPreviewMode = Boolean(
    lastSolveResult?.is_preview &&
    Array.isArray(lastSolveResult?.scheduled_defenses) &&
    lastSolveResult.scheduled_defenses.length > 0
  );
  const displayedSchedule: ScheduleResponse | null = isPreviewMode ? lastSolveResult : schedule;

  const getLevelTag = (d: any): 'M2' | 'L3' =>
    ((d?.academic_level || 'M2').toUpperCase() === 'L3' ? 'L3' : 'M2');

  const getProgramLabel = (d: any): string =>
    (d?.program_name && String(d.program_name).trim()) ||
    (getLevelTag(d) === 'L3' ? 'Licence 3' : 'Master 2');

  const allDefenses = displayedSchedule?.scheduled_defenses || [];

  const levelCounts = useMemo(() => {
    let m2 = 0;
    let l3 = 0;
    for (const d of allDefenses) {
      if (getLevelTag(d) === 'L3') l3 += 1;
      else m2 += 1;
    }
    return { all: allDefenses.length, m2, l3 };
  }, [allDefenses]);

  const availablePrograms = useMemo(() => {
    const counts = new Map<string, { label: string; level: 'M2' | 'L3'; count: number }>();
    for (const d of allDefenses) {
      const lvl = getLevelTag(d);
      if (levelFilter !== 'ALL' && lvl !== levelFilter) continue;
      const lbl = getProgramLabel(d);
      const prev = counts.get(lbl);
      if (prev) prev.count += 1;
      else counts.set(lbl, { label: lbl, level: lvl, count: 1 });
    }
    return Array.from(counts.values()).sort((a, b) => {
      if (a.level !== b.level) return a.level === 'M2' ? -1 : 1;
      return a.label.localeCompare(b.label, 'fr');
    });
  }, [allDefenses, levelFilter]);

  const filteredDefenses = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    const list = allDefenses.filter((d) => {
      const lvl = getLevelTag(d);
      if (levelFilter !== 'ALL' && lvl !== levelFilter) return false;
      const progLbl = getProgramLabel(d);
      if (programFilter !== 'ALL' && progLbl !== programFilter) return false;
      if (!q) return true;
      const teamNames = Array.isArray(d.team_member_names) ? d.team_member_names.join(' ') : '';
      return (
        (d.project_title || '').toLowerCase().includes(q) ||
        (d.student_name || '').toLowerCase().includes(q) ||
        teamNames.toLowerCase().includes(q) ||
        progLbl.toLowerCase().includes(q) ||
        (d.supervisor_name || '').toLowerCase().includes(q) ||
        (d.room_name || '').toLowerCase().includes(q) ||
        (d.jury_members || []).some((m) => (m.professor_name || '').toLowerCase().includes(q))
      );
    });
    // Always order cleanly: Master 2 then Licence 3 -> Filière / Spécialité -> Date -> Time -> Room
    return [...list].sort((a, b) => {
      const la = getLevelTag(a) === 'M2' ? 0 : 1;
      const lb = getLevelTag(b) === 'M2' ? 0 : 1;
      if (la !== lb) return la - lb;
      const pa = getProgramLabel(a).toLowerCase();
      const pb = getProgramLabel(b).toLowerCase();
      if (pa !== pb) return pa.localeCompare(pb, 'fr');
      const ta = `${a.date || ''} ${a.start_time || ''} ${a.room_name || ''}`;
      const tb = `${b.date || ''} ${b.start_time || ''} ${b.room_name || ''}`;
      return ta.localeCompare(tb, 'fr');
    });
  }, [allDefenses, levelFilter, programFilter, scheduleSearch]);

  const programTotalsInFiltered = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of filteredDefenses) {
      const lbl = getProgramLabel(d);
      map.set(lbl, (map.get(lbl) || 0) + 1);
    }
    return map;
  }, [filteredDefenses]);

  const defensesForPrint = filteredDefenses;

  const exportScopeLabel =
    levelFilter === 'M2'
      ? 'Master 2 uniquement'
      : levelFilter === 'L3'
      ? 'Licence 3 uniquement'
      : 'Tous niveaux (Master 2 & Licence 3)';

  const exportProgramParam =
    programFilter !== 'ALL' ? `&program=${encodeURIComponent(programFilter)}` : '';

  const exportFileSuffix =
    levelFilter === 'M2' ? '_master2' : levelFilter === 'L3' ? '_licence3' : '_pfe';

  useEffect(() => {
    setDefensePage(1);
  }, [scheduleSearch, levelFilter, programFilter, isPreviewMode, displayedSchedule?.scheduled_count]);

  const totalDefensePages = Math.max(1, Math.ceil(filteredDefenses.length / DEFENSES_PAGE_SIZE));
  const safeDefensePage = Math.min(defensePage, totalDefensePages);
  const pagedDefenses = filteredDefenses.slice(
    (safeDefensePage - 1) * DEFENSES_PAGE_SIZE,
    safeDefensePage * DEFENSES_PAGE_SIZE
  );

  const sectionTabs: {
    id: JurySection;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'planning',
      label: 'Planning',
      badge: isPreviewMode
        ? `Aperçu (${lastSolveResult.scheduled_count})`
        : `${schedule?.scheduled_count || 0}`,
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      id: 'rules',
      label: 'Règles du jury',
      badge: `L3:${l3MaxRoom} · M2:${m2MaxRoom}`,
      icon: <SlidersHorizontal className="h-4 w-4" />,
    },
    {
      id: 'resources',
      label: 'Salles & Créneaux',
      badge: `${activeRoomsCount} · ${slots.length}`,
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: 'conflicts',
      label: 'Conflits & Charge',
      badge: `${conflicts.length}`,
      icon: <ShieldAlert className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Unified Clean Top Sub-Tabs Bar */}
      <div className="rounded-[6px] border border-[#CFD9E6] bg-white p-2">
        <div
          className="admin-subtabs"
          role="tablist"
          aria-label="Sections jurys et soutenances"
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

      {/* TAB 1: PLANNING */}
      {activeSection === 'planning' && (
        <div className="space-y-3">
          {/* Compact Single-Row Command Bar */}
          <div className="rounded-[6px] border border-[#CFD9E6] bg-white px-3.5 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Compact Readiness Indicators */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#2E415B]">
                <span className="inline-flex items-center gap-1 font-medium">
                  {eligibleCount > 0 ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  )}
                  <strong className="text-[#21385C]">{eligibleCount}/{activeProjectsCount}</strong> éligibles
                </span>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setActiveSection('resources')}
                  className="inline-flex items-center gap-1 font-medium hover:text-[#2E8BC0] transition-colors"
                  title="Configurer les salles et créneaux"
                >
                  {capacityEnough ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                  )}
                  <strong className={capacityEnough ? 'text-[#21385C]' : 'text-red-700'}>
                    {baseRoomSlots}
                  </strong>{' '}
                  places <span className="text-slate-400">(req. {neededRoomSlots})</span>
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setActiveSection('rules')}
                  className="inline-flex items-center gap-1 font-medium hover:text-[#2E8BC0] transition-colors"
                  title="Modifier les règles du jury"
                >
                  <SlidersHorizontal className="h-3 w-3 text-slate-500 shrink-0" />
                  L3 {licenceEvalCount}é/{l3MaxRoom}s · M2 {masterEvalCount}é/{m2MaxRoom}s
                </button>
              </div>

              {/* Primary Actions (No Duplicates) */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {supervisedNotEligible.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={onMarkAllEligible}>
                    Éligibiliser ({supervisedNotEligible.length})
                  </Button>
                )}
                {isPreviewMode ? (
                  <>
                    {lastSolveResult?.validation_report?.is_valid && (
                      <Button size="sm" disabled={solving} onClick={onPublishSchedule}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Publier ({lastSolveResult.scheduled_count})
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={solving || eligibleCount === 0 || activeRoomsCount === 0 || slots.length === 0}
                      onClick={onRunSolver}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {solving ? 'Calcul...' : 'Recalculer'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={onDismissPreview}>
                      <X className="h-3.5 w-3.5" /> Annuler
                    </Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" onClick={onOpenImport}>
                      <Upload className="h-3.5 w-3.5" /> Importer
                    </Button>
                    {(schedule?.scheduled_count ?? 0) > 0 && (
                      <Button size="sm" variant="secondary" disabled={solving} onClick={onClearSchedule}>
                        <Trash2 className="h-3.5 w-3.5 text-red-600" /> Vider
                      </Button>
                    )}
                    <Button
                      size="sm"
                      disabled={solving || eligibleCount === 0 || activeRoomsCount === 0 || slots.length === 0}
                      title={
                        eligibleCount === 0
                          ? 'Aucun projet éligible à la soutenance.'
                          : activeRoomsCount === 0 || slots.length === 0
                          ? 'Configurez au moins une salle active et un créneau horaire.'
                          : undefined
                      }
                      onClick={onRunSolver}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {solving
                        ? 'Calcul OR-Tools...'
                        : eligibleCount === 0
                        ? 'Aucun projet éligible'
                        : activeRoomsCount === 0 || slots.length === 0
                        ? 'Configurer salles/créneaux'
                        : 'Simuler le planning'}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {isPreviewMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-[11px] text-amber-900">
                <span>
                  <strong>Aperçu non enregistré</strong> · {lastSolveResult.scheduled_count} soutenance(s) en {lastSolveResult.execution_time_seconds}s
                  {lastSolveResult.objective_breakdown?.average_jury_compatibility_pct !== undefined
                    ? ` · Compatibilité moy. ${lastSolveResult.objective_breakdown.average_jury_compatibility_pct}%`
                    : ''}
                </span>
                <span className="text-amber-800">
                  Cliquez sur <strong>Publier</strong> pour remplacer le planning en base.
                </span>
              </div>
            )}

            {lastSolveResult?.diagnostics?.length > 0 && (
              <div className="rounded-[4px] border border-red-200 border-l-4 border-l-red-600 bg-red-50/70 p-2.5 text-xs text-red-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Impossible de planifier :
                </div>
                <ul className="mt-1 list-disc pl-5 space-y-0.5 text-[11px]">
                  {lastSolveResult.diagnostics.map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Defense Schedule Table Card */}
          <Card
            title={`Planning des soutenances (${filteredDefenses.length})`}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {displayedSchedule && displayedSchedule.scheduled_count > 0 && (
                  <Badge variant={isPreviewMode ? 'amber' : 'green'}>
                    {isPreviewMode ? 'Aperçu' : 'Publié'}
                  </Badge>
                )}
                {displayedSchedule && displayedSchedule.scheduled_count > 0 && displayedSchedule.validation_report && (
                  <button
                    type="button"
                    onClick={() => setShowValidationDetails((v) => !v)}
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      displayedSchedule.validation_report.is_valid
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                    }`}
                  >
                    {displayedSchedule.validation_report.is_valid ? 'Conforme ✓' : 'Conflits ⚠'}
                  </button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isPreviewMode || (schedule?.scheduled_count ?? 0) === 0}
                  title={
                    isPreviewMode
                      ? "Publiez d'abord la simulation pour exporter en Excel"
                      : `Exporter en Excel (${exportScopeLabel})`
                  }
                  onClick={() =>
                    onDownloadCsv(
                      `/reporting/schedule.xlsx?level=${levelFilter}${exportProgramParam}`,
                      `planning_soutenances${exportFileSuffix}.xlsx`
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isPreviewMode || (schedule?.scheduled_count ?? 0) === 0}
                  title={
                    isPreviewMode
                      ? "Publiez d'abord la simulation pour exporter en CSV"
                      : `Exporter en CSV (${exportScopeLabel})`
                  }
                  onClick={() =>
                    onDownloadCsv(
                      `/reporting/schedule.csv?level=${levelFilter}${exportProgramParam}`,
                      `planning_soutenances${exportFileSuffix}.csv`
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={defensesForPrint.length === 0}
                  title={`Imprimer / PDF (${exportScopeLabel})`}
                  onClick={() => printDefenseSchedule(defensesForPrint, isPreviewMode, exportScopeLabel)}
                >
                  <Printer className="h-3.5 w-3.5" /> PDF
                </Button>
              </div>
            }
          >
            {allDefenses.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] p-0.5" role="group" aria-label="Filtrer par niveau académique">
                  {(
                    [
                      { id: 'ALL', label: 'Tous', count: levelCounts.all },
                      { id: 'M2', label: 'Master 2', count: levelCounts.m2 },
                      { id: 'L3', label: 'Licence 3', count: levelCounts.l3 },
                    ] as const
                  ).map((opt) => {
                    const active = levelFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectLevelFilter(opt.id)}
                        className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#2E8BC0] text-white'
                            : 'text-[#2E415B] hover:bg-white'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className={`text-[10px] ${active ? 'text-white/90' : 'text-slate-500'}`}>
                          ({opt.count})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {availablePrograms.length > 1 && (
                  <select
                    id="jury-program-filter"
                    aria-label="Filtrer par filière"
                    value={programFilter}
                    onChange={(e) => setProgramFilter(e.target.value)}
                    className="input-field h-8 py-0 px-2.5 text-xs w-full sm:w-auto sm:max-w-[260px]"
                  >
                    <option value="ALL">Toutes filières ({availablePrograms.length})</option>
                    {availablePrograms.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label} ({p.count})
                      </option>
                    ))}
                  </select>
                )}

                <input
                  value={scheduleSearch}
                  onChange={(e) => setScheduleSearch(e.target.value)}
                  placeholder="Rechercher projet, étudiant, jury, salle..."
                  className="input-field h-8 py-0 px-2.5 text-xs flex-1 min-w-[200px]"
                />
              </div>
            )}
            {showValidationDetails && displayedSchedule?.validation_report && (
              <div className="mb-4 grid gap-2 rounded-[5px] border border-[#CFD9E6] bg-[#F8FAFC] p-3 sm:grid-cols-2 lg:grid-cols-4">
                {displayedSchedule.validation_report.checks.map((c) => (
                  <div
                    key={c.rule_code}
                    className="rounded border border-[#CFD9E6] bg-white p-2.5 text-xs text-[#1E2D44]"
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {c.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-red-700 shrink-0" />
                      )}
                      <span>{c.passed ? 'Validé' : 'Échec'}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">{c.rule_name}</div>
                  </div>
                ))}
              </div>
            )}

            {!displayedSchedule || displayedSchedule.scheduled_defenses.length === 0 ? (
              <EmptyState
                title="Aucun planning généré pour le moment"
                description="Vérifiez vos étapes ci-dessus puis cliquez sur « Simuler le planning »."
                action={
                  <Button
                    disabled={solving || eligibleCount === 0 || activeRoomsCount === 0 || slots.length === 0}
                    onClick={onRunSolver}
                  >
                    {solving
                      ? 'Calcul OR-Tools...'
                      : eligibleCount === 0
                      ? 'Aucun projet éligible'
                      : activeRoomsCount === 0 || slots.length === 0
                      ? 'Configurer salles & créneaux'
                      : 'Simuler le planning'}
                  </Button>
                }
              />
            ) : filteredDefenses.length === 0 ? (
              <EmptyState
                title="Aucune soutenance trouvée"
                description="Aucune soutenance ne correspond au filtre saisi."
              />
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="space-y-2.5 md:hidden">
                  {pagedDefenses.map((d, idx) => {
                    const progLbl = getProgramLabel(d);
                    const prevProgLbl = idx > 0 ? getProgramLabel(pagedDefenses[idx - 1]) : null;
                    const showGroupHeader = progLbl !== prevProgLbl;
                    const studentsText =
                      Array.isArray(d.team_member_names) && d.team_member_names.length > 0
                        ? d.team_member_names.map((n: string) => cleanDisplayName(n)).join(' / ')
                        : cleanDisplayName(d.student_name);
                    return (
                      <React.Fragment key={d.project_id}>
                        {showGroupHeader && (
                          <div className="rounded-[5px] border border-[#C6DCF0] bg-[#EAF3FB] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] flex items-center justify-between">
                            <span>{progLbl}</span>
                            <span className="text-[11px] font-semibold text-[#2E8BC0]">
                              {programTotalsInFiltered.get(progLbl) || 0} soutenance(s)
                            </span>
                          </div>
                        )}
                        <div className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5">
                          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <div>
                              <span className="font-semibold text-[#1E2D44]">{d.date}</span>
                              <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                                {d.start_time} – {d.end_time}
                              </span>
                            </div>
                            <span className="font-semibold text-[#21385C]">{d.room_name}</span>
                          </div>

                          <div>
                            <div className="font-semibold text-[#1E2D44] leading-snug">{d.project_title}</div>
                            <div className="mt-1 text-[11px] text-slate-600">
                              Étudiant(s) : <strong>{studentsText}</strong> · Encadrant :{' '}
                              <strong>{cleanDisplayName(d.supervisor_name) || '—'}</strong>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {progLbl} · {d.domain}
                            </div>
                          </div>

                          <div className="rounded bg-[#F8FAFC] border border-slate-200/80 p-2.5 space-y-1">
                            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              Commission du jury
                            </div>
                            {d.jury_members.map((m) => (
                              <div
                                key={`${d.project_id}-${m.professor_id}`}
                                className="flex items-baseline justify-between gap-2 text-xs"
                              >
                                <span className="text-[#1E2D44]">
                                  <span className="text-[11px] text-slate-500">
                                    {t.juryRole[m.role] || m.role} :
                                  </span>{' '}
                                  <strong className="font-semibold text-[#21385C]">{cleanDisplayName(m.professor_name)}</strong>
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                  {m.compatibility_score.toFixed(0)}%
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex justify-end pt-0.5">
                            {isPreviewMode ? (
                              <span className="text-[11px] font-medium text-slate-500">Aperçu de simulation</span>
                            ) : (
                              <Button size="sm" variant="secondary" onClick={() => onEditDefenseSchedule(d)}>
                                <Pencil className="h-3 w-3" /> Modifier jury / créneau
                              </Button>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#CFD9E6]">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-36 whitespace-nowrap">Date &amp; Horaire</th>
                        <th className="p-2.5 w-40 whitespace-nowrap">Salle</th>
                        <th className="p-2.5">Projet, Filière &amp; Étudiant(s)</th>
                        <th className="p-2.5 min-w-[240px]">Commission du jury</th>
                        <th className="p-2.5 w-28 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {pagedDefenses.map((d, idx) => {
                        const progLbl = getProgramLabel(d);
                        const prevProgLbl = idx > 0 ? getProgramLabel(pagedDefenses[idx - 1]) : null;
                        const showGroupHeader = progLbl !== prevProgLbl;
                        const studentsText =
                          Array.isArray(d.team_member_names) && d.team_member_names.length > 0
                            ? d.team_member_names.map((n: string) => cleanDisplayName(n)).join(' / ')
                            : cleanDisplayName(d.student_name);
                        return (
                          <React.Fragment key={d.project_id}>
                            {showGroupHeader && (
                              <tr className="bg-[#EAF3FB] border-y border-[#C6DCF0]">
                                <td colSpan={5} className="px-3 py-1.5 text-xs font-bold text-[#1E3A5F]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{progLbl}</span>
                                    <span className="text-[11px] font-semibold text-[#2E8BC0]">
                                      {programTotalsInFiltered.get(progLbl) || 0} soutenance(s)
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                            <tr
                              className={idx % 2 === 0 ? 'bg-white hover:bg-[#F8FAFC]' : 'bg-[#F8FAFC]/60 hover:bg-[#F1F5F9]/70'}
                            >
                              <td className="p-2.5 align-top whitespace-nowrap">
                                <div className="font-semibold text-[#1E2D44]">{d.date}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {d.start_time} – {d.end_time}
                                </div>
                              </td>
                              <td className="p-2.5 align-top font-medium text-[#21385C] whitespace-nowrap">
                                {d.room_name}
                              </td>
                              <td className="p-2.5 align-top">
                                <div className="font-semibold text-[#1E2D44] leading-snug">
                                  {d.project_title}
                                </div>
                                <div className="mt-1 text-[11px] text-slate-600">
                                  <span>Étudiant(s) : <strong>{studentsText}</strong></span>
                                  <span className="mx-1.5 text-slate-300">·</span>
                                  <span>Encadrant : <strong>{cleanDisplayName(d.supervisor_name) || '—'}</strong></span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  {progLbl} · {d.domain}
                                </div>
                              </td>
                              <td className="p-2.5 align-top">
                                <div className="space-y-1">
                                  {d.jury_members.map((m) => (
                                    <div
                                      key={`${d.project_id}-${m.professor_id}`}
                                      className="flex items-baseline justify-between gap-2 text-xs"
                                    >
                                      <span className="text-[#1E2D44]">
                                        <span className="text-[11px] text-slate-500">
                                          {t.juryRole[m.role] || m.role} :
                                        </span>{' '}
                                        <strong className="font-semibold text-[#21385C]">{cleanDisplayName(m.professor_name)}</strong>
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                        {m.compatibility_score.toFixed(0)}%
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="p-2.5 align-top text-right whitespace-nowrap">
                                {isPreviewMode ? (
                                  <span className="text-[11px] font-medium text-slate-500">Aperçu</span>
                                ) : (
                                  <Button size="sm" variant="secondary" onClick={() => onEditDefenseSchedule(d)}>
                                    <Pencil className="h-3 w-3" /> Modifier
                                  </Button>
                                )}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalDefensePages > 1 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <span>
                      Affichage {(safeDefensePage - 1) * DEFENSES_PAGE_SIZE + 1}–{Math.min(safeDefensePage * DEFENSES_PAGE_SIZE, filteredDefenses.length)} sur {filteredDefenses.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={safeDefensePage <= 1}
                        onClick={() => setDefensePage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                      </Button>
                      <span className="font-medium text-[#21385C]">
                        Page {safeDefensePage} / {totalDefensePages}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={safeDefensePage >= totalDefensePages}
                        onClick={() => setDefensePage((p) => Math.min(totalDefensePages, p + 1))}
                      >
                        Suivant <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: RÈGLES DU JURY */}
      {activeSection === 'rules' && (
        <JuryRulesSection
          licenceMaxPerRoom={l3MaxRoom}
          masterMaxPerRoom={m2MaxRoom}
          baseRoomSlots={baseRoomSlots}
          neededRoomSlots={neededRoomSlots}
          licenceEvalCount={licenceEvalCount}
          masterEvalCount={masterEvalCount}
          timeLimitSec={timeLimitSec}
          excludeSup={excludeSup}
          onLicenceMaxPerRoomChange={(v) => {
            onLicenceMaxPerRoomChange(v);
            onMaxDefensesPerRoomSlotChange(Math.max(v, m2MaxRoom));
          }}
          onMasterMaxPerRoomChange={(v) => {
            onMasterMaxPerRoomChange(v);
            onMaxDefensesPerRoomSlotChange(Math.max(l3MaxRoom, v));
          }}
          onLicenceEvalChange={onLicenceEvalChange}
          onMasterEvalChange={onMasterEvalChange}
          onTimeLimitChange={onTimeLimitChange}
          onExcludeSupChange={onExcludeSupChange}
          onSaveJuryConfig={onSaveJuryConfig}
          onBackToPlanning={() => setActiveSection('planning')}
        />
      )}

      {/* TAB 3: SALLES & CRÉNEAUX */}
      {activeSection === 'resources' && (
        <JuryResourcesSection
          rooms={rooms}
          slots={slots}
          newRoomName={newRoomName}
          newRoomCap={newRoomCap}
          newRoomLoc={newRoomLoc}
          newSlotDate={newSlotDate}
          newSlotStart={newSlotStart}
          newSlotEnd={newSlotEnd}
          newSlotLabel={newSlotLabel}
          batchStartDate={batchStartDate}
          batchEndDate={batchEndDate}
          batchDailyStart={batchDailyStart}
          batchDailyEnd={batchDailyEnd}
          batchDuration={batchDuration}
          batchBreak={batchBreak}
          generatingSlots={generatingSlots}
          onAddRoom={onAddRoom}
          onToggleRoom={onToggleRoom}
          onDeleteRoom={onDeleteRoom}
          onAddSlot={onAddSlot}
          onDeleteSlot={onDeleteSlot}
          onBatchGenerateSlots={onBatchGenerateSlots}
          onNewRoomNameChange={onNewRoomNameChange}
          onNewRoomCapChange={onNewRoomCapChange}
          onNewRoomLocChange={onNewRoomLocChange}
          onNewSlotDateChange={onNewSlotDateChange}
          onNewSlotStartChange={onNewSlotStartChange}
          onNewSlotEndChange={onNewSlotEndChange}
          onNewSlotLabelChange={onNewSlotLabelChange}
          onBatchStartDateChange={onBatchStartDateChange}
          onBatchEndDateChange={onBatchEndDateChange}
          onBatchDailyStartChange={onBatchDailyStartChange}
          onBatchDailyEndChange={onBatchDailyEndChange}
          onBatchDurationChange={onBatchDurationChange}
          onBatchBreakChange={onBatchBreakChange}
        />
      )}

      {/* TAB 4: CONFLITS & CHARGE */}
      {activeSection === 'conflicts' && (
        <JuryConflictsSection
          projects={projects}
          professors={professors}
          conflicts={conflicts}
          displayedSchedule={displayedSchedule}
          isPreviewMode={isPreviewMode}
          conflictProjId={conflictProjId}
          conflictProfId={conflictProfId}
          conflictReason={conflictReason}
          onConflictProjIdChange={onConflictProjIdChange}
          onConflictProfIdChange={onConflictProfIdChange}
          onConflictReasonChange={onConflictReasonChange}
          onAddConflict={onAddConflict}
          onDeleteConflict={onDeleteConflict}
        />
      )}
    </div>
  );
};
