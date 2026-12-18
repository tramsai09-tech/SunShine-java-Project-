import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Sun, Zap } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  CommunityInsightResponse,
  InstallationSummaryPoint,
  MonthlyTrendPoint,
} from '../../types/api';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  ErrorBanner,
  inputClass,
  SkeletonRows,
} from '../../components/ui';
import { KpiInfographicCard } from '../../components/infographics/KpiInfographicCard';
import { MinimalTrendChart } from '../../components/infographics/MinimalTrendChart';
import { SegmentedDonutChart } from '../../components/infographics/SegmentedDonutChart';
import { RoundedTrackBarChart } from '../../components/infographics/RoundedTrackBarChart';
import { ConcentricUtilizationRings } from '../../components/infographics/ConcentricUtilizationRings';
import { TopInstallationsCard } from '../../components/infographics/TopInstallationsCard';
import { SegmentedPerformanceBar } from '../../components/infographics/SegmentedPerformanceBar';

export function CommunityInsightsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [insight, setInsight] = useState<CommunityInsightResponse | null>(null);
  const [monthly, setMonthly] = useState<MonthlyTrendPoint[]>([]);
  const [installations, setInstallations] = useState<InstallationSummaryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, m, i] = await Promise.all([
        api.getCommunityInsights(from || undefined, to || undefined),
        api.getMonthlyTrends(from || undefined, to || undefined),
        api.getInstallationInsights(),
      ]);
      setInsight(c);
      setMonthly(m);
      setInstallations(i);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load community insights');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <SkeletonRows rows={5} />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!insight) return null;

  const genSeries = monthly.map((m) => Number(m.generationKwh));
  const consSeries = monthly.map((m) => Number(m.consumptionKwh));

  const selfConsumed = insight.estimatedSelfConsumptionKwh;
  const surplus = Math.max(0, insight.totalApprovedGenerationKwh - selfConsumed);
  const gridImport = Math.max(0, insight.totalApprovedConsumptionKwh - selfConsumed);

  const selfUsePct =
    insight.totalApprovedGenerationKwh > 0
      ? Math.min(100, (selfConsumed / insight.totalApprovedGenerationKwh) * 100)
      : 0;
  const totalMembers = insight.activeProsumersCount + insight.consumersCount;
  const prosumerPct = totalMembers > 0 ? (insight.activeProsumersCount / totalMembers) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">
            {insight.communityName} · Community Insights
          </h1>
          <p className="text-sm text-[#64748B]">
            Interactive renewable energy analytics computed exclusively from Coordinator-approved
            readings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            className={`${inputClass} w-36 h-9 text-xs`}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <input
            type="date"
            aria-label="To date"
            className={`${inputClass} w-36 h-9 text-xs`}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          {(from || to) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom('');
                setTo('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* KPI Micro-Infographics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiInfographicCard
          label="Approved Generation"
          value={insight.totalApprovedGenerationKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.registeredInstallationsCount} approved arrays`}
          accent="green"
          series={genSeries}
          icon={<Sun className="w-4 h-4" />}
        />
        <KpiInfographicCard
          label="Approved Consumption"
          value={insight.totalApprovedConsumptionKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.totalResidencesCount} participating residences`}
          accent="blue"
          series={consSeries}
          icon={<Zap className="w-4 h-4" />}
        />
        <KpiInfographicCard
          label="Est. Self-Consumption"
          value={insight.estimatedSelfConsumptionKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.activeProsumersCount} prosumers · ${insight.consumersCount} members`}
          accent="green"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <KpiInfographicCard
          label="Reading Completeness"
          value={insight.readingCompletenessPercent}
          decimals={1}
          unit="%"
          hint={`${insight.pendingReadingApprovalsCount} pending · ${insight.openAnomaliesCount} open alerts`}
          accent="navy"
          icon={<Activity className="w-4 h-4" />}
        />
      </div>

      {/* Middle Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Monthly Energy Trends</CardTitle>
          </CardHeader>
          <CardBody>
            <MinimalTrendChart data={monthly} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Community Energy Mix</CardTitle>
          </CardHeader>
          <CardBody>
            <SegmentedDonutChart
              centerLabel="Combined"
              segments={[
                { label: 'Self-Consumed', value: selfConsumed, color: '#16A34A' },
                { label: 'Available Surplus', value: surplus, color: '#C9F75D' },
                { label: 'Grid Consumed', value: gridImport, color: '#0754C8' },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {/* Lower Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Approved Generation by Installation</CardTitle>
          </CardHeader>
          <CardBody>
            <RoundedTrackBarChart
              data={installations.slice(0, 7).map((i) => ({
                label: `${i.blockNumber}-${i.flatNumber}`,
                value: Number(i.approvedGenerationKwh),
              }))}
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Utilization &amp; Participation Rings</CardTitle>
          </CardHeader>
          <CardBody>
            <ConcentricUtilizationRings
              primaryPercent={insight.readingCompletenessPercent}
              primaryLabel="Completeness"
              rings={[
                {
                  label: 'Reading Completeness',
                  percent: insight.readingCompletenessPercent,
                  valueLabel: `${insight.totalResidencesCount} flats`,
                  color: '#16A34A',
                },
                {
                  label: 'Solar Self-Use',
                  percent: selfUsePct,
                  valueLabel: `${selfConsumed.toLocaleString()} kWh`,
                  color: '#0754C8',
                },
                {
                  label: 'Prosumer Share',
                  percent: prosumerPct,
                  valueLabel: `${insight.activeProsumersCount}/${totalMembers}`,
                  color: '#082C65',
                },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Top Performing Installations</CardTitle>
          </CardHeader>
          <CardBody>
            <TopInstallationsCard installations={installations} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Community Member Composition</CardTitle>
          </CardHeader>
          <CardBody>
            <SegmentedPerformanceBar
              title="Prosumer vs Consumer Participation"
              headlineValue={totalMembers}
              headlineUnit="active members"
              segments={[
                { label: 'Prosumers', count: insight.activeProsumersCount, color: '#16A34A' },
                { label: 'Consumers', count: insight.consumersCount, color: '#0754C8' },
              ]}
              note="Members automatically upgrade to PROSUMER once their first solar installation is approved."
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
