import { useMemo, useState } from 'react';
import type { ReadingResponse } from '../../types/api';

interface HeatCell {
  date: string;
  dayShort: string;
  kwhPerDay: number;
  readingsCount: number;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 35-day (5 weeks x 7 days) Solar Activity Heatmap strictly derived from real
 * ReadingResponse period records (periodStart..periodEnd daily average kWh).
 */
export function SolarActivityHeatmap({ readings }: { readings: ReadingResponse[] }) {
  const [hoveredCell, setHoveredCell] = useState<HeatCell | null>(null);

  const { grid, minDailyKwh, maxDailyKwh, activeReadingCount } = useMemo(() => {
    const approvedOrPending = readings.filter((r) => r.status !== 'REJECTED');
    const dailyMap = new Map<string, { kwh: number; count: number }>();

    for (const r of approvedOrPending) {
      const start = new Date(`${r.periodStart}T00:00:00`);
      const end = new Date(`${r.periodEnd}T00:00:00`);
      const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
      const avgPerDay = r.effectiveKwh / days;

      // Distribute across period days capped to reasonable window
      const iterDays = Math.min(days, 90);
      for (let i = 0; i < iterDays; i++) {
        const cur = new Date(start);
        cur.setDate(start.getDate() + i);
        const key = toIsoDate(cur);
        const prev = dailyMap.get(key) || { kwh: 0, count: 0 };
        dailyMap.set(key, { kwh: prev.kwh + avgPerDay, count: prev.count + 1 });
      }
    }

    // Compute global lowest & highest daily kWh across all active days for true min-max heatmap scaling
    let minVal = Infinity;
    let maxVal = 0;
    for (const entry of dailyMap.values()) {
      const rounded = Number(entry.kwh.toFixed(1));
      if (rounded > 0) {
        if (rounded < minVal) minVal = rounded;
        if (rounded > maxVal) maxVal = rounded;
      }
    }
    if (minVal === Infinity) minVal = 0;

    // Anchor grid to latest reading periodEnd (or today if no readings)
    let anchor = new Date();
    if (approvedOrPending.length > 0) {
      const latestStr = approvedOrPending.reduce(
        (max, r) => (r.periodEnd > max ? r.periodEnd : max),
        approvedOrPending[0].periodEnd
      );
      anchor = new Date(`${latestStr}T00:00:00`);
    }

    // Move anchor to Sunday of that week so columns align Mon..Sun cleanly
    const dayOfWeek = (anchor.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const sunday = new Date(anchor);
    sunday.setDate(anchor.getDate() + (6 - dayOfWeek));

    const totalCells = 35; // 5 weeks x 7 days
    const startCell = new Date(sunday);
    startCell.setDate(sunday.getDate() - (totalCells - 1));

    const cells: HeatCell[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cur = new Date(startCell);
      cur.setDate(startCell.getDate() + i);
      const iso = toIsoDate(cur);
      const entry = dailyMap.get(iso);
      const kwh = entry ? Number(entry.kwh.toFixed(1)) : 0;
      cells.push({
        date: iso,
        dayShort: WEEKDAYS[i % 7],
        kwhPerDay: kwh,
        readingsCount: entry?.count ?? 0,
      });
    }

    return {
      grid: cells,
      minDailyKwh: minVal,
      maxDailyKwh: maxVal,
      activeReadingCount: approvedOrPending.length,
    };
  }, [readings]);

  if (activeReadingCount === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-[#64748B]">
        Submit or approve meter readings to populate period activity intensity.
      </div>
    );
  }

  const getCellStyle = (kwh: number) => {
    if (kwh <= 0 || maxDailyKwh <= 0) return 'bg-[#F1F5F9] border-[#E2E8F0]';
    const span = maxDailyKwh - minDailyKwh;
    const ratio = span > 0 ? (kwh - minDailyKwh) / span : 0.5;
    if (ratio >= 0.85) return 'bg-[#C9F75D] border-[#16A34A]/40';
    if (ratio >= 0.6) return 'bg-[#082C65] border-[#082C65]';
    if (ratio >= 0.35) return 'bg-[#0754C8] border-[#0754C8]';
    if (ratio >= 0.15) return 'bg-[#38BDF8] border-[#38BDF8]';
    return 'bg-[#EAF3FF] border-[#38BDF8]/40';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
        <p className="text-xs text-[#64748B]">
          {hoveredCell ? (
            <span className="font-mono-num text-[#101828] font-semibold">
              {hoveredCell.date} ({hoveredCell.dayShort}): {hoveredCell.kwhPerDay} kWh/day ·{' '}
              {hoveredCell.readingsCount} reading(s)
            </span>
          ) : (
            'Hover or focus any day cell to inspect daily prorated reading activity'
          )}
        </p>

        {/* Low to High Legend */}
        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <span>Low ({minDailyKwh} kWh/d)</span>
          <span className="w-3.5 h-3.5 rounded bg-[#EAF3FF] border border-[#38BDF8]/40" />
          <span className="w-3.5 h-3.5 rounded bg-[#38BDF8]" />
          <span className="w-3.5 h-3.5 rounded bg-[#0754C8]" />
          <span className="w-3.5 h-3.5 rounded bg-[#082C65]" />
          <span className="w-3.5 h-3.5 rounded bg-[#C9F75D] border border-[#16A34A]/40" />
          <span>Peak ({maxDailyKwh} kWh/d)</span>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-7 gap-2 mb-1.5 text-center">
          {WEEKDAYS.map((d) => (
            <span key={d} className="text-[11px] font-medium text-[#64748B]">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {grid.map((cell) => (
            <button
              key={cell.date}
              type="button"
              onMouseEnter={() => setHoveredCell(cell)}
              onMouseLeave={() => setHoveredCell(null)}
              onFocus={() => setHoveredCell(cell)}
              onBlur={() => setHoveredCell(null)}
              aria-label={`${cell.date}: ${cell.kwhPerDay} kWh per day`}
              className={`h-8 sm:h-9 rounded-lg border transition-transform hover:scale-[1.06] focus-visible:outline-2 focus-visible:outline-[#0754C8] cursor-pointer ${getCellStyle(
                cell.kwhPerDay
              )}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
