import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, Building2, Calendar, CheckCircle2, ChevronLeft, ChevronRight,
  Download, Pencil, Play, Plus, Printer, ShieldAlert, SlidersHorizontal, Upload, X,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, statusBadgeVariant } from '../../../components/ui';
import { t } from '../../../i18n/fr';
import { ScheduleResponse } from '../../../types';

type JurySection = 'planning' | 'rules' | 'resources' | 'conflicts';

const DEFENSES_PAGE_SIZE = 10;

interface Props {
  projects: any[];
  professors: any[];
  rooms: any[];
  slots: any[];
  conflicts: any[];
  schedule: ScheduleResponse | null;
  jobs: any[];
  solving: boolean;
  lastSolveResult: any;
  rolesInput: string;
  licenceEvalCount: number;
  masterEvalCount: number;
  maxDefensesPerRoomSlot: number;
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
  onDismissPreview: () => void;
  onExcludeSupChange: (v: boolean) => void;
  onTimeLimitChange: (v: number) => void;
  onSaveJuryConfig: () => void;
  onRunSolver: () => void;
  onPublishSchedule: () => void;
  onEditDefenseSchedule: (defense: any) => void;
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
  projects, professors, rooms, slots, conflicts, schedule, jobs,
  solving, lastSolveResult, licenceEvalCount, masterEvalCount, maxDefensesPerRoomSlot,
  excludeSup, timeLimitSec, newRoomName, newRoomCap, newRoomLoc,
  newSlotDate, newSlotStart, newSlotEnd, newSlotLabel,
  conflictProjId, conflictProfId, conflictReason,
  batchStartDate, batchEndDate, batchDailyStart, batchDailyEnd,
  batchDuration, batchBreak, generatingSlots,
  onLicenceEvalChange, onMasterEvalChange, onMaxDefensesPerRoomSlotChange, onDismissPreview,
  onExcludeSupChange, onTimeLimitChange, onSaveJuryConfig, onRunSolver, onPublishSchedule, onEditDefenseSchedule,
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
  const [defensePage, setDefensePage] = useState(1);
  const [showValidationDetails, setShowValidationDetails] = useState(false);

  // Collapsible forms in Resources & Conflicts so lists stay uncluttered
  const [showAddRoomForm, setShowAddRoomForm] = useState(false);
  const [slotFormMode, setSlotFormMode] = useState<'none' | 'single' | 'batch'>('none');
  const [showAddConflictForm, setShowAddConflictForm] = useState(false);

  const eligibleCount = projects.filter((p) => p.defense_eligible).length;
  const activeProjectsCount = projects.filter((p) => p.status !== 'ARCHIVED').length;
  const supervisedNotEligible = projects.filter(
    (p) => Boolean(p.supervisor_id) && !p.defense_eligible && p.status !== 'ARCHIVED'
  );
  const activeRoomsCount = rooms.filter((r) => r.is_active !== false).length;
  const maxPerRoom = Math.max(1, Math.min(3, maxDefensesPerRoomSlot || 1));
  const totalRoomSlotCapacity = activeRoomsCount * slots.length * maxPerRoom;
  const capacityEnough = totalRoomSlotCapacity >= Math.max(1, eligibleCount);

  const isPreviewMode = Boolean(
    lastSolveResult?.is_preview &&
    Array.isArray(lastSolveResult?.scheduled_defenses) &&
    lastSolveResult.scheduled_defenses.length > 0
  );
  const displayedSchedule: ScheduleResponse | null = isPreviewMode ? lastSolveResult : schedule;

  const filteredDefenses = useMemo(() => {
    const list = displayedSchedule?.scheduled_defenses || [];
    const q = scheduleSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (d) =>
        (d.project_title || '').toLowerCase().includes(q) ||
        (d.student_name || '').toLowerCase().includes(q) ||
        (d.supervisor_name || '').toLowerCase().includes(q) ||
        (d.room_name || '').toLowerCase().includes(q) ||
        (d.jury_members || []).some((m) => (m.professor_name || '').toLowerCase().includes(q))
    );
  }, [displayedSchedule, scheduleSearch]);

  useEffect(() => {
    setDefensePage(1);
  }, [scheduleSearch, isPreviewMode, displayedSchedule?.scheduled_count]);

  const totalDefensePages = Math.max(1, Math.ceil(filteredDefenses.length / DEFENSES_PAGE_SIZE));
  const safeDefensePage = Math.min(defensePage, totalDefensePages);
  const pagedDefenses = filteredDefenses.slice(
    (safeDefensePage - 1) * DEFENSES_PAGE_SIZE,
    safeDefensePage * DEFENSES_PAGE_SIZE
  );

  const handlePrintSchedule = () => {
    const list = displayedSchedule?.scheduled_defenses || [];
    if (list.length === 0) return;
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const rowsHtml = list
      .map(
        (d: any) => `
        <tr>
          <td><strong>${esc(d.date)}</strong><br/><span>${esc(d.start_time)} – ${esc(d.end_time)}</span></td>
          <td><strong>${esc(d.room_name)}</strong></td>
          <td><strong>${esc(d.project_title)}</strong><br/><span>Étudiant : ${esc(d.student_name)} · Encadrant : ${esc(d.supervisor_name || '—')}</span></td>
          <td>${(d.jury_members || [])
            .map((m: any) => `${esc(t.juryRole[m.role] || m.role)} : <strong>${esc(m.professor_name)}</strong>`)
            .join('<br/>')}</td>
        </tr>`
      )
      .join('');
    const w = window.open('', '_blank', 'width=1024,height=760');
    if (!w) return;
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>Planning des Soutenances PFE</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;margin:24px;font-size:12px}
        .hdr{text-align:center;border-bottom:2px solid #2C4B7C;padding-bottom:10px;margin-bottom:16px}
        .hdr h1{margin:4px 0;font-size:16px;color:#2C4B7C;text-transform:uppercase}
        .hdr p{margin:2px 0;font-size:11px;color:#475569}
        table{width:100%;border-collapse:collapse;margin-top:8px}
        th{background:#2C4B7C;color:#fff;text-align:left;padding:7px 8px;font-size:11px;border:1px solid #cbd5e1}
        td{padding:7px 8px;border:1px solid #cbd5e1;vertical-align:top;line-height:1.4}
        tr:nth-child(even) td{background:#f8fafc}
        span{color:#475569;font-size:11px}
        .ftr{margin-top:18px;display:flex;justify-content:space-between;font-size:11px;color:#475569}
        @media print{body{margin:12px}}
      </style></head><body>
      <div class="hdr">
        <p>Université 20 Août 1955 — Skikda · Département d'Informatique</p>
        <h1>Planning Officiel des Soutenances PFE (${list.length} soutenances)</h1>
        <p>${isPreviewMode ? 'Aperçu de simulation (non encore publié)' : 'Planning validé'} · Édité le ${new Date().toLocaleDateString('fr-FR')}</p>
      </div>
      <table><thead><tr>
        <th style="width:15%">Date & Horaire</th>
        <th style="width:13%">Salle</th>
        <th style="width:42%">Projet, Étudiant & Encadrant</th>
        <th style="width:30%">Commission du Jury</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="ftr"><span>Généré par PFE CONNECT</span><span>Visa du Chef de Département : ______________________</span></div>
      <script>window.onload=function(){window.print();};</script></body></html>`);
    w.document.close();
  };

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
      badge: `${maxPerRoom}/salle`,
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
      {/* Unified Top Sub-Tabs Bar */}
      <div className="flex flex-col gap-2.5 rounded-[6px] border border-[#D8DEE6] bg-white p-2.5 sm:p-3 xl:flex-row xl:items-center xl:justify-between">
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

        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center xl:border-0 xl:pt-0">
          <Button variant="secondary" size="sm" className="w-full justify-center sm:w-auto" onClick={onOpenImport}>
            <Upload className="h-3.5 w-3.5" /> Importer CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-center sm:w-auto"
            onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}
          >
            <Download className="h-3.5 w-3.5" /> Exporter Excel
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!displayedSchedule || displayedSchedule.scheduled_defenses.length === 0}
            className="col-span-2 w-full justify-center sm:w-auto"
            onClick={handlePrintSchedule}
          >
            <Printer className="h-3.5 w-3.5" /> Imprimer / PDF
          </Button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: PLANNING (Clean action bar + Schedule only — zero clutter) */}
      {/* ================================================================= */}
      {activeSection === 'planning' && (
        <div className="space-y-4">
          {/* Compact Readiness & Action Bar (calm typography, minimal color) */}
          <div className="rounded-[6px] border border-[#D8DEE6] bg-white px-3.5 sm:px-4 py-3.5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-1.5 text-xs text-[#1E2D44]">
                <span>
                  <span className="text-slate-500">Projets éligibles :</span>{' '}
                  <strong>{eligibleCount} / {activeProjectsCount}</strong>
                </span>
                <span className="hidden sm:inline text-slate-300">|</span>
                <span className={!capacityEnough && eligibleCount > 0 ? 'text-red-700 font-semibold' : ''}>
                  <span className={!capacityEnough && eligibleCount > 0 ? 'text-red-700' : 'text-slate-500'}>
                    Capacité :
                  </span>{' '}
                  <strong>{totalRoomSlotCapacity} places</strong>{' '}
                  <span className="text-slate-500">
                    ({activeRoomsCount} salles × {slots.length} créneaux × {maxPerRoom}/salle)
                  </span>
                </span>
                <span className="hidden sm:inline text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setActiveSection('rules')}
                  className="text-left font-semibold text-[#21385C] underline decoration-slate-300 underline-offset-2 hover:text-[#1E75AD]"
                >
                  Règles ({maxPerRoom}/salle · L3:{licenceEvalCount} · M2:{masterEvalCount})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {supervisedNotEligible.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={onMarkAllEligible}>
                    Rendre tous éligibles ({supervisedNotEligible.length})
                  </Button>
                )}
                {!capacityEnough && eligibleCount > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => setActiveSection('resources')}>
                    Ajuster salles / créneaux
                  </Button>
                )}
                <Button disabled={solving} variant={isPreviewMode ? 'secondary' : 'primary'} onClick={onRunSolver}>
                  <Play className="h-3.5 w-3.5" />
                  {solving ? 'Calcul en cours...' : 'Simuler le planning'}
                </Button>
                {isPreviewMode && lastSolveResult?.validation_report?.is_valid && (
                  <Button disabled={solving} onClick={onPublishSchedule}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Publier ({lastSolveResult.scheduled_count})
                  </Button>
                )}
              </div>
            </div>

            {/* Solver diagnostics ONLY when there is a warning/error */}
            {lastSolveResult?.diagnostics?.length > 0 && (
              <div className="rounded-[5px] border border-red-200 border-l-4 border-l-red-600 bg-red-50/70 p-3 text-xs text-red-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> Impossible de planifier avec la configuration actuelle :
                </div>
                <ul className="mt-1 list-disc pl-5 space-y-0.5">
                  {lastSolveResult.diagnostics.map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Preview Notice */}
            {isPreviewMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-slate-300 border-l-4 border-l-[#3D4D6B] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#1E2D44]">
                <div>
                  <strong>Aperçu de simulation (non publié)</strong> — {lastSolveResult.scheduled_count} soutenance(s) en {lastSolveResult.execution_time_seconds}s
                  {lastSolveResult.objective_breakdown?.average_jury_compatibility_pct !== undefined
                    ? ` · Compatibilité moyenne : ${lastSolveResult.objective_breakdown.average_jury_compatibility_pct}%`
                    : ''}
                </div>
                <Button size="sm" variant="ghost" onClick={onDismissPreview}>
                  <X className="h-3.5 w-3.5" /> Fermer l&apos;aperçu
                </Button>
              </div>
            )}
          </div>

          {/* Defense Schedule Table (Clean, minimal colors, zero badge clutter) */}
          <Card
            title={
              isPreviewMode
                ? `Aperçu de la simulation (${filteredDefenses.length})`
                : `Planning des soutenances (${filteredDefenses.length})`
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {displayedSchedule && displayedSchedule.scheduled_count > 0 && displayedSchedule.validation_report && (
                  <button
                    type="button"
                    onClick={() => setShowValidationDetails((v) => !v)}
                    className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      displayedSchedule.validation_report.is_valid
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                    }`}
                    title="Afficher le détail des règles vérifiées"
                  >
                    {displayedSchedule.validation_report.is_valid ? 'Contraintes : Conforme ✓' : 'Conflits détectés ⚠'}
                  </button>
                )}
                {displayedSchedule && displayedSchedule.scheduled_defenses.length > 0 && (
                  <input
                    value={scheduleSearch}
                    onChange={(e) => setScheduleSearch(e.target.value)}
                    placeholder="Filtrer (projet, étudiant, jury, salle)..."
                    className="input-field w-full sm:w-64 text-xs py-1.5"
                  />
                )}
              </div>
            }
          >
            {/* Collapsible Constraint Validation Checks */}
            {showValidationDetails && displayedSchedule?.validation_report && (
              <div className="mb-4 grid gap-2 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] p-3 sm:grid-cols-2 lg:grid-cols-4">
                {displayedSchedule.validation_report.checks.map((c) => (
                  <div
                    key={c.rule_code}
                    className="rounded border border-[#D8DEE6] bg-white p-2.5 text-xs text-[#1E2D44]"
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
                description="Vérifiez vos règles et votre capacité puis cliquez sur « Simuler le planning »."
                action={<Button onClick={onRunSolver}>Simuler le planning</Button>}
              />
            ) : filteredDefenses.length === 0 ? (
              <EmptyState
                title="Aucune soutenance trouvée"
                description="Aucune soutenance ne correspond au filtre saisi."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) — calm, clean, zero horizontal scroll */}
                <div className="space-y-2.5 md:hidden">
                  {pagedDefenses.map((d) => (
                    <div
                      key={d.project_id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                    >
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
                          Étudiant : <strong>{d.student_name}</strong> · Encadrant :{' '}
                          <strong>{d.supervisor_name || '—'}</strong>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {(d as any).academic_level === 'L3' ? 'Licence 3' : 'Master 2'} · {d.domain}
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
                              <strong className="font-semibold text-[#21385C]">{m.professor_name}</strong>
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
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-36 whitespace-nowrap">Date &amp; Horaire</th>
                        <th className="p-2.5 w-40 whitespace-nowrap">Salle</th>
                        <th className="p-2.5">Projet &amp; Étudiant</th>
                        <th className="p-2.5 min-w-[240px]">Commission du jury</th>
                        <th className="p-2.5 w-28 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {pagedDefenses.map((d, idx) => (
                        <tr
                          key={d.project_id}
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
                              <span>Étudiant : <strong>{d.student_name}</strong></span>
                              <span className="mx-1.5 text-slate-300">·</span>
                              <span>Encadrant : <strong>{d.supervisor_name || '—'}</strong></span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {(d as any).academic_level === 'L3' ? 'Licence 3' : 'Master 2'} · {d.domain}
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
                                    <strong className="font-semibold text-[#21385C]">{m.professor_name}</strong>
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
                      ))}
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

      {/* ================================================================= */}
      {/* TAB 2: RÈGLES DU JURY (Dedicated, spacious configuration screen)  */}
      {/* ================================================================= */}
      {activeSection === 'rules' && (
        <Card
          title="Règles de composition des jurys & capacité des salles"
          actions={
            <Button size="sm" onClick={onSaveJuryConfig}>
              Enregistrer la configuration
            </Button>
          }
        >
          <div className="space-y-6">
            {/* Block 1: Parallel Defenses per Room (1 to 3) */}
            <div className="space-y-3 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                    1. Nombre de soutenances simultanées par salle (Min : 1 · Max : 3)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Définissez combien de groupes et de jurys distincts peuvent soutenir en parallèle dans une même salle sur le même créneau.
                  </p>
                </div>
                <Badge variant="navy">
                  Capacité totale : {totalRoomSlotCapacity} place(s)
                </Badge>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {[
                  {
                    val: 1,
                    title: '1 soutenance / salle',
                    sub: 'Mode classique',
                    desc: '1 seul jury et 1 seul groupe d’étudiants par salle et par créneau.',
                  },
                  {
                    val: 2,
                    title: '2 soutenances / salle',
                    sub: 'Mode parallèle',
                    desc: 'Jusqu’à 2 jurys distincts et 2 groupes simultanément dans la même salle.',
                  },
                  {
                    val: 3,
                    title: '3 soutenances / salle',
                    sub: 'Mode intensif (Max)',
                    desc: 'Jusqu’à 3 jurys distincts et 3 groupes simultanément dans la même salle.',
                  },
                ].map((opt) => {
                  const selected = maxPerRoom === opt.val;
                  return (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => onMaxDefensesPerRoomSlotChange(opt.val)}
                      className={`rounded-[6px] border p-4 text-left transition-all ${
                        selected
                          ? 'border-[#2C4B7C] bg-[#3D4D6B] text-white shadow-sm'
                          : 'border-[#D8DEE6] bg-white text-[#1E2D44] hover:border-[#2C4B7C]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{opt.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            selected ? 'bg-white/20 text-white' : 'bg-[#EBF6FC] text-[#21385C]'
                          }`}
                        >
                          {opt.sub}
                        </span>
                      </div>
                      <p className={`mt-1.5 text-xs ${selected ? 'text-slate-200' : 'text-slate-600'}`}>
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Block 2: Evaluators & Solver Rules */}
            <div className="space-y-3 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-[#21385C]">
                2. Composition des commissions &amp; paramètres du solveur
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="label-field">Évaluateurs Licence 3</label>
                  <input
                    type="number" min={1} max={4}
                    value={licenceEvalCount}
                    onChange={(e) => onLicenceEvalChange(Number(e.target.value))}
                    className="input-field bg-white"
                  />
                </div>
                <div>
                  <label className="label-field">Évaluateurs Master 2</label>
                  <input
                    type="number" min={1} max={4}
                    value={masterEvalCount}
                    onChange={(e) => onMasterEvalChange(Number(e.target.value))}
                    className="input-field bg-white"
                  />
                </div>
                <div>
                  <label className="label-field">Temps limite du solveur (s)</label>
                  <input
                    type="number" min={1} max={60}
                    value={timeLimitSec}
                    onChange={(e) => onTimeLimitChange(Number(e.target.value))}
                    className="input-field bg-white"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#21385C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excludeSup}
                      onChange={(e) => onExcludeSupChange(e.target.checked)}
                      className="h-4 w-4 accent-[#3D4D6B]"
                    />
                    Exclure l&apos;encadrant du jury
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <span className="text-xs text-slate-600">
                Un enseignant ou un étudiant n&apos;est jamais affecté à deux soutenances au même créneau, même en mode parallèle.
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setActiveSection('planning')}>
                  Retour au Planning
                </Button>
                <Button size="sm" onClick={onSaveJuryConfig}>
                  Enregistrer la configuration
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* ================================================================= */}
      {/* TAB 3: SALLES & CRÉNEAUX (Clean lists, forms collapsible)         */}
      {/* ================================================================= */}
      {activeSection === 'resources' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Rooms */}
          <Card
            title={`Salles (${rooms.length})`}
            actions={
              <Button
                size="sm"
                variant={showAddRoomForm ? 'secondary' : 'primary'}
                onClick={() => setShowAddRoomForm((v) => !v)}
              >
                {showAddRoomForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Annuler
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Ajouter une salle
                  </>
                )}
              </Button>
            }
          >
            <div className="space-y-3">
              {showAddRoomForm && (
                <form onSubmit={onAddRoom} className="space-y-2 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-3">
                  <input
                    required value={newRoomName}
                    onChange={(e) => onNewRoomNameChange(e.target.value)}
                    placeholder="Nom de la salle (ex. Salle C4)"
                    className="input-field bg-white text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min={5} value={newRoomCap}
                      onChange={(e) => onNewRoomCapChange(Number(e.target.value))}
                      placeholder="Capacité" className="input-field bg-white text-xs" />
                    <input value={newRoomLoc}
                      onChange={(e) => onNewRoomLocChange(e.target.value)}
                      placeholder="Bâtiment / Bloc" className="input-field bg-white text-xs" />
                  </div>
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="h-3.5 w-3.5" /> Enregistrer la salle
                  </Button>
                </form>
              )}

              <div className="space-y-2">
                {rooms.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#21385C] truncate">{r.name}</div>
                      <div className="text-[11px] text-slate-500">{r.location} · {r.capacity} places</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleRoom(r.id)}
                        title={r.is_active ? 'Désactiver la salle' : 'Activer la salle'}
                        className="cursor-pointer"
                      >
                        <Badge variant={r.is_active ? 'green' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoom(r.id)}
                        className="text-slate-400 hover:text-red-700 px-1"
                        title="Supprimer la salle"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Slots */}
          <Card
            title={`Créneaux (${slots.length})`}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={slotFormMode === 'single' ? 'primary' : 'secondary'}
                  onClick={() => setSlotFormMode((m) => (m === 'single' ? 'none' : 'single'))}
                >
                  <Plus className="h-3.5 w-3.5" /> 1 créneau
                </Button>
                <Button
                  size="sm"
                  variant={slotFormMode === 'batch' ? 'primary' : 'secondary'}
                  onClick={() => setSlotFormMode((m) => (m === 'batch' ? 'none' : 'batch'))}
                >
                  <Calendar className="h-3.5 w-3.5" /> En lot
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              {slotFormMode === 'single' && (
                <form onSubmit={onAddSlot} className="space-y-2 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-3">
                  <div className="text-[11px] font-bold text-[#21385C]">Ajouter un créneau individuel</div>
                  <input type="date" required value={newSlotDate}
                    onChange={(e) => onNewSlotDateChange(e.target.value)} className="input-field bg-white text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="time" required value={newSlotStart}
                      onChange={(e) => onNewSlotStartChange(e.target.value)} className="input-field bg-white text-xs" />
                    <input type="time" required value={newSlotEnd}
                      onChange={(e) => onNewSlotEndChange(e.target.value)} className="input-field bg-white text-xs" />
                  </div>
                  <input value={newSlotLabel}
                    onChange={(e) => onNewSlotLabelChange(e.target.value)}
                    placeholder="Libellé du créneau" className="input-field bg-white text-xs" />
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="h-3.5 w-3.5" /> Ajouter le créneau
                  </Button>
                </form>
              )}

              {slotFormMode === 'batch' && (
                <form onSubmit={onBatchGenerateSlots} className="space-y-2 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-3">
                  <div className="text-[11px] font-bold text-[#21385C]">Génération rapide de créneaux en lot</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="date" required aria-label="Date début lot" value={batchStartDate}
                      onChange={(e) => onBatchStartDateChange(e.target.value)} className="input-field bg-white text-xs" />
                    <input type="date" required aria-label="Date fin lot" value={batchEndDate}
                      onChange={(e) => onBatchEndDateChange(e.target.value)} className="input-field bg-white text-xs" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="time" required aria-label="Heure début" value={batchDailyStart}
                      onChange={(e) => onBatchDailyStartChange(e.target.value)} className="input-field bg-white text-xs" />
                    <input type="time" required aria-label="Heure fin" value={batchDailyEnd}
                      onChange={(e) => onBatchDailyEndChange(e.target.value)} className="input-field bg-white text-xs" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="number" min={15} max={180} aria-label="Durée (min)" value={batchDuration}
                      onChange={(e) => onBatchDurationChange(Number(e.target.value))}
                      placeholder="Durée (min)" className="input-field bg-white text-xs" />
                    <input type="number" min={0} max={60} aria-label="Pause (min)" value={batchBreak}
                      onChange={(e) => onBatchBreakChange(Number(e.target.value))}
                      placeholder="Pause (min)" className="input-field bg-white text-xs" />
                  </div>
                  <Button type="submit" size="sm" disabled={generatingSlots} className="w-full">
                    <Calendar className="h-3.5 w-3.5" />
                    {generatingSlots ? 'Génération...' : 'Générer les créneaux'}
                  </Button>
                </form>
              )}

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {slots.map((s) => (
                  <div key={s.id} className="flex items-start justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#21385C]">{s.date} · {s.start_time}–{s.end_time}</div>
                      <div className="text-[11px] text-slate-500 truncate">{s.label}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSlot(s.id)}
                      className="text-slate-400 hover:text-red-700 px-1 shrink-0"
                      title="Supprimer le créneau"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: CONFLITS & CHARGE                                          */}
      {/* ================================================================= */}
      {activeSection === 'conflicts' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Conflicts */}
            <div className="min-w-0 lg:col-span-5">
              <Card
                title={`Conflits d'intérêt (${conflicts.length})`}
                actions={
                  <Button
                    size="sm"
                    variant={showAddConflictForm ? 'secondary' : 'primary'}
                    onClick={() => setShowAddConflictForm((v) => !v)}
                  >
                    {showAddConflictForm ? (
                      <>
                        <X className="h-3.5 w-3.5" /> Annuler
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" /> Déclarer
                      </>
                    )}
                  </Button>
                }
              >
                <div className="space-y-3">
                  {showAddConflictForm && (
                    <form onSubmit={onAddConflict} className="space-y-2 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-3">
                      <select value={conflictProjId}
                        onChange={(e) => onConflictProjIdChange(Number(e.target.value))}
                        className="input-field bg-white text-xs">
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>#{p.id} {p.title.slice(0, 42)}</option>
                        ))}
                      </select>
                      <select value={conflictProfId}
                        onChange={(e) => onConflictProfIdChange(Number(e.target.value))}
                        className="input-field bg-white text-xs">
                        {professors.map((p) => (
                          <option key={p.id} value={p.id}>{p.full_name}</option>
                        ))}
                      </select>
                      <input required minLength={3} value={conflictReason}
                        onChange={(e) => onConflictReasonChange(e.target.value)}
                        placeholder="Motif du conflit d'intérêt..."
                        className="input-field bg-white text-xs" />
                      <Button type="submit" size="sm" className="w-full">
                        <Plus className="h-3.5 w-3.5" /> Enregistrer la restriction
                      </Button>
                    </form>
                  )}

                  {conflicts.length === 0 ? (
                    <EmptyState
                      title="Aucun conflit d'intérêt déclaré"
                      description="Utilisez « Déclarer » pour empêcher un enseignant de siéger dans un jury précis."
                    />
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {conflicts.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start justify-between gap-2 rounded border border-red-200 bg-red-50/40 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#21385C] truncate">{c.professor_name}</div>
                            <div className="text-[11px] text-slate-600 truncate">{c.project_title}</div>
                            <div className="text-[11px] text-red-800">{c.reason}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteConflict(c.id)}
                            className="text-slate-400 hover:text-red-700"
                            title="Supprimer"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Jury Workload Chart */}
            <div className="min-w-0 lg:col-span-7">
              <Card title={isPreviewMode ? 'Charge de jurys — Aperçu simulation (Top 15)' : 'Charge de jurys (Top 15)'}>
                {displayedSchedule && displayedSchedule.workload_distribution && displayedSchedule.workload_distribution.length > 0 ? (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...displayedSchedule.workload_distribution]
                          .sort((a, b) => b.assigned_jury_count - a.assigned_jury_count)
                          .slice(0, 15)}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="full_name"
                          tick={{ fontSize: 10 }}
                          tickFormatter={(v: string) => v.replace(' [Fictif]', '')}
                          angle={-25}
                          textAnchor="end"
                          height={75}
                        />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="assigned_jury_count" name="Jurys affectés" fill="#0D7377" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="maximum_jury_capacity" name="Capacité maximale" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState
                    title="Aucune charge de jury calculée"
                    description="Lancez une simulation dans l'onglet « Planning » pour visualiser la répartition des jurys."
                  />
                )}
              </Card>
            </div>
          </div>

          {/* Jobs History */}
          {jobs.length > 0 && (
            <Card title="Historique des planifications">
              {/* Mobile Card View (< md) */}
              <div className="space-y-2 md:hidden">
                {jobs.slice(0, 8).map((j) => (
                  <div
                    key={j.id}
                    className="rounded-[6px] border border-[#D8DEE6] bg-white p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#21385C]">Job #{j.id} · {j.job_type}</span>
                      <Badge variant={statusBadgeVariant(j.status)}>{j.status}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                      <span>Solveur : <strong>{j.solver_status || '—'}</strong></span>
                      <span>Planifiés : <strong>{j.scheduled_count ?? '—'}</strong></span>
                      <span>Durée : <strong>{j.execution_time !== null ? `${j.execution_time}s` : '—'}</strong></span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="univ-table-head text-white">
                      <th className="p-2.5">Job #</th>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">Statut</th>
                      <th className="p-2.5">Solveur</th>
                      <th className="p-2.5">Planifiés</th>
                      <th className="p-2.5">Durée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {jobs.slice(0, 8).map((j) => (
                      <tr key={j.id} className="hover:bg-[#F8FAFC]">
                        <td className="p-2.5 font-mono">#{j.id}</td>
                        <td className="p-2.5">{j.job_type}</td>
                        <td className="p-2.5">
                          <Badge variant={statusBadgeVariant(j.status)}>{j.status}</Badge>
                        </td>
                        <td className="p-2.5">{j.solver_status || '—'}</td>
                        <td className="p-2.5">{j.scheduled_count ?? '—'}</td>
                        <td className="p-2.5">{j.execution_time !== null ? `${j.execution_time}s` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
