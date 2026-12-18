import { useCallback, useEffect, useState } from 'react';
import { Download, Info, Leaf, Sun, Zap } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type {
  CommunityInsightResponse,
  EmissionReportResponse,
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
import { SustainabilityImpactCard } from '../../components/infographics/SustainabilityImpactCard';
import { RoundedTrackBarChart } from '../../components/infographics/RoundedTrackBarChart';
import { SegmentedPerformanceBar } from '../../components/infographics/SegmentedPerformanceBar';

export function ManagerReportsPage() {
  const { showToast } = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState<EmissionReportResponse | null>(null);
  const [insight, setInsight] = useState<CommunityInsightResponse | null>(null);
  const [monthly, setMonthly] = useState<MonthlyTrendPoint[]>([]);
  const [readings, setReadings] = useState<ReadingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rep, ins, mon, rds] = await Promise.all([
        api.getEmissionReport(from || undefined, to || undefined),
        api.getCommunityInsights(from || undefined, to || undefined),
        api.getMonthlyTrends(from || undefined, to || undefined),
        api.getReadings(undefined, 0, 100),
      ]);
      setReport(rep);
      setInsight(ins);
      setMonthly(mon);
      setReadings(rds.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load emission report');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async (format: 'csv' | 'pdf') => {
    try {
      await api.downloadEmissionReport(format, from || undefined, to || undefined);
      showToast(`Downloaded ${format.toUpperCase()} energy report`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const approvedCount = readings.filter((r) => r.status === 'APPROVED').length;
  const pendingCount = readings.filter((r) => r.status === 'PENDING_REVIEW').length;
  const correctionCount = readings.filter((r) => r.status === 'CORRECTION_REQUESTED').length;
  const rejectedCount = readings.filter((r) => r.status === 'REJECTED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Energy &amp; Emissions Reports</h1>
          <p className="text-sm text-[#64748B]">
            Approved generation and consumption totals with documented grid emission factor
            estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Report start date"
            className={`${inputClass} w-36 h-9 text-xs`}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <input
            type="date"
            aria-label="Report end date"
            className={`${inputClass} w-36 h-9 text-xs`}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleExport('pdf')}>
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </Button>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : report ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiInfographicCard
              label="Approved Generation"
              value={report.approvedGenerationKwh}
              decimals={1}
              unit="kWh"
              accent="green"
              series={monthly.map((m) => Number(m.generationKwh))}
              icon={<Sun className="w-4 h-4" />}
            />
            <KpiInfographicCard
              label="Approved Consumption"
              value={report.approvedConsumptionKwh}
              decimals={1}
              unit="kWh"
              accent="blue"
              series={monthly.map((m) => Number(m.consumptionKwh))}
              icon={<Zap className="w-4 h-4" />}
            />
            {report.emissionFactorKgPerKwh != null && report.estimatedAvoidedEmissionsKgCo2 != null ? (
              <KpiInfographicCard
                label="Est. Avoided Emissions"
                value={report.estimatedAvoidedEmissionsKgCo2}
                decimals={1}
                unit="kg CO₂"
                hint={`Factor: ${report.emissionFactorKgPerKwh} kg/kWh`}
                accent="navy"
                icon={<Leaf className="w-4 h-4" />}
              />
            ) : (
              <KpiInfographicCard
                label="Reading Completeness"
                value={insight ? insight.readingCompletenessPercent : 0}
                decimals={1}
                unit="%"
                hint="No active grid emission factor configured"
                accent="navy"
                icon={<Leaf className="w-4 h-4" />}
              />
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Monthly Renewable Generation Breakdown</CardTitle>
              </CardHeader>
              <CardBody>
                <RoundedTrackBarChart
                  data={monthly.slice(-7).map((m) => ({
                    label: m.month.slice(2),
                    value: Number(m.generationKwh),
                  }))}
                />
              </CardBody>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Verification Completeness</CardTitle>
              </CardHeader>
              <CardBody>
                <SegmentedPerformanceBar
                  title="Readings Included in Report"
                  headlineValue={`${insight ? insight.readingCompletenessPercent.toFixed(1) : '—'}%`}
                  headlineUnit="completeness"
                  segments={[
                    { label: 'Approved', count: approvedCount, color: '#16A34A' },
                    { label: 'Pending', count: pendingCount, color: '#0754C8' },
                    { label: 'Correction', count: correctionCount, color: '#38BDF8' },
                    { label: 'Rejected', count: rejectedCount, color: '#082C65' },
                  ]}
                  note="Only APPROVED readings contribute to official energy & emissions totals."
                />
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Sustainability Impact &amp; Emissions Factor Disclosure</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <SustainabilityImpactCard
                generationKwh={report.approvedGenerationKwh}
                sharedOrSelfConsumedKwh={insight?.estimatedSelfConsumptionKwh ?? 0}
                avoidedCo2Kg={report.estimatedAvoidedEmissionsKgCo2 ?? null}
                completenessPercent={insight?.readingCompletenessPercent}
              />

              {report.emissionFactorKgPerKwh != null && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#101828]">
                    <Info className="w-4 h-4 text-[#0754C8]" />
                    Estimate Methodology Disclaimer
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {report.methodologyDisclosure}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono-num text-[#101828]">
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Factor Value</span>
                      {report.emissionFactorKgPerKwh} kg CO₂ / kWh
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Source &amp; Effective Date</span>
                      {report.emissionFactorSource} ({report.emissionFactorEffectiveFrom})
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Calculation Period</span>
                      {report.fromDate || 'All time'} → {report.toDate || 'Present'}
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
