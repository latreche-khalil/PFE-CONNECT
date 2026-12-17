import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { exportSvgToPng } from './exportSvgToPng';

export interface DonutSliceDatum {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface Props {
  title: string;
  subtitle?: string;
  unitLabel?: string;
  data: DonutSliceDatum[];
  exportFilename: string;
}

export const EditorialDonutChart: React.FC<Props> = ({
  title,
  subtitle,
  unitLabel = 'projets',
  data,
  exportFilename,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [animKey, setAnimKey] = useState(0);

  const slices = useMemo(
    () => data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value),
    [data]
  );
  const total = useMemo(() => slices.reduce((acc, s) => acc + s.value, 0), [slices]);

  useEffect(() => {
    setMounted(false);
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setMounted(true));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [animKey, slices.length]);

  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 74;
  const strokeW = 26;
  const circumference = 2 * Math.PI * radius;

  const arcData = useMemo(() => {
    let offset = 0;
    const gap = slices.length > 1 ? 2.5 : 0;
    return slices.map((s) => {
      const frac = total > 0 ? s.value / total : 0;
      const rawLen = frac * circumference;
      const dashLen = Math.max(0, rawLen - gap);
      const item = {
        ...s,
        pct: total > 0 ? Math.round(frac * 100) : 0,
        dashLen,
        dashOffset: -offset,
      };
      offset += rawLen;
      return item;
    });
  }, [slices, total, circumference]);

  const activeSlice = hoveredKey ? arcData.find((a) => a.key === hoveredKey) || null : null;

  return (
    <div className="overflow-hidden rounded-[6px] border border-[#DCE3EC] bg-white shadow-[0_1px_2px_rgba(30,45,68,0.04)] flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-heading text-sm font-bold tracking-tight text-[#21385C]">{title}</h3>
          <p className="mt-0.5 text-[11px] font-medium text-[#2E415B]">
            {subtitle || `${total} ${unitLabel} répartis en ${slices.length} statut(s)`}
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
            disabled={slices.length === 0}
            title="Télécharger en PNG"
            onClick={() =>
              exportSvgToPng(svgRef.current, exportFilename, {
                title,
                subtitle: `${total} ${unitLabel}`,
              })
            }
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE3EC] bg-white px-2 py-1 text-[11px] font-semibold text-[#2E415B] transition-colors hover:border-[#2E8BC0] hover:text-[#21385C] disabled:opacity-40"
          >
            <Download className="h-3 w-3" /> PNG
          </button>
        </div>
      </div>

      {/* Body: Donut SVG + Interactive Legend */}
      <div className="p-4 flex-1 flex flex-col sm:flex-row items-center justify-center gap-5">
        {slices.length === 0 ? (
          <div className="flex h-44 items-center justify-center text-xs text-slate-400">
            Aucune donnée à afficher
          </div>
        ) : (
          <>
            <div className="shrink-0">
              <svg
                key={animKey}
                ref={svgRef}
                viewBox={`0 0 ${size} ${size}`}
                className="h-48 w-48 select-none"
                role="img"
                aria-label={title}
                onMouseLeave={() => setHoveredKey(null)}
              >
                {/* Background ring */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth={strokeW}
                />

                {/* Slices */}
                <g transform={`rotate(-90 ${cx} ${cy})`}>
                  {arcData.map((seg, idx) => {
                    const isHovered = hoveredKey === seg.key;
                    const isDimmed = hoveredKey !== null && !isHovered;
                    return (
                      <circle
                        key={seg.key}
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? strokeW + 4 : strokeW}
                        strokeDasharray={`${mounted ? seg.dashLen : 0} ${circumference}`}
                        strokeDashoffset={seg.dashOffset}
                        onMouseEnter={() => setHoveredKey(seg.key)}
                        style={{
                          cursor: 'pointer',
                          opacity: isDimmed ? 0.35 : 1,
                          transition: `stroke-dasharray 500ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 45}ms, stroke-width 150ms ease, opacity 150ms ease`,
                        }}
                      />
                    );
                  })}
                </g>

                {/* Center KPI Readout */}
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill="#21385C"
                  fontSize={24}
                  fontWeight={800}
                  fontFamily="Jost, Open Sans, sans-serif"
                >
                  {activeSlice ? activeSlice.value : total}
                </text>
                <text
                  x={cx}
                  y={cy + 14}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize={10.5}
                  fontWeight={600}
                  fontFamily="Open Sans, Segoe UI, sans-serif"
                >
                  {activeSlice ? `${activeSlice.pct}%` : unitLabel}
                </text>
              </svg>
            </div>

            {/* Clean Interactive Legend */}
            <div className="w-full flex-1 space-y-1.5 text-xs">
              {arcData.map((seg) => {
                const isHovered = hoveredKey === seg.key;
                const isDimmed = hoveredKey !== null && !isHovered;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onMouseEnter={() => setHoveredKey(seg.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className={`flex w-full items-center justify-between gap-2 rounded-[5px] border px-2.5 py-1.5 text-left transition-all ${
                      isHovered
                        ? 'border-[#2E8BC0] bg-[#F8FAFC]'
                        : 'border-transparent hover:bg-[#F8FAFC]'
                    }`}
                    style={{ opacity: isDimmed ? 0.45 : 1 }}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate font-medium text-[#1E2D44]">{seg.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[#21385C]">
                      {seg.value}{' '}
                      <span className="font-normal text-slate-500">({seg.pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Readout Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-2 text-[11px] text-[#2E415B]">
        {activeSlice ? (
          <>
            <span>
              <strong className="text-[#21385C]">{activeSlice.label}</strong> :{' '}
              <strong>{activeSlice.value}</strong> {unitLabel}
            </span>
            <span className="font-semibold text-[#2E8BC0]">{activeSlice.pct}% du total</span>
          </>
        ) : (
          <>
            <span>Survolez un segment ou une ligne de légende</span>
            <span className="font-semibold text-[#21385C]">100% ({total})</span>
          </>
        )}
      </div>
    </div>
  );
};
