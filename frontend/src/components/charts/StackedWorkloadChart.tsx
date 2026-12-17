import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { exportSvgToPng } from './exportSvgToPng';

export interface WorkloadDatum {
  name: string;
  current: number;
  remaining: number;
  capacity?: number;
}

interface Props {
  title: string;
  data: WorkloadDatum[];
  maxItems?: number;
  exportFilename: string;
  usedLabel?: string;
  freeLabel?: string;
  emptyLabel?: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
}

function shortName(full: string, maxLen = 20): string {
  const clean = full.replace(/\s*\[Fictif\]/gi, '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export const StackedWorkloadChart: React.FC<Props> = ({
  title,
  data,
  maxItems = 12,
  exportFilename,
  usedLabel = 'Encadrés',
  freeLabel = 'Libre',
  emptyLabel = "Aucune donnée d'encadrement",
  subtitle,
  headerExtra,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [animKey, setAnimKey] = useState(0);

  const items = useMemo(
    () =>
      [...data]
        .map((d) => ({
          ...d,
          total: Math.max(d.capacity ?? d.current + d.remaining, d.current + d.remaining, 1),
        }))
        .sort((a, b) => b.current - a.current || b.total - a.total)
        .slice(0, maxItems),
    [data, maxItems]
  );

  useEffect(() => {
    setMounted(false);
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setMounted(true));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [animKey, items.length]);

  const maxCap = useMemo(() => Math.max(1, ...items.map((d) => d.total)), [items]);
  const fullCount = useMemo(() => items.filter((d) => d.remaining <= 0).length, [items]);

  const width = 540;
  const labelW = 148;
  const rightPad = 56;
  const topPad = 22;
  const rowH = 25;
  const barH = 15;
  const plotW = width - labelW - rightPad;
  const height = Math.max(120, topPad + items.length * rowH + 12);

  const hovered = hoveredIdx !== null ? items[hoveredIdx] : null;

  return (
    <div className="overflow-hidden rounded-[6px] border border-[#DCE3EC] bg-white shadow-[0_1px_2px_rgba(30,45,68,0.04)] flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-heading text-sm font-bold tracking-tight text-[#21385C]">{title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#2E415B]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#60A5FA]" /> {usedLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#34D399]" /> {freeLabel}
            </span>
            {fullCount > 0 && (
              <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F87171]" /> {fullCount} complet(s)
              </span>
            )}
            {headerExtra}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Rejouer l'animation"
            aria-label="Rejouer l'animation"
            onClick={() => setAnimKey((k) => k + 1)}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE3EC] bg-white px-2 py-1 text-[11px] font-semibold text-[#2E415B] transition-colors hover:border-[#2E8BC0] hover:text-[#21385C]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={items.length === 0}
            title="Télécharger en PNG"
            onClick={() =>
              exportSvgToPng(svgRef.current, exportFilename, {
                title,
                subtitle: subtitle ?? `Top ${items.length} enseignants — ${usedLabel} vs ${freeLabel}`,
              })
            }
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE3EC] bg-white px-2 py-1 text-[11px] font-semibold text-[#2E415B] transition-colors hover:border-[#2E8BC0] hover:text-[#21385C] disabled:opacity-40"
          >
            <Download className="h-3 w-3" /> PNG
          </button>
        </div>
      </div>

      {/* SVG Stacked Bars */}
      <div className="p-3.5 sm:p-4 flex-1">
        {items.length === 0 ? (
          <div className="flex h-44 items-center justify-center text-xs text-slate-400">
            {emptyLabel}
          </div>
        ) : (
          <svg
            key={animKey}
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label={title}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {[0, 0.5, 1].map((frac) => {
              const gx = labelW + frac * plotW;
              return (
                <g key={frac}>
                  <line
                    x1={gx}
                    y1={topPad - 4}
                    x2={gx}
                    y2={height - 8}
                    stroke="#E2E8F0"
                    strokeDasharray={frac === 0 ? undefined : '2 3'}
                  />
                  <text
                    x={gx}
                    y={12}
                    textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                    fill="#64748B"
                    fontSize={10}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                  >
                    {Math.round(maxCap * frac)}
                  </text>
                </g>
              );
            })}

            {items.map((d, idx) => {
              const y = topPad + idx * rowH;
              const curW = (d.current / maxCap) * plotW;
              const remW = (Math.max(0, d.remaining) / maxCap) * plotW;
              const isFull = d.remaining <= 0;
              const isHigh = !isFull && d.current / d.total >= 0.8;
              const curColor = isFull ? '#F87171' : isHigh ? '#FBBF24' : '#60A5FA';
              const isHovered = hoveredIdx === idx;
              const isDimmed = hoveredIdx !== null && !isHovered;

              return (
                <g
                  key={d.name}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  style={{
                    cursor: 'pointer',
                    opacity: isDimmed ? 0.38 : 1,
                    transition: 'opacity 160ms ease',
                  }}
                >
                  <rect x={0} y={y - 2} width={width} height={rowH} fill="transparent" />

                  <text
                    x={labelW - 10}
                    y={y + barH / 2 + 3.5}
                    textAnchor="end"
                    fill={isHovered ? '#0F172A' : '#334155'}
                    fontSize={11}
                    fontWeight={isHovered ? 700 : 500}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                  >
                    {shortName(d.name)}
                  </text>

                  {/* Current supervision bar */}
                  {d.current > 0 && (
                    <rect
                      x={labelW}
                      y={y}
                      width={mounted ? Math.max(2, curW) : 0}
                      height={barH}
                      rx={remW > 0 ? 2 : 3}
                      fill={curColor}
                      style={{
                        transition: `width 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 24}ms`,
                      }}
                    />
                  )}

                  {/* Free capacity bar */}
                  {d.remaining > 0 && (
                    <rect
                      x={labelW + (mounted ? curW + (d.current > 0 ? 1.5 : 0) : 0)}
                      y={y}
                      width={mounted ? Math.max(2, remW - (d.current > 0 ? 1.5 : 0)) : 0}
                      height={barH}
                      rx={2}
                      fill="#86EFAC"
                      style={{
                        transition: `width 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 24 + 80}ms, x 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 24}ms`,
                      }}
                    />
                  )}

                  {/* Ratio text */}
                  <text
                    x={labelW + (mounted ? curW + remW : 0) + 7}
                    y={y + barH / 2 + 3.5}
                    textAnchor="start"
                    fill={isFull ? '#DC2626' : isHigh ? '#B45309' : '#047857'}
                    fontSize={10.5}
                    fontWeight={700}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                    style={{
                      transition: `x 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 24}ms`,
                    }}
                  >
                    {d.current}/{d.total}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-2 text-[11px] text-[#2E415B]">
        {hovered ? (
          <>
            <span className="truncate">
              <strong className="text-[#21385C]">{hovered.name}</strong> —{' '}
              <strong>
                {hovered.current}/{hovered.total}
              </strong>{' '}
              ({Math.round((hovered.current / hovered.total) * 100)}%)
            </span>
            <span
              className={`shrink-0 font-semibold ${
                hovered.remaining <= 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {hovered.remaining <= 0
                ? 'Capacité complète'
                : `${hovered.remaining} place(s) libre(s)`}
            </span>
          </>
        ) : (
          <>
            <span>Survolez un enseignant pour le détail</span>
            <span className="font-semibold text-[#21385C]">Top {items.length}</span>
          </>
        )}
      </div>
    </div>
  );
};
