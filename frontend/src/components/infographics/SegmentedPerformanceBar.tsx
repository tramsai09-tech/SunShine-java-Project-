import { motion, useReducedMotion } from 'framer-motion';

export interface PerformanceSegment {
  label: string;
  count: number;
  color: string;
}

export function SegmentedPerformanceBar({
  title,
  headlineValue,
  headlineUnit,
  segments,
  note,
}: {
  title: string;
  headlineValue: string | number;
  headlineUnit?: string;
  segments: PerformanceSegment[];
  note?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const total = segments.reduce((acc, s) => acc + s.count, 0);

  if (total === 0) {
    return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#64748B]">{title}</p>
        <p className="text-xs text-[#64748B]">No records available yet to compute breakdown.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-2">
        <span className="font-mono-num text-3xl font-extrabold text-[#101828]">
          {headlineValue}
        </span>
        {headlineUnit && <span className="text-xs font-medium text-[#64748B]">{headlineUnit}</span>}
      </div>

      {/* Percentages printed above each segment */}
      <div className="space-y-2">
        <div className="flex gap-1.5 w-full">
          {segments
            .filter((s) => s.count > 0)
            .map((seg) => {
              const pct = Math.round((seg.count / total) * 100);
              return (
                <div
                  key={seg.label}
                  style={{ width: `${Math.max(10, pct)}%` }}
                  className="space-y-1.5 min-w-0"
                >
                  <span className="block font-mono-num text-xs font-bold text-[#101828]">
                    {pct}%
                  </span>
                  <motion.div
                    initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.45, ease: 'easeInOut' }}
                    style={{ backgroundColor: seg.color, transformOrigin: 'left' }}
                    className="h-3.5 rounded-full w-full"
                    title={`${seg.label}: ${seg.count} (${pct}%)`}
                  />
                </div>
              );
            })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
        {segments.map((seg) => (
          <div key={seg.label} className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: seg.color }}
            />
            <span>{seg.label}</span>
            <span className="font-mono-num font-semibold text-[#101828]">({seg.count})</span>
          </div>
        ))}
      </div>

      {note && <p className="text-xs text-[#64748B] leading-relaxed">{note}</p>}
    </div>
  );
}
