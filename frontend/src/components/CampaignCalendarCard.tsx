import React from 'react';
import { Calendar, Clock, Lock } from 'lucide-react';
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

function formatDateFr(iso: string): string {
  const parts = (iso || '').split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const CampaignCalendarCard: React.FC<{
  calendar: PfeCalendarData | null;
  highlightKey?: string;
}> = ({ calendar, highlightKey }) => {
  if (!calendar || !calendar.phases?.length) return null;

  return (
    <Card
      title="Calendrier PFE"
      actions={
        calendar.enforce_deadlines ? (
          <Badge variant="amber">
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> Mode strict
            </span>
          </Badge>
        ) : undefined
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {calendar.phases.map((p, idx) => {
          const isOpen = p.status === 'OPEN';
          const isClosed = p.status === 'CLOSED';
          const isHighlighted = highlightKey === p.key;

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
                <Badge variant={isOpen ? 'green' : isClosed ? 'red' : 'teal'}>
                  {isOpen
                    ? p.days_remaining === 0
                      ? 'Dernier jour'
                      : `J-${p.days_remaining}`
                    : isClosed
                    ? 'Clôturée'
                    : `Dans ${p.days_until_start} j`}
                </Badge>
              </div>
              <div className="mt-2 flex items-center gap-1.5 font-medium text-[#374A67]">
                <Calendar className="h-3.5 w-3.5 text-[#0D6EFD] shrink-0" />
                <span>
                  {formatDateFr(p.start_date)} → {formatDateFr(p.end_date)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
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
          <strong>{phase.label} :</strong> {formatDateFr(phase.start_date)} →{' '}
          {formatDateFr(phase.end_date)}
          {calendar.enforce_deadlines && (isClosed || isUpcoming) ? ' · Hors période' : ''}
        </span>
      </div>
      <Badge variant={phase.status === 'OPEN' ? 'green' : isClosed ? 'red' : 'amber'}>
        {phase.status === 'OPEN'
          ? `Ouverte · J-${phase.days_remaining}`
          : isClosed
          ? 'Clôturée'
          : `Dans ${phase.days_until_start} j`}
      </Badge>
    </div>
  );
};
