import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InstallationSummaryPoint, MonthlyTrendPoint, PublicStatsResponse } from '../../types/api';

/**
 * Public Landing Overview BarChart driven strictly by GET /api/public/stats.
 */
export function PublicStatsBarChart({ stats }: { stats: PublicStatsResponse | null }) {
  if (!stats) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
        Loading public platform totals...
      </div>
    );
  }

  const data = [
    {
      metric: 'Approved Generation',
      kwh: Number(stats.approvedGenerationKwh) || 0,
      fill: '#16A34A',
    },
    {
      metric: 'Recorded Consumption',
      kwh: Number(stats.totalRecordedConsumptionKwh) || 0,
      fill: '#0754C8',
    },
  ];

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }} barSize={56}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="metric"
            tick={{ fontSize: 12, fill: '#101828', fontWeight: 600 }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            unit=" kWh"
            width={68}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '12px',
              fontSize: '12px',
            }}
            formatter={(val: number) => [`${Number(val).toLocaleString()} kWh`, 'Verified Total']}
          />
          <Bar dataKey="kwh" radius={[10, 10, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.metric} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Green (#16A34A) = Renewable Generation
 * Blue (#0754C8)  = Energy Consumption
 */
export function GenerationVsConsumptionChart({ data }: { data: MonthlyTrendPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-[#64748B]">
        No approved monthly reading data available for this range.
      </div>
    );
  }

  return (
    <div className="h-68 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="genFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16A34A" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#16A34A" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="consFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0754C8" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#0754C8" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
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
            unit=" kWh"
            width={65}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '12px',
              fontSize: '12px',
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
            fill="url(#genFill)"
          />
          <Area
            type="monotone"
            dataKey="consumptionKwh"
            name="Consumption (kWh)"
            stroke="#0754C8"
            strokeWidth={2.5}
            fill="url(#consFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function InstallationComparisonBarChart({ data }: { data: InstallationSummaryPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-[#64748B]">
        No approved installations with generation totals yet.
      </div>
    );
  }

  return (
    <div className="h-68 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="installationName"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
            interval={0}
            tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 14)}…` : v)}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '12px',
              fontSize: '12px',
            }}
            formatter={(val: number) => [`${Number(val).toLocaleString()} kWh`, 'Approved Generation']}
          />
          <Bar
            dataKey="approvedGenerationKwh"
            name="Approved Generation (kWh)"
            fill="#16A34A"
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CommunityMixDonutChart({
  generationKwh,
  consumptionKwh,
  selfConsumptionKwh,
}: {
  generationKwh: number;
  consumptionKwh: number;
  selfConsumptionKwh: number;
}) {
  const surplusOrExport = Math.max(0, generationKwh - selfConsumptionKwh);
  const netGridImport = Math.max(0, consumptionKwh - selfConsumptionKwh);

  const slices = [
    { name: 'Est. Self-Consumption', value: selfConsumptionKwh, color: '#16A34A' },
    { name: 'Excess Generation', value: surplusOrExport, color: '#C9F75D' },
    { name: 'Remaining Grid Consumption', value: netGridImport, color: '#0754C8' },
  ].filter((s) => s.value > 0);

  if (slices.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
        No energy distribution data yet.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={52}
            outerRadius={78}
            paddingAngle={3}
          >
            {slices.map((s) => (
              <Cell key={s.name} fill={s.color} stroke="#FFFFFF" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '12px',
              fontSize: '12px',
            }}
            formatter={(val: number) => `${Number(val).toLocaleString()} kWh`}
          />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
