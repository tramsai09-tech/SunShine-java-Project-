import { motion, useReducedMotion } from 'framer-motion';
import { AnimatedNumber } from './AnimatedNumber';

export interface RingMetric {
  label: string;
  percent: number;
  valueLabel: string;
  color: string;
}

export function ConcentricUtilizationRings({
  primaryPercent,
  primaryLabel,
  rings,
}: {
  primaryPercent: number;
  primaryLabel: string;
  rings: RingMetric[];
}) {
  const shouldReduceMotion = useReducedMotion();
  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const baseRadius = 86;
  const ringGap = 18;
  const strokeWidth = 10;

  const clampedPrimary = Math.max(0, Math.min(100, primaryPercent));

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          {rings.slice(0, 3).map((ring, idx) => {
            const r = baseRadius - idx * ringGap;
            const c = 2 * Math.PI * r;
            const pct = Math.max(0, Math.min(100, ring.percent));
            const targetOffset = c * (1 - pct / 100);

            return (
              <g key={ring.label}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="#EAF3FF"
                  strokeWidth={strokeWidth}
                />
                <motion.circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={c}
                  initial={
                    shouldReduceMotion ? { strokeDashoffset: targetOffset } : { strokeDashoffset: c }
                  }
                  whileInView={{ strokeDashoffset: targetOffset }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, delay: idx * 0.08, ease: 'easeInOut' }}
                />
              </g>
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-extrabold text-[#101828]">
            <AnimatedNumber value={clampedPrimary} decimals={0} suffix="%" />
          </span>
          <span className="text-[11px] font-medium text-[#64748B] max-w-[90px] leading-tight mt-0.5">
            {primaryLabel}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2.5">
        {rings.slice(0, 3).map((ring) => (
          <div
            key={ring.label}
            className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#E2E8F0] last:border-b-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-4 h-2 rounded-full shrink-0"
                style={{ backgroundColor: ring.color }}
              />
              <span className="text-[#64748B] truncate">{ring.label}</span>
            </div>
            <div className="flex items-center gap-2 font-mono-num shrink-0">
              <span className="text-[#64748B]">{ring.valueLabel}</span>
              <span className="font-bold text-[#101828]">{Math.round(ring.percent)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
