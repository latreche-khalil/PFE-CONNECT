import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Clock, Lock } from 'lucide-react';
import { Badge, Card } from './ui';

export interface PfeCalendarPhase {
  key: string;
  label: string;
  start_date: string;
  end_date: string;
  description?: string;
  status: 'OPEN' | 'UPCOMING' | 'CLOSED';
  days_remaining: number | null;
  days_until_start: number | null;
}

export interface PfeCalendarData {
  today: string;
  enforce_deadlines: boolean;
  phases: PfeCalendarPhase[];
}

const FRENCH_MONTHS = [
  '',
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const parts = (iso || '').split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatDateLongFr(iso: string): string {
  const parsed = parseIsoParts(iso);
  if (!parsed) return iso || '—';
  return `${parsed.day} ${FRENCH_MONTHS[parsed.month]} ${parsed.year}`;
}

export function formatDateRangeFr(startIso: string, endIso: string): string {
  const s = parseIsoParts(startIso);
  const e = parseIsoParts(endIso);
  if (!s || !e) {
    if (!startIso && !endIso) return '—';
    return `${formatDateLongFr(startIso)} → ${formatDateLongFr(endIso)}`;
  }
  if (s.year === e.year && s.month === e.month && s.day === e.day) {
    return `Le ${s.day} ${FRENCH_MONTHS[s.month]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `Du ${s.day} ${FRENCH_MONTHS[s.month]} au ${e.day} ${FRENCH_MONTHS[e.month]} ${e.year}`;
  }
  return `Du ${s.day} ${FRENCH_MONTHS[s.month]} ${s.year} au ${e.day} ${FRENCH_MONTHS[e.month]} ${e.year}`;
}

export function getPhaseStatusBadge(status: PfeCalendarPhase['status']): {
  label: string;
  variant: 'green' | 'teal' | 'red';
} {
  if (status === 'OPEN') return { label: 'En cours', variant: 'green' };
  if (status === 'CLOSED') return { label: 'Terminée', variant: 'red' };
  return { label: 'À venir', variant: 'teal' };
}

export const CampaignCalendarCard: React.FC<{
  calendar: PfeCalendarData | null;
  highlightKey?: string;
  defaultExpanded?: boolean;
}> = ({ calendar, highlightKey, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  if (!calendar || !calendar.phases?.length) return null;

  const activePhase =
    calendar.phases.find((p) => p.key === highlightKey) ||
    calendar.phases.find((p) => p.status === 'OPEN') ||
    calendar.phases.find((p) => p.status === 'UPCOMING') ||
    calendar.phases[0];
  const activeBadge = getPhaseStatusBadge(activePhase.status);

  return (
    <Card
      title={`Calendrier PFE (${calendar.phases.length} étapes)`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {calendar.enforce_deadlines && (
            <Badge variant="amber">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> Mode strict
              </span>
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#2C4B7C] hover:bg-slate-100 transition-colors"
          >
            {expanded ? (
              <>
                Réduire <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Voir tout le calendrier <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      }
    >
      {!expanded ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#2C4B7C]">{activePhase.label}</span>
            <span className="inline-flex items-center gap-1 text-[#1E3A5F]">
              <Calendar className="h-3.5 w-3.5 text-[#0D6EFD] shrink-0" />
              {formatDateRangeFr(activePhase.start_date, activePhase.end_date)}
            </span>
          </div>
          <Badge variant={activeBadge.variant}>{activeBadge.label}</Badge>
        </div>
      ) : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {calendar.phases.map((p, idx) => {
          const isOpen = p.status === 'OPEN';
          const isClosed = p.status === 'CLOSED';
          const isHighlighted = highlightKey === p.key;
          const badge = getPhaseStatusBadge(p.status);

          return (
            <div
              key={p.key}
              className={`rounded-[6px] border p-3 text-xs transition-colors ${
                isHighlighted
                  ? 'border-[#0D6EFD] bg-[#EFF6FF]/70 ring-1 ring-[#0D6EFD]/25'
                  : isOpen
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : isClosed
                  ? 'border-slate-200 bg-slate-50/80 opacity-85'
                  : 'border-[#D8DEE6] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-[#2C4B7C] leading-snug">
                  {idx + 1}. {p.label}
                </span>
                <Badge variant={badge.variant}>{badge.label}</Badge>
              </div>
              <div className="mt-2 flex items-center gap-1.5 font-semibold text-[#1E3A5F]">
                <Calendar className="h-3.5 w-3.5 text-[#0D6EFD] shrink-0" />
                <span>{formatDateRangeFr(p.start_date, p.end_date)}</span>
              </div>
              {p.description ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                  {p.description}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      )}
    </Card>
  );
};

export const PhaseDeadlineBanner: React.FC<{
  calendar: PfeCalendarData | null;
  phaseKey: string;
}> = ({ calendar, phaseKey }) => {
  if (!calendar) return null;
  const phase = calendar.phases.find((p) => p.key === phaseKey);
  if (!phase) return null;

  const isClosed = phase.status === 'CLOSED';
  const isUpcoming = phase.status === 'UPCOMING';
  const badge = getPhaseStatusBadge(phase.status);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-l-4 px-4 py-2 text-xs ${
        isClosed
          ? 'border-red-200 border-l-red-600 bg-red-50/70 text-red-900'
          : isUpcoming
          ? 'border-amber-200 border-l-amber-500 bg-amber-50/70 text-amber-900'
          : 'border-[#B6D4FE] border-l-[#0D6EFD] bg-[#EFF6FF]/70 text-[#1E3A5F]'
      }`}
    >
      <div className="flex items-center gap-2">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>{phase.label} :</strong> {formatDateRangeFr(phase.start_date, phase.end_date)}
          {calendar.enforce_deadlines && (isClosed || isUpcoming) ? ' · Hors période' : ''}
        </span>
      </div>
      <Badge variant={phase.status === 'OPEN' ? 'green' : isClosed ? 'red' : 'amber'}>
        {badge.label}
      </Badge>
    </div>
  );
};
