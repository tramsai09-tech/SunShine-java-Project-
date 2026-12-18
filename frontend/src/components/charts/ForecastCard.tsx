import { useEffect, useId, useState } from 'react';
import { BarChart2 } from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ForecastPoint, ForecastResponse } from '../../types/api';
import { Card, CardBody, CardHeader, CardTitle, SkeletonRows } from '../ui';

interface ChartDatum extends ForecastPoint {
  netLineY: number;
}

function PillNetLabel(props: {
  x?: number | string;
  y?: number | string;
  value?: number | string;
  index?: number;
  data?: ChartDatum[];
}) {
  const { x, y, index, data } = props;
  if (x === undefined || y === undefined || index === undefined || !data?.[index]) return null;
  const net = data[index].estimatedNetBalanceKwh;
  const text = `${net >= 0 ? '+' : ''}${net.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} kWh`;
  const cx = Number(x);
  const cy = Number(y) - 24;
  const width = Math.max(76, text.length * 6.4 + 16);
  const isSurplus = net >= 0;

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <rect
        x={-width / 2}
        y={-12}
        width={width}
        height={22}
        rx={11}
        fill={isSurplus ? '#ECFDF5' : '#FEF2F2'}
        stroke={isSurplus ? '#BBF7D0' : '#FECACA'}
        strokeWidth={1}
      />
      <text
        x={0}
        y={3}
        textAnchor="middle"
        fill={isSurplus ? '#15803D' : '#B91C1C'}
        fontSize={10.5}
        fontWeight={700}
      >
        {text}
      </text>
    </g>
  );
}

export function ForecastCard({
  title = 'Forecasted Energy Generation vs Consumption',
  fetcher,
}: {
  title?: string;
  fetcher: (months: number) => Promise<ForecastResponse>;
}) {
  const uid = useId().replace(/:/g, '');
  const [horizon, setHorizon] = useState(6);
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetcher(horizon)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Forecast unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [horizon, fetcher]);

  const chartData: ChartDatum[] = (data?.forecasts || []).map((f) => ({
    ...f,
    // Keep net-balance trend line visible cleanly across both surplus & deficit cases
    netLineY:
      f.estimatedNetBalanceKwh >= 0
        ? Math.max(f.predictedGenerationKwh * 0.94, f.estimatedNetBalanceKwh)
        : Math.max(f.predictedGenerationKwh, f.predictedConsumptionKwh) * 0.95,
  }));

  const showBarLabels = horizon <= 6;

  return (
    <Card>
      <CardHeader className="flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#EAF3FF] text-[#0754C8] flex items-center justify-center shrink-0">
            <BarChart2 className="w-4 h-4" />
          </span>
          <div>
            <CardTitle>{title}</CardTitle>
            <p className="text-xs text-[#64748B]">
              Next {horizon} Months Forecast (kWh)
              {data?.method ? ` · ${data.method}` : ''}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1">
          {[3, 6, 12].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setHorizon(m)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                horizon === m
                  ? 'bg-[#0754C8] text-white shadow-xs'
                  : 'text-[#64748B] hover:bg-white'
              }`}
            >
              {m}M
            </button>
          ))}
        </div>
      </CardHeader>

      <CardBody className="space-y-4">
        {loading ? (
          <SkeletonRows rows={4} />
        ) : error ? (
          <p className="text-xs text-[#64748B]">{error}</p>
        ) : !data || chartData.length === 0 ? (
          <p className="text-xs text-[#64748B]">No forecast points available yet.</p>
        ) : (
          <>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 36, right: 16, left: 4, bottom: 4 }}
                  barGap={6}
                >
                  <defs>
                    <linearGradient id={`genGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22C55E" />
                      <stop offset="100%" stopColor="#16A34A" />
                    </linearGradient>
                    <linearGradient id={`consGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" />
                      <stop offset="100%" stopColor="#1D4ED8" />
                    </linearGradient>
                    <linearGradient id={`netArea-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22C55E" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#22C55E" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: '#101828', fontWeight: 500 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    label={{
                      value: 'Energy (kWh)',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: '#64748B', textAnchor: 'middle' },
                    }}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v)
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, name: string, item) => {
                      if (name === 'netLineY') {
                        const net = (item?.payload as ChartDatum | undefined)?.estimatedNetBalanceKwh ?? 0;
                        return [
                          `${net >= 0 ? '+' : ''}${Number(net).toLocaleString()} kWh`,
                          'Est. Net Balance',
                        ];
                      }
                      return [`${Number(val).toLocaleString()} kWh`, name];
                    }}
                  />

                  <Bar
                    dataKey="predictedGenerationKwh"
                    name="Predicted Generation"
                    fill={`url(#genGrad-${uid})`}
                    radius={[8, 8, 0, 0]}
                    maxBarSize={48}
                  >
                    {showBarLabels && (
                      <LabelList
                        dataKey="predictedGenerationKwh"
                        position="insideTop"
                        fill="#FFFFFF"
                        fontSize={10.5}
                        fontWeight={700}
                        offset={8}
                        formatter={(v: number) =>
                          Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}k` : Number(v).toFixed(1)
                        }
                      />
                    )}
                  </Bar>

                  <Bar
                    dataKey="predictedConsumptionKwh"
                    name="Predicted Consumption"
                    fill={`url(#consGrad-${uid})`}
                    radius={[8, 8, 0, 0]}
                    maxBarSize={48}
                  >
                    {showBarLabels && (
                      <LabelList
                        dataKey="predictedConsumptionKwh"
                        position="insideTop"
                        fill="#FFFFFF"
                        fontSize={10.5}
                        fontWeight={700}
                        offset={8}
                        formatter={(v: number) =>
                          Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}k` : Number(v).toFixed(1)
                        }
                      />
                    )}
                  </Bar>

                  <Area
                    type="monotone"
                    dataKey="netLineY"
                    name="netLineY"
                    stroke="#16A34A"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill={`url(#netArea-${uid})`}
                    dot={{ r: 5, fill: '#FFFFFF', stroke: '#16A34A', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#16A34A', stroke: '#FFFFFF', strokeWidth: 2 }}
                  >
                    {showBarLabels && (
                      <LabelList
                        dataKey="netLineY"
                        content={(labelProps) => (
                          <PillNetLabel
                            x={labelProps.x}
                            y={labelProps.y}
                            index={labelProps.index}
                            data={chartData}
                          />
                        )}
                      />
                    )}
                  </Area>
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Clean Custom Legend */}
            <div className="flex flex-wrap items-center justify-center gap-6 pt-1 text-xs font-medium text-[#101828]">
              <span className="inline-flex items-center gap-2">
                <span className="w-4 h-3 rounded-xs bg-[#16A34A]" />
                Predicted Generation
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 h-3 rounded-xs bg-[#2563EB]" />
                Predicted Consumption
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="relative inline-flex items-center justify-center w-6">
                  <span className="w-full border-t-2 border-dashed border-[#16A34A]" />
                  <span className="absolute w-2.5 h-2.5 rounded-full bg-white border-2 border-[#16A34A]" />
                </span>
                Est. Net Balance (Surplus)
              </span>
            </div>

            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Month</th>
                    <th className="py-2 px-3 font-semibold text-right">Predicted Gen</th>
                    <th className="py-2 px-3 font-semibold text-right">Predicted Cons</th>
                    <th className="py-2 px-3 font-semibold text-right">Est. Net Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] font-mono-num">
                  {data.forecasts.map((f) => (
                    <tr key={f.month}>
                      <td className="py-2 px-3 font-medium text-[#101828]">{f.month}</td>
                      <td className="py-2 px-3 text-right text-[#16A34A]">
                        {f.predictedGenerationKwh.toLocaleString()} kWh
                      </td>
                      <td className="py-2 px-3 text-right text-[#0754C8]">
                        {f.predictedConsumptionKwh.toLocaleString()} kWh
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-semibold ${
                          f.estimatedNetBalanceKwh >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {f.estimatedNetBalanceKwh >= 0 ? '+' : ''}
                        {f.estimatedNetBalanceKwh.toLocaleString()} kWh
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-[#64748B]">{data.disclaimer}</p>
          </>
        )}
      </CardBody>
    </Card>
  );
}
