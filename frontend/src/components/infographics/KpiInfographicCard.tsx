import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { AnimatedNumber } from './AnimatedNumber';

export function KpiInfographicCard({
  label,
  value,
  decimals = 0,
  unit,
  hint,
  icon,
  series,
  accent = 'blue',
  delay = 0,
}: {
  label: string;
  value: number;
  decimals?: number;
  unit?: string;
  hint?: string;
  icon: ReactNode;
  series?: number[];
  accent?: 'blue' | 'green' | 'navy';
  delay?: number;
}) {
  const shouldReduceMotion = useReducedMotion();

  const strokeColor =
    accent === 'green' ? '#16A34A' : accent === 'navy' ? '#082C65' : '#0754C8';
  const badgeBg =
    accent === 'green'
      ? 'bg-[#C9F75D] text-[#082C65]'
      : accent === 'navy'
        ? 'bg-[#082C65] text-white'
        : 'bg-[#0754C8] text-white';

  // Compute real period-over-period delta only when >= 2 valid data points exist
  let deltaPercent: number | null = null;
  if (series && series.length >= 2) {
    const prev = series[series.length - 2];
    const curr = series[series.length - 1];
    if (prev > 0) {
      deltaPercent = Number((((curr - prev) / prev) * 100).toFixed(1));
    }
  }

  // Build crisp SVG sparkline path from real series
  let sparkPath = '';
  let lastPoint: { x: number; y: number } | null = null;
  if (series && series.length >= 2) {
    const w = 96;
    const h = 28;
    const pad = 3;
    const min = Math.min(...series);
    const max = Math.max(...series);
    const span = max - min || 1;
    const pts = series.map((v, i) => ({
      x: (i / (series.length - 1)) * w,
      y: h - pad - ((v - min) / span) * (h - pad * 2),
    }));
    sparkPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    lastPoint = pts[pts.length - 1];
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      className="bg-white border border-[#E2E8F0] rounded-[20px] p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] hover:border-[#38BDF8]/70 transition-colors flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#64748B] leading-snug">{label}</span>
        <span
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${badgeBg}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>

      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-[1.65rem] font-extrabold text-[#101828] tracking-tight">
              <AnimatedNumber value={value} decimals={decimals} />
            </span>
            {unit && <span className="text-xs font-semibold text-[#64748B]">{unit}</span>}
          </div>
          {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          {sparkPath && (
            <svg width="80" height="26" viewBox="0 0 96 28" fill="none" aria-hidden="true">
              <path
                d={sparkPath}
                stroke={strokeColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {lastPoint && (
                <circle cx={lastPoint.x} cy={lastPoint.y} r="3" fill={strokeColor} />
              )}
            </svg>
          )}
          {deltaPercent !== null && (
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono-num text-[11px] font-semibold ${
                deltaPercent >= 0
                  ? 'bg-[#F0FDF4] text-[#16A34A]'
                  : 'bg-[#F8FAFC] text-[#64748B]'
              }`}
            >
              {deltaPercent >= 0 ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {deltaPercent > 0 ? `+${deltaPercent}%` : `${deltaPercent}%`}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
