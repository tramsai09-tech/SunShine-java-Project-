import { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface TrackBarDatum {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
  gradientBottom?: string;
  gradientTop?: string;
}

function resolveBarGradient(item: TrackBarDatum, isPeak: boolean): { bottom: string; top: string } {
  if (item.gradientBottom && item.gradientTop) {
    return { bottom: item.gradientBottom, top: item.gradientTop };
  }
  const c = item.color?.toUpperCase();
  if (c === '#0754C8' || c === '#1046B6' || c === '#082C65') {
    return { bottom: '#1046B6', top: '#78B6F4' };
  }
  if (c === '#16A34A' || c === '#087E42' || isPeak) {
    return { bottom: '#087E42', top: '#83D96C' };
  }
  return { bottom: '#087E42', top: '#83D96C' };
}

function formatAxisTick(val: number): string {
  return val.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export function RoundedTrackBarChart({
  data,
  unit = 'kWh',
  emptyMessage = 'No approved generation records available yet.',
  showPeakBadge = true,
}: {
  data: TrackBarDatum[];
  unit?: string;
  emptyMessage?: string;
  showPeakBadge?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const shouldReduceMotion = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#64748B]">
        {emptyMessage}
      </div>
    );
  }

  const rawMax = Math.max(0, ...data.map((d) => d.value));
  // Add ~15% headroom so value labels above the tallest bar fit inside the plot area cleanly
  const scaleMax = rawMax > 0 ? Math.ceil((rawMax * 1.15) / 10) * 10 : 100;
  const peakIdx = data.reduce((best, d, i, arr) => (d.value > arr[best].value ? i : best), 0);

  const ticks = [
    scaleMax,
    Math.round(scaleMax * 0.66),
    Math.round(scaleMax * 0.33),
    0,
  ];

  return (
    <div className="w-full space-y-2.5">
      <div className="flex items-stretch gap-3">
        {/* Shared Coordinate Space: Dashed Gridlines + Tracks + Bars share exact h-56 height */}
        <div className="relative flex-1 h-56 border-b border-[#CBD5E1]">
          {/* Horizontal Dashed Gridlines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
            {ticks.map((t, i) => (
              <div
                key={`grid-${t}-${i}`}
                className={i === ticks.length - 1 ? '' : 'border-t border-dashed border-[#E2E8F0]'}
              />
            ))}
          </div>

          {/* Wide Gradient Bars inside Translucent Background Tracks */}
          <div
            className={`relative z-10 h-full flex items-end ${
              data.length <= 3
                ? 'justify-center gap-6 sm:gap-10 px-4'
                : 'justify-between gap-2.5 sm:gap-4 px-1'
            }`}
          >
            {data.map((item, idx) => {
              const pct =
                rawMax > 0 ? Math.max(item.value > 0 ? 3 : 0, (item.value / scaleMax) * 100) : 0;
              const isPeak = showPeakBadge && idx === peakIdx && item.value > 0;
              const isHovered = hoveredIdx === idx;
              const grad = resolveBarGradient(item, isPeak);
              const barWidthClass =
                data.length <= 2
                  ? 'w-20 sm:w-28'
                  : data.length <= 4
                    ? 'w-14 sm:w-20'
                    : 'flex-1 max-w-[56px]';

              return (
                <div
                  key={`${item.label}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`relative h-full ${barWidthClass}`}
                >
                  {/* Translucent Background Track spanning full 0..scaleMax height */}
                  <div className="absolute inset-0 rounded-t-[10px] rounded-b-[4px] bg-[#EAF3FF]/55" />

                  {/* Value Label Positioned Directly Above Bar Top */}
                  <span
                    style={{ bottom: `calc(${Math.min(88, pct)}% + 6px)` }}
                    className={`absolute left-1/2 -translate-x-1/2 z-20 text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      isHovered ? 'text-[#082C65]' : 'text-[#101828]'
                    }`}
                  >
                    {item.value.toLocaleString()} {unit}
                  </span>

                  {/* Animated SVG Bar with Vertical LinearGradient */}
                  <motion.div
                    initial={shouldReduceMotion ? { height: `${pct}%` } : { height: '0%' }}
                    whileInView={{ height: `${pct}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.52, delay: idx * 0.05, ease: 'easeOut' }}
                    className="absolute bottom-0 left-0 right-0 z-10 rounded-t-[10px] rounded-b-[4px] overflow-hidden"
                    style={{
                      boxShadow:
                        grad.bottom === '#1046B6'
                          ? '0 6px 16px rgba(16, 70, 182, 0.16)'
                          : '0 6px 16px rgba(8, 126, 66, 0.16)',
                    }}
                  >
                    <svg
                      width="100%"
                      height="100%"
                      preserveAspectRatio="none"
                      aria-label={`${item.label}: ${item.value.toLocaleString()} ${unit}`}
                    >
                      <defs>
                        <linearGradient id={`bar-${uid}-${idx}`} x1="0" y1="1" x2="0" y2="0">
                          <stop offset="0%" stopColor={grad.bottom} />
                          <stop offset="100%" stopColor={grad.top} />
                        </linearGradient>
                      </defs>
                      <rect
                        width="100%"
                        height="100%"
                        fill={`url(#bar-${uid}-${idx})`}
                      />
                    </svg>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Right-Aligned Numerical Y-Axis */}
        <div className="h-56 flex flex-col justify-between items-end text-[11px] font-medium text-[#64748B] tabular-nums select-none shrink-0 min-w-[54px]">
          {ticks.map((t, i) => (
            <span key={`axis-${i}`} className="leading-none">
              {formatAxisTick(t)}
              {i === 0 ? ` ${unit}` : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Category Labels Aligned Beneath Baseline */}
      <div className="flex items-start gap-3">
        <div
          className={`flex-1 flex ${
            data.length <= 3
              ? 'justify-center gap-6 sm:gap-10 px-4'
              : 'justify-between gap-2.5 sm:gap-4 px-1'
          }`}
        >
          {data.map((item, idx) => {
            const barWidthClass =
              data.length <= 2
                ? 'w-20 sm:w-28'
                : data.length <= 4
                  ? 'w-14 sm:w-20'
                  : 'flex-1 max-w-[56px]';
            const isPeak = showPeakBadge && idx === peakIdx && item.value > 0;
            return (
              <div key={`lbl-${item.label}-${idx}`} className={`text-center ${barWidthClass}`}>
                <span className="block text-xs font-medium text-[#64748B] truncate">
                  {item.label}
                </span>
                {isPeak && (
                  <span className="inline-block text-[10px] font-semibold text-[#087E42]">
                    Peak
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="min-w-[54px] shrink-0" />
      </div>
    </div>
  );
}
