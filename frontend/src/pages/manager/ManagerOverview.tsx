import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, Sun, Zap } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  CommunityInsightResponse,
  EmissionReportResponse,
  InstallationSummaryPoint,
  MonthlyTrendPoint,
  ReadingResponse,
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
import { ConcentricUtilizationRings } from '../../components/infographics/ConcentricUtilizationRings';
import { SolarActivityHeatmap } from '../../components/infographics/SolarActivityHeatmap';
import { TopInstallationsCard } from '../../components/infographics/TopInstallationsCard';
import { SegmentedPerformanceBar } from '../../components/infographics/SegmentedPerformanceBar';
import { SustainabilityImpactCard } from '../../components/infographics/SustainabilityImpactCard';

export function ManagerOverview() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [insight, setInsight] = useState<CommunityInsightResponse | null>(null);
  const [monthly, setMonthly] = useState<MonthlyTrendPoint[]>([]);
  const [installations, setInstallations] = useState<InstallationSummaryPoint[]>([]);
  const [readings, setReadings] = useState<ReadingResponse[]>([]);
  const [report, setReport] = useState<EmissionReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, m, i, r, rep] = await Promise.all([
        api.getCommunityInsights(from || undefined, to || undefined),
        api.getMonthlyTrends(from || undefined, to || undefined),
        api.getInstallationInsights(),
        api.getReadings(undefined, 0, 100),
        api.getEmissionReport(from || undefined, to || undefined),
      ]);
      setInsight(c);
      setMonthly(m);
      setInstallations(i);
      setReadings(r.content);
      setReport(rep);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load coordinator overview');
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
  const totalTypedMembers = insight.activeProsumersCount + insight.consumersCount;
  const prosumerPct =
    totalTypedMembers > 0 ? (insight.activeProsumersCount / totalTypedMembers) * 100 : 0;

  const approvedCount = readings.filter((r) => r.status === 'APPROVED').length;
  const pendingCount = readings.filter((r) => r.status === 'PENDING_REVIEW').length;
  const correctionCount = readings.filter((r) => r.status === 'CORRECTION_REQUESTED').length;
  const rejectedCount = readings.filter((r) => r.status === 'REJECTED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">
            {insight.communityName} · Coordinator Dashboard
          </h1>
          <p className="text-sm text-[#64748B]">
            Approved generation &amp; consumption analytics, review backlog, and data-quality
            alerts.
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
              Clear
            </Button>
          )}
          <Link to="/app/readings">
            <Button variant="lime" size="sm">
              Review Queue ({insight.pendingReadingApprovalsCount})
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Top Row: KPI Micro-Infographics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiInfographicCard
          label="Approved Solar Generation"
          value={insight.totalApprovedGenerationKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.registeredInstallationsCount} approved arrays`}
          accent="green"
          series={genSeries}
          icon={<Sun className="w-4 h-4" />}
          delay={0}
        />
        <KpiInfographicCard
          label="Approved Grid Consumption"
          value={insight.totalApprovedConsumptionKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.totalResidencesCount} total residences`}
          accent="blue"
          series={consSeries}
          icon={<Zap className="w-4 h-4" />}
          delay={0.05}
        />
        <KpiInfographicCard
          label="Est. Self-Consumption"
          value={insight.estimatedSelfConsumptionKwh}
          decimals={1}
          unit="kWh"
          hint={`${insight.activeProsumersCount} prosumers · ${insight.consumersCount} members`}
          accent="green"
          icon={<CheckCircle2 className="w-4 h-4" />}
          delay={0.1}
        />
        <KpiInfographicCard
          label="Pending & Data Alerts"
          value={insight.pendingReadingApprovalsCount}
          unit="pending"
          hint={`${insight.openAnomaliesCount} open anomaly alert(s)`}
          accent="navy"
          icon={
            insight.openAnomaliesCount > 0 ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <Activity className="w-4 h-4" />
            )
          }
          delay={0.15}
        />
      </div>

      {/* Middle Row: Minimal Trend Area Chart (8) + Segmented Energy Distribution Donut (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Energy Trends — Generation vs Consumption</CardTitle>
          </CardHeader>
          <CardBody>
            <MinimalTrendChart data={monthly} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Energy Distribution</CardTitle>
          </CardHeader>
          <CardBody>
            <SegmentedDonutChart
              centerLabel="Total Volume"
              segments={[
                { label: 'Self-Consumed', value: selfConsumed, color: '#16A34A' },
                { label: 'Available Surplus', value: surplus, color: '#C9F75D' },
                { label: 'Grid Consumed', value: gridImport, color: '#0754C8' },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {/* Lower Row: Utilization Rings (4) + Solar Activity Heatmap (4) + Top Installations (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Community Utilization</CardTitle>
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
                  label: 'Solar Self-Use Ratio',
                  percent: selfUsePct,
                  valueLabel: `${selfConsumed.toLocaleString()} kWh`,
                  color: '#0754C8',
                },
                {
                  label: 'Prosumer Share',
                  percent: prosumerPct,
                  valueLabel: `${insight.activeProsumersCount}/${totalTypedMembers}`,
                  color: '#082C65',
                },
              ]}
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Solar &amp; Meter Activity</CardTitle>
          </CardHeader>
          <CardBody>
            <SolarActivityHeatmap readings={readings} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Top Solar Installations</CardTitle>
            <Link
              to="/app/installations"
              className="text-xs font-semibold text-[#0754C8] hover:underline"
            >
              Manage →
            </Link>
          </CardHeader>
          <CardBody>
            <TopInstallationsCard installations={installations} />
          </CardBody>
        </Card>
      </div>

      {/* Bottom Row: Segmented Reading Performance (6) + Sustainability Impact (6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Reading Verification Performance</CardTitle>
          </CardHeader>
          <CardBody>
            <SegmentedPerformanceBar
              title="Community Reading Submissions"
              headlineValue={readings.length}
              headlineUnit="loaded submissions"
              segments={[
                { label: 'Approved', count: approvedCount, color: '#16A34A' },
                { label: 'Pending Review', count: pendingCount, color: '#0754C8' },
                { label: 'Correction Req.', count: correctionCount, color: '#38BDF8' },
                { label: 'Rejected', count: rejectedCount, color: '#082C65' },
              ]}
              note="Official community totals include Coordinator-approved readings only."
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Sustainability Impact</CardTitle>
            <Link to="/app/reports" className="text-xs font-semibold text-[#0754C8] hover:underline">
              Export Reports →
            </Link>
          </CardHeader>
          <CardBody>
            <SustainabilityImpactCard
              generationKwh={insight.totalApprovedGenerationKwh}
              sharedOrSelfConsumedKwh={insight.estimatedSelfConsumptionKwh}
              avoidedCo2Kg={report?.estimatedAvoidedEmissionsKgCo2 ?? null}
              emissionFactorLabel={
                report?.emissionFactorKgPerKwh
                  ? `${report.emissionFactorKgPerKwh} kg CO₂/kWh (${report.emissionFactorSource})`
                  : undefined
              }
              completenessPercent={insight.readingCompletenessPercent}
              disclaimer={report?.methodologyDisclosure}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
