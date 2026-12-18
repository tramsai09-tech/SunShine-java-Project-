import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BatteryCharging, Bell, CheckCircle2, Info, Sun, Zap } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  CommunityInsightResponse,
  InstallationSummaryPoint,
  MonthlyTrendPoint,
  NotificationResponse,
  PersonalInsightResponse,
  ReadingResponse,
} from '../../types/api';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  ErrorBanner,
  SkeletonRows,
  StatusBadge,
} from '../../components/ui';
import { KpiInfographicCard } from '../../components/infographics/KpiInfographicCard';
import { RoundedTrackBarChart } from '../../components/infographics/RoundedTrackBarChart';
import { SegmentedDonutChart } from '../../components/infographics/SegmentedDonutChart';
import { ConcentricUtilizationRings } from '../../components/infographics/ConcentricUtilizationRings';
import { SolarActivityHeatmap } from '../../components/infographics/SolarActivityHeatmap';
import { SegmentedPerformanceBar } from '../../components/infographics/SegmentedPerformanceBar';
import { SustainabilityImpactCard } from '../../components/infographics/SustainabilityImpactCard';

export function MemberOverview() {
  const [personal, setPersonal] = useState<PersonalInsightResponse | null>(null);
  const [community, setCommunity] = useState<CommunityInsightResponse | null>(null);
  const [monthly, setMonthly] = useState<MonthlyTrendPoint[]>([]);
  const [installations, setInstallations] = useState<InstallationSummaryPoint[]>([]);
  const [myReadings, setMyReadings] = useState<ReadingResponse[]>([]);
  const [alerts, setAlerts] = useState<NotificationResponse[]>([]);
  const [barMode, setBarMode] = useState<'MONTHLY' | 'INSTALLATIONS'>('MONTHLY');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, c, m, inst, r, n] = await Promise.all([
        api.getPersonalInsights(),
        api.getCommunityInsights(),
        api.getMonthlyTrends(),
        api.getInstallationInsights(),
        api.getMyReadings(0, 50),
        api.getNotifications(0, 4),
      ]);
      setPersonal(p);
      setCommunity(c);
      setMonthly(m);
      setInstallations(inst);
      setMyReadings(r.content);
      setAlerts(n.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <SkeletonRows rows={5} />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!personal || !community) return null;

  const genSeries = monthly.map((m) => Number(m.generationKwh));
  const consSeries = monthly.map((m) => Number(m.consumptionKwh));

  // Energy distribution (personal if residence has generation/consumption, otherwise community)
  const usePersonalDist =
    personal.totalApprovedGenerationKwh > 0 || personal.totalApprovedConsumptionKwh > 0;
  const distGen = usePersonalDist
    ? personal.totalApprovedGenerationKwh
    : community.totalApprovedGenerationKwh;
  const distCons = usePersonalDist
    ? personal.totalApprovedConsumptionKwh
    : community.totalApprovedConsumptionKwh;
  const distSelf = Math.min(distGen, distCons);
  const distSurplus = Math.max(0, distGen - distSelf);
  const distGrid = Math.max(0, distCons - distSelf);

  const totalSubmissions =
    personal.approvedReadingsCount +
    personal.pendingReadingsCount +
    personal.rejectedReadingsCount;
  const approvalPct =
    totalSubmissions > 0 ? Math.round((personal.approvedReadingsCount / totalSubmissions) * 100) : 0;
  const communitySelfPct =
    community.totalApprovedGenerationKwh > 0
      ? Math.min(
          100,
          Math.round(
            (community.estimatedSelfConsumptionKwh / community.totalApprovedGenerationKwh) * 100
          )
        )
      : 0;

  const barData =
    barMode === 'MONTHLY'
      ? monthly.slice(-7).map((m) => ({
          label: m.month.slice(2),
          value: Number(m.generationKwh),
        }))
      : installations.slice(0, 7).map((i) => ({
          label: `${i.blockNumber}-${i.flatNumber}`,
          value: Number(i.approvedGenerationKwh),
        }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Energy Dashboard</h1>
          <p className="text-sm text-[#64748B]">
            Your approved residence metrics alongside {community.communityName} community insights.
          </p>
        </div>
        <Link to="/app/readings">
          <Button variant="lime">
            Submit Energy Reading
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      {/* Top Row: KPI Micro-Infographics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiInfographicCard
          label="My Approved Generation"
          value={personal.totalApprovedGenerationKwh}
          decimals={1}
          unit="kWh"
          hint={`${personal.myInstallationsCount} installation(s)`}
          accent="green"
          series={genSeries}
          icon={<Sun className="w-4 h-4" />}
          delay={0}
        />
        <KpiInfographicCard
          label="My Approved Consumption"
          value={personal.totalApprovedConsumptionKwh}
          decimals={1}
          unit="kWh"
          hint="Verified grid imports"
          accent="blue"
          series={consSeries}
          icon={<Zap className="w-4 h-4" />}
          delay={0.05}
        />
        <KpiInfographicCard
          label="Est. Net Energy Balance"
          value={personal.estimatedNetEnergyBalanceKwh}
          decimals={1}
          unit="kWh"
          hint={`${personal.approvedReadingsCount} approved · ${personal.pendingReadingsCount} pending`}
          accent="green"
          icon={<BatteryCharging className="w-4 h-4" />}
          delay={0.1}
        />
        <KpiInfographicCard
          label="Community Completeness"
          value={community.readingCompletenessPercent}
          decimals={1}
          unit="%"
          hint={`${community.registeredInstallationsCount} approved community arrays`}
          accent="navy"
          icon={<CheckCircle2 className="w-4 h-4" />}
          delay={0.15}
        />
      </div>

      {personal.balanceDisclaimer && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-[#38BDF8]/35 bg-[#EAF3FF]/60 text-xs text-[#082C65]">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#0754C8]" />
          <span>{personal.balanceDisclaimer}</span>
        </div>
      )}

      {/* Middle Row: Asymmetric 7 + 5 Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Energy Generation Overview</CardTitle>
              <p className="text-xs text-[#64748B] mt-0.5">
                Approved solar output with peak period highlight
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setBarMode('MONTHLY')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  barMode === 'MONTHLY' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBarMode('INSTALLATIONS')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  barMode === 'INSTALLATIONS'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                Arrays
              </button>
            </div>
          </CardHeader>
          <CardBody>
            <RoundedTrackBarChart data={barData} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>
                {usePersonalDist ? 'My Energy Distribution' : 'Community Energy Distribution'}
              </CardTitle>
              <p className="text-xs text-[#64748B] mt-0.5">
                Approved generation vs consumption mix
              </p>
            </div>
          </CardHeader>
          <CardBody>
            <SegmentedDonutChart
              centerLabel="Combined"
              segments={[
                { label: 'Self-Consumed', value: distSelf, color: '#16A34A' },
                { label: 'Available Surplus', value: distSurplus, color: '#C9F75D' },
                { label: 'Grid Consumed', value: distGrid, color: '#0754C8' },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {/* Lower Row: Concentric Utilization Rings + Solar Activity Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Utilization &amp; Verification Rings</CardTitle>
          </CardHeader>
          <CardBody>
            <ConcentricUtilizationRings
              primaryPercent={community.readingCompletenessPercent}
              primaryLabel="Completeness"
              rings={[
                {
                  label: 'Community Completeness',
                  percent: community.readingCompletenessPercent,
                  valueLabel: `${community.totalResidencesCount} flats`,
                  color: '#16A34A',
                },
                {
                  label: 'My Reading Approval',
                  percent: approvalPct,
                  valueLabel: `${personal.approvedReadingsCount}/${totalSubmissions}`,
                  color: '#0754C8',
                },
                {
                  label: 'Community Self-Use',
                  percent: communitySelfPct,
                  valueLabel: `${community.estimatedSelfConsumptionKwh.toLocaleString()} kWh`,
                  color: '#082C65',
                },
              ]}
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-7 flex flex-col justify-between">
          <CardHeader>
            <div>
              <CardTitle>Meter Reading Activity Heatmap</CardTitle>
              <p className="text-xs text-[#64748B] mt-0.5">
                Daily prorated kWh intensity across your submitted reading periods
              </p>
            </div>
          </CardHeader>
          <CardBody className="space-y-6">
            <SolarActivityHeatmap readings={myReadings} />

            <div className="pt-4 border-t border-[#E2E8F0]">
              <SegmentedPerformanceBar
                title="My Submission Verification Breakdown"
                headlineValue={totalSubmissions}
                headlineUnit="total readings"
                segments={[
                  { label: 'Approved', count: personal.approvedReadingsCount, color: '#16A34A' },
                  { label: 'Pending', count: personal.pendingReadingsCount, color: '#0754C8' },
                  { label: 'Rejected', count: personal.rejectedReadingsCount, color: '#082C65' },
                ]}
              />
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Bottom Row: Sustainability Summary + Recent Submissions & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Community Renewable Impact</CardTitle>
            <Link to="/app/insights" className="text-xs font-semibold text-[#0754C8] hover:underline">
              Full Insights →
            </Link>
          </CardHeader>
          <CardBody>
            <SustainabilityImpactCard
              generationKwh={community.totalApprovedGenerationKwh}
              sharedOrSelfConsumedKwh={community.estimatedSelfConsumptionKwh}
              avoidedCo2Kg={null}
              completenessPercent={community.readingCompletenessPercent}
              disclaimer="Avoided CO₂ calculations are published in the Cooperative Coordinator emission report when an active grid factor is configured."
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recent Submissions &amp; Alerts</CardTitle>
            <Bell className="w-4 h-4 text-[#64748B]" />
          </CardHeader>
          <CardBody className="space-y-3">
            {myReadings.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xl border border-[#E2E8F0] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#101828] truncate">
                    {r.readingType} · {r.meterIdentifier}
                  </p>
                  <p className="text-[11px] font-mono-num text-[#64748B]">
                    {r.periodStart} → {r.periodEnd}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      r.readingType === 'PRODUCTION' ? 'text-[#16A34A]' : 'text-[#0754C8]'
                    }`}
                  >
                    {r.effectiveKwh.toLocaleString()} kWh
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              </div>
            ))}
            {alerts.slice(0, 2).map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs space-y-0.5"
              >
                <span className="font-mono-num text-[10px] font-semibold text-[#0754C8]">
                  {n.notificationType}
                </span>
                <p className="text-[#101828] leading-snug">{n.message}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
