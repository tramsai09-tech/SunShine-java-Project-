import { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AnimatedNumber } from './AnimatedNumber';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  gradientFrom?: string;
  gradientTo?: string;
}

function resolveSegmentGradient(seg: DonutSegment): { from: string; to: string } {
  if (seg.gradientFrom && seg.gradientTo) {
    return { from: seg.gradientFrom, to: seg.gradientTo };
  }
  const c = seg.color.toUpperCase();
  if (c === '#16A34A' || c === '#087E42') {
    return { from: '#087E42', to: '#83D96C' };
  }
  if (c === '#C9F75D') {
    return { from: '#16A34A', to: '#C9F75D' };
  }
  return { from: '#1046B6', to: '#78B6F4' };
}

export function SegmentedDonutChart({
  segments,
  centerLabel = 'Total Energy',
  unit = 'kWh',
  showPrimaryPercent = false,
}: {
  segments: DonutSegment[];
  centerLabel?: string;
  unit?: string;
  showPrimaryPercent?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const shouldReduceMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const nonZero = segments.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
        No approved energy distribution records yet.
      </div>
    );
  }

  const size = 212;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 78;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;
  // Tiny hairline seam preserves exact proportional arc lengths without large gaps
  const seamPx = nonZero.length > 1 ? 2.5 : 0;

  let cumulativeOffset = 0;
  const primaryPct = nonZero.length > 0 ? Math.round((nonZero[0].value / total) * 1000) / 10 : 0;
  const shortPrimaryLabel =
    nonZero.length > 0
      ? nonZero[0].label.toLowerCase().includes('solar')
        ? 'Solar Share'
        : nonZero[0].label
      : centerLabel;

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      <div
        className="relative shrink-0"
        style={{
          width: size,
          height: size,
          filter: 'drop-shadow(0 6px 16px rgba(8, 44, 101, 0.08))',
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <defs>
            {nonZero.map((seg, idx) => {
              const { from, to } = resolveSegmentGradient(seg);
              return (
                <linearGradient
                  key={`grad-${idx}`}
                  id={`donut-grad-${uid}-${idx}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={from} />
                  <stop offset="100%" stopColor={to} />
                </linearGradient>
              );
            })}
          </defs>

          {/* Subtle translucent track */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#EAF3FF"
            strokeWidth={strokeWidth}
          />

          {/* Continuous gradient circular strokes */}
          {nonZero.map((seg, idx) => {
            const rawLen = (seg.value / total) * circumference;
            const segLen = Math.max(2, rawLen - seamPx);
            const dashOffset = -(cumulativeOffset + seamPx / 2);
            cumulativeOffset += rawLen;
            const isActive = activeIdx === idx;

            return (
              <motion.circle
                key={seg.label}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={`url(#donut-grad-${uid}-${idx})`}
                strokeWidth={isActive ? strokeWidth + 3 : strokeWidth}
                strokeLinecap="butt"
                strokeDasharray={`${segLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                initial={
                  shouldReduceMotion
                    ? { strokeDasharray: `${segLen} ${circumference}`, opacity: 1 }
                    : { strokeDasharray: `0 ${circumference}`, opacity: 0.7 }
                }
                whileInView={{
                  strokeDasharray: `${segLen} ${circumference}`,
                  opacity: activeIdx === null || isActive ? 1 : 0.45,
                }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: idx * 0.08, ease: 'easeOut' }}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className="cursor-pointer transition-[stroke-width]"
              />
            );
          })}
        </svg>

        {/* Clean Sans-Serif Center Readout safely padded inside the inner ring */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-10 pointer-events-none">
          <span className="text-[11px] font-medium text-[#64748B] leading-tight max-w-[104px] truncate">
            {activeIdx !== null
              ? nonZero[activeIdx].label
              : showPrimaryPercent
                ? shortPrimaryLabel
                : centerLabel}
          </span>
          <span className="mt-0.5 text-2xl font-extrabold text-[#101828] tracking-tight leading-none">
            {activeIdx !== null ? (
              <AnimatedNumber value={nonZero[activeIdx].value} decimals={1} mono={false} />
            ) : showPrimaryPercent ? (
              <AnimatedNumber value={primaryPct} decimals={1} suffix="%" mono={false} />
            ) : (
              <AnimatedNumber value={total} decimals={1} mono={false} />
            )}
          </span>
          <span className="mt-1 text-[11px] font-medium text-[#64748B] leading-tight">
            {activeIdx !== null || !showPrimaryPercent
              ? unit
              : `${total.toLocaleString()} ${unit}`}
          </span>
        </div>
      </div>

      {/* Borderless Minimalist Legend */}
      <div className="w-full space-y-2.5 pt-1">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 1000) / 10 : 0;
          const nonZeroIdx = nonZero.findIndex((n) => n.label === seg.label);
          const { from, to } = resolveSegmentGradient(seg);
          return (
            <button
              key={seg.label}
              type="button"
              onMouseEnter={() => nonZeroIdx >= 0 && setActiveIdx(nonZeroIdx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => nonZeroIdx >= 0 && setActiveIdx(nonZeroIdx)}
              onBlur={() => setActiveIdx(null)}
              className={`w-full py-1 px-1.5 rounded-lg flex items-center justify-between gap-3 text-left transition-opacity cursor-pointer ${
                activeIdx !== null && activeIdx !== nonZeroIdx ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                />
                <span className="text-xs font-medium text-[#101828] truncate">{seg.label}</span>
              </span>
              <span className="text-xs whitespace-nowrap shrink-0 flex items-baseline gap-2 tabular-nums">
                <span className="font-bold text-[#101828]">{pct}%</span>
                <span className="text-[#64748B]">
                  {seg.value.toLocaleString()} {unit}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
