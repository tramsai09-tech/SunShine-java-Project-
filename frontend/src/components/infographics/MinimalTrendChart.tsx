import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyTrendPoint } from '../../types/api';

/**
 * Minimal curved area/line chart with circular data points, dashed gridlines,
 * and a contextual shaded band highlighting the peak renewable generation month.
 */
export function MinimalTrendChart({ data }: { data: MonthlyTrendPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center text-xs text-[#64748B]">
        No approved monthly trend data available for this range.
      </div>
    );
  }

  const peakPoint = data.reduce(
    (best, pt) => (Number(pt.generationKwh) > Number(best.generationKwh) ? pt : best),
    data[0]
  );
  const hasPeak = Number(peakPoint.generationKwh) > 0;

  return (
    <div className="space-y-3">
      {hasPeak && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#16A34A]/25 text-[#16A34A] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            Peak Generation: {peakPoint.month} ({Number(peakPoint.generationKwh).toLocaleString()} kWh)
          </span>
          <span className="text-[#64748B]">Approved readings only</span>
        </div>
      )}

      <div className="h-68 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="sunshareGenArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#16A34A" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="sunshareConsArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0754C8" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#0754C8" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
            {hasPeak && (
              <ReferenceArea
                x1={peakPoint.month}
                x2={peakPoint.month}
                fill="#C9F75D"
                fillOpacity={0.28}
                ifOverflow="extendDomain"
              />
            )}
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '14px',
                fontSize: '12px',
                boxShadow: '0 8px 24px rgba(16,24,40,0.08)',
              }}
              formatter={(val: number, name: string) => [`${Number(val).toLocaleString()} kWh`, name]}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            <Area
              type="monotone"
              dataKey="generationKwh"
              name="Generation (kWh)"
              stroke="#16A34A"
              strokeWidth={2.5}
              fill="url(#sunshareGenArea)"
              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#16A34A', strokeWidth: 2 }}
              activeDot={{ r: 5.5, fill: '#16A34A', stroke: '#C9F75D', strokeWidth: 2 }}
              animationDuration={480}
            />
            <Area
              type="monotone"
              dataKey="consumptionKwh"
              name="Consumption (kWh)"
              stroke="#0754C8"
              strokeWidth={2.5}
              fill="url(#sunshareConsArea)"
              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#0754C8', strokeWidth: 2 }}
              activeDot={{ r: 5.5, fill: '#0754C8', stroke: '#38BDF8', strokeWidth: 2 }}
              animationDuration={480}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
