import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { exportSvgToPng } from './exportSvgToPng';

export interface SortedBarDatum {
  label: string;
  value: number;
}

interface Props {
  title: string;
  subtitle?: string;
  unitLabel?: string;
  data: SortedBarDatum[];
  barColor?: string;
  highlightColor?: string;
  maxItems?: number;
  exportFilename: string;
}

function truncateLabel(text: string, maxLen = 22): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export const SortedBarsChart: React.FC<Props> = ({
  title,
  subtitle,
  unitLabel = 'projets',
  data,
  barColor = '#60A5FA',
  highlightColor = '#2E8BC0',
  maxItems = 12,
  exportFilename,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [animKey, setAnimKey] = useState(0);

  const sorted = useMemo(
    () =>
      [...data]
        .filter((d) => Number(d.value) >= 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, maxItems),
    [data, maxItems]
  );

  useEffect(() => {
    setMounted(false);
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setMounted(true));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [animKey, sorted.length]);

  const maxVal = useMemo(() => Math.max(1, ...sorted.map((d) => d.value)), [sorted]);
  const avgVal = useMemo(() => {
    if (sorted.length === 0) return 0;
    return sorted.reduce((acc, d) => acc + d.value, 0) / sorted.length;
  }, [sorted]);
  const totalVal = useMemo(() => sorted.reduce((acc, d) => acc + d.value, 0), [sorted]);

  // SVG geometry
  const width = 540;
  const labelW = 148;
  const rightPad = 48;
  const topPad = 24;
  const rowH = 26;
  const barH = 16;
  const plotW = width - labelW - rightPad;
  const height = Math.max(120, topPad + sorted.length * rowH + 14);
  const avgX = labelW + (avgVal / maxVal) * plotW;

  const hovered = hoveredIdx !== null ? sorted[hoveredIdx] : null;
  const leader = sorted[0] || null;

  return (
    <div className="overflow-hidden rounded-[6px] border border-[#DCE3EC] bg-white shadow-[0_1px_2px_rgba(30,45,68,0.04)] flex flex-col">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-heading text-sm font-bold tracking-tight text-[#21385C]">{title}</h3>
          <p className="mt-0.5 text-[11px] font-medium text-[#2E415B]">
            {subtitle ||
              (leader
                ? `En tête : ${leader.label} (${leader.value} ${unitLabel}) · moy. ${avgVal.toFixed(1)}`
                : 'Aucune donnée disponible')}
          </p>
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
            disabled={sorted.length === 0}
            title="Télécharger en PNG"
            onClick={() =>
              exportSvgToPng(svgRef.current, exportFilename, {
                title,
                subtitle: leader ? `${totalVal} ${unitLabel} · moy. ${avgVal.toFixed(1)}` : undefined,
              })
            }
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE3EC] bg-white px-2 py-1 text-[11px] font-semibold text-[#2E415B] transition-colors hover:border-[#2E8BC0] hover:text-[#21385C] disabled:opacity-40"
          >
            <Download className="h-3 w-3" /> PNG
          </button>
        </div>
      </div>

      {/* SVG Plot */}
      <div className="p-3.5 sm:p-4 flex-1">
        {sorted.length === 0 ? (
          <div className="flex h-44 items-center justify-center text-xs text-slate-400">
            Aucune donnée à afficher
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
            {/* Subtle vertical grid ticks */}
            {[0, 0.5, 1].map((frac) => {
              const gx = labelW + frac * plotW;
              const tickVal = Math.round(maxVal * frac);
              return (
                <g key={frac}>
                  <line
                    x1={gx}
                    y1={topPad - 6}
                    x2={gx}
                    y2={height - 10}
                    stroke="#E2E8F0"
                    strokeDasharray={frac === 0 ? undefined : '2 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={gx}
                    y={12}
                    textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                    fill="#64748B"
                    fontSize={10}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {/* Average reference line (Chartreuse editorial signature) */}
            {sorted.length > 2 && avgVal > 0 && (
              <g>
                <line
                  x1={avgX}
                  y1={topPad - 4}
                  x2={avgX}
                  y2={height - 10}
                  stroke="#F59E0B"
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
                <text
                  x={Math.min(width - 6, avgX + 4)}
                  y={12}
                  textAnchor={avgX > width - 70 ? 'end' : 'start'}
                  fill="#B45309"
                  fontSize={9.5}
                  fontWeight={600}
                  fontFamily="Open Sans, Segoe UI, sans-serif"
                >
                  moy. {avgVal.toFixed(1)}
                </text>
              </g>
            )}

            {/* Bars */}
            {sorted.map((d, idx) => {
              const y = topPad + idx * rowH;
              const targetW = Math.max(2, (d.value / maxVal) * plotW);
              const isHovered = hoveredIdx === idx;
              const isDimmed = hoveredIdx !== null && !isHovered;
              const fill = isHovered || idx === 0 ? highlightColor : barColor;

              return (
                <g
                  key={d.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  style={{
                    cursor: 'pointer',
                    opacity: isDimmed ? 0.38 : 1,
                    transition: 'opacity 160ms ease',
                  }}
                >
                  {/* Invisible hit row for smooth hover */}
                  <rect x={0} y={y - 2} width={width} height={rowH} fill="transparent" />

                  {/* Category label */}
                  <text
                    x={labelW - 10}
                    y={y + barH / 2 + 3.5}
                    textAnchor="end"
                    fill={isHovered ? '#0F172A' : '#334155'}
                    fontSize={11}
                    fontWeight={isHovered || idx === 0 ? 700 : 500}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                  >
                    {truncateLabel(d.label)}
                  </text>

                  {/* Track */}
                  <rect
                    x={labelW}
                    y={y}
                    width={plotW}
                    height={barH}
                    rx={3}
                    fill="#F8FAFC"
                  />

                  {/* Animated Bar */}
                  <rect
                    x={labelW}
                    y={y}
                    width={mounted ? targetW : 0}
                    height={barH}
                    rx={3}
                    fill={fill}
                    style={{
                      transition: `width 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 28}ms, fill 150ms ease`,
                    }}
                  />

                  {/* Value label */}
                  <text
                    x={labelW + (mounted ? targetW : 0) + 7}
                    y={y + barH / 2 + 3.5}
                    textAnchor="start"
                    fill={isHovered ? '#21385C' : '#475569'}
                    fontSize={11}
                    fontWeight={700}
                    fontFamily="Open Sans, Segoe UI, sans-serif"
                    style={{
                      transition: `x 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 28}ms`,
                    }}
                  >
                    {d.value}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Interactive Readout Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-2 text-[11px] text-[#2E415B]">
        {hovered ? (
          <>
            <span className="truncate">
              <strong className="text-[#21385C]">{hovered.label}</strong> —{' '}
              <strong>{hovered.value}</strong> {unitLabel}
              {totalVal > 0 ? ` (${Math.round((hovered.value / totalVal) * 100)}%)` : ''}
            </span>
            <span
              className={`shrink-0 font-semibold ${
                hovered.value >= avgVal ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {hovered.value >= avgVal
                ? `+${(hovered.value - avgVal).toFixed(1)} au-dessus de la moy.`
                : `${(hovered.value - avgVal).toFixed(1)} sous la moy.`}
            </span>
          </>
        ) : (
          <>
            <span>Survolez une barre pour comparer à la moyenne</span>
            <span className="font-semibold text-[#21385C]">
              Total : {totalVal} {unitLabel}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
