import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { History, Lock, Paperclip, Plus, RotateCcw, Sun, Zap } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  EvidenceType,
  InstallationResponse,
  ReadingMode,
  ReadingResponse,
  ReadingReviewResponse,
  ReadingType,
  SourceType,
} from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  inputClass,
  labelClass,
  Modal,
  Pagination,
  SkeletonRows,
  StatusBadge,
} from '../../components/ui';

export function MemberReadingsPage() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [readings, setReadings] = useState<ReadingResponse[]>([]);
  const [typeTab, setTypeTab] = useState<'CONSUMPTION' | 'PRODUCTION' | 'ALL'>('CONSUMPTION');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [installations, setInstallations] = useState<InstallationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;

  const [submitOpen, setSubmitOpen] = useState(false);
  const [readingType, setReadingType] = useState<ReadingType>('CONSUMPTION');
  const [installationId, setInstallationId] = useState<string>('');
  const [periodStart, setPeriodStart] = useState(monthStart);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [quantityKwh, setQuantityKwh] = useState('');
  const [readingMode, setReadingMode] = useState<ReadingMode>('PERIOD_VALUE');
  const [sourceType, setSourceType] = useState<SourceType>('GRID_METER');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('ELECTRICITY_BILL');
  const [isCorrection, setIsCorrection] = useState(false);
  const [parentReadingId, setParentReadingId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [historyTarget, setHistoryTarget] = useState<ReadingResponse | null>(null);
  const [historyItems, setHistoryItems] = useState<ReadingReviewResponse[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        (async () => {
          const [rPage, myInst] = await Promise.all([
            api.getMyReadings(page, 100),
            api.getMyInstallations(),
          ]);
          setReadings(rPage.content);
          setTotalPages(rPage.totalPages);
          setTotalElements(rPage.totalElements);
          const approved = myInst.filter((i) => i.status === 'APPROVED');
          setInstallations(approved);
          if (approved.length > 0) {
            setInstallationId((prev) => prev || String(approved[0].id));
          }
        })(),
        refreshProfile().catch(() => {}),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load readings');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const openHistory = async (r: ReadingResponse) => {
    const [detail, items] = await Promise.all([api.getReading(r.id), api.getReadingHistory(r.id)]);
    setHistoryTarget(detail);
    setHistoryItems(items);
  };

  const openCorrection = (r: ReadingResponse) => {
    setReadingType(r.readingType);
    if (r.installationId) setInstallationId(String(r.installationId));
    setPeriodStart(r.periodStart);
    setPeriodEnd(r.periodEnd);
    setReadingMode(r.readingMode);
    setQuantityKwh(String(r.quantityKwh));
    setSourceType(r.readingType === 'PRODUCTION' ? 'SOLAR_INVERTER' : 'GRID_METER');
    setIsCorrection(true);
    setParentReadingId(String(r.id));
    setSubmitError(null);
    setSubmitOpen(true);
  };

  const handleSubmitReading = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (readingType === 'PRODUCTION') {
        await api.submitProductionReading(
          {
            installationId: Number(installationId),
            periodStart,
            periodEnd,
            quantityKwh: Number(quantityKwh),
            readingMode,
            sourceType,
            correction: isCorrection,
            parentReadingId: isCorrection && parentReadingId ? Number(parentReadingId) : undefined,
          },
          file
        );
      } else {
        await api.submitConsumptionReading(
          {
            periodStart,
            periodEnd,
            quantityKwh: Number(quantityKwh),
            readingMode,
            sourceType,
            evidenceType,
            correction: isCorrection,
            parentReadingId: isCorrection && parentReadingId ? Number(parentReadingId) : undefined,
          },
          file
        );
      }
      setSubmitOpen(false);
      showToast('Energy reading submitted for Coordinator review', 'success');
      setQuantityKwh('');
      setFile(null);
      setIsCorrection(false);
      setParentReadingId('');
      await load();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit reading');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Meter Readings</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Submit consumption or solar production readings with supporting evidence.
          </p>
        </div>
        {user?.residenceId && (
          <Button
            variant="solar"
            onClick={() => {
              setIsCorrection(false);
              setParentReadingId('');
              setSubmitError(null);
              setSubmitOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Submit Reading
          </Button>
        )}
      </div>

      {!user?.residenceId && (
        <ErrorBanner message="Your account is not assigned to a residence yet. Contact your Community Manager." />
      )}

      {/* Separated Classification Tabs: Consumptions vs Productions */}
      {!loading && !error && readings.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setTypeTab('CONSUMPTION')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                typeTab === 'CONSUMPTION'
                  ? 'bg-[#0754C8] text-white shadow-xs'
                  : 'text-[#64748B] hover:bg-[#EAF3FF]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Consumptions ({readings.filter((r) => r.readingType === 'CONSUMPTION').length})
            </button>
            <button
              type="button"
              onClick={() => setTypeTab('PRODUCTION')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                typeTab === 'PRODUCTION'
                  ? 'bg-[#16A34A] text-white shadow-xs'
                  : 'text-[#64748B] hover:bg-[#F0FDF4]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Productions ({readings.filter((r) => r.readingType === 'PRODUCTION').length})
            </button>
            <button
              type="button"
              onClick={() => setTypeTab('ALL')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                typeTab === 'ALL'
                  ? 'bg-[#082C65] text-white shadow-xs'
                  : 'text-[#64748B] hover:bg-[#F8FAFC]'
              }`}
            >
              All ({readings.length})
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <SkeletonRows rows={5} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : readings.length === 0 ? (
        <EmptyState
          title="No readings submitted yet"
          description="Submit your first consumption or rooftop solar production reading to track energy balance."
        />
      ) : (
        (() => {
          const visibleReadings =
            typeTab === 'ALL'
              ? readings
              : readings.filter((r) => r.readingType === typeTab);
          if (visibleReadings.length === 0) {
            return (
              <EmptyState
                title={`No ${typeTab.toLowerCase()} readings found`}
                description={
                  typeTab === 'PRODUCTION'
                    ? 'Production readings appear here once your installation is approved and you submit solar generation.'
                    : 'Submit your first consumption reading to track grid electricity usage.'
                }
              />
            );
          }
          return (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] border-b border-[var(--border-default)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Type &amp; Meter</th>
                  <th className="py-3 px-4 font-medium">Period</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-4 font-medium text-right">Effective kWh</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Evidence</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {visibleReadings.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          r.readingType === 'PRODUCTION'
                            ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                            : 'bg-[#EAF3FF] text-[#0754C8] border border-[#BFDBFE]'
                        }`}
                      >
                        {r.readingType === 'PRODUCTION' ? (
                          <Sun className="w-3 h-3" />
                        ) : (
                          <Zap className="w-3 h-3" />
                        )}
                        {r.readingType}
                      </span>
                      <p className="mt-1 text-xs font-mono-num text-[var(--text-muted)]">
                        {r.meterIdentifier}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-[var(--text-secondary)]">
                      {r.periodStart} → {r.periodEnd}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)]">
                      {r.readingMode}
                      {r.correction && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-solar-soft)] text-[#92400e]">
                          CORRECTION #{r.parentReadingId}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                      {r.effectiveKwh.toLocaleString()} kWh
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={r.status} />
                        {r.anomalies.length > 0 && (
                          <span className="text-[11px] text-[var(--status-danger)]">
                            {r.anomalies.length} anomaly flag(s)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)]">
                      {r.evidences.length > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="w-3.5 h-3.5" />
                          {r.evidences[0].originalFilename}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1">
                      {(r.status === 'REJECTED' || r.status === 'CORRECTION_REQUESTED') && (
                        <Button size="sm" variant="secondary" onClick={() => openCorrection(r)}>
                          <RotateCcw className="w-3.5 h-3.5" />
                          Correct
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => openHistory(r)}>
                        <History className="w-3.5 h-3.5" />
                        Log
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={setPage}
            />
          </div>
        </Card>
          );
        })()
      )}

      {/* Submit Reading Modal */}
      <Modal
        open={submitOpen}
        title={isCorrection ? `Submit Correction (Parent #${parentReadingId})` : 'Submit Energy Reading'}
        onClose={() => setSubmitOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitReading} className="space-y-4">
          {submitError && <ErrorBanner message={submitError} />}

          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#082C65]">
                Reading Type *
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  readingType === 'CONSUMPTION'
                    ? 'bg-[#EAF3FF] text-[#0754C8]'
                    : 'bg-[#F0FDF4] text-[#16A34A]'
                }`}
              >
                Selected: {readingType}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['CONSUMPTION', 'PRODUCTION'] as const).map((t) => {
                const isProdLocked =
                  t === 'PRODUCTION' && (user?.memberType !== 'PROSUMER' || installations.length === 0);
                const isSelected = readingType === t;
                const activeCls =
                  t === 'CONSUMPTION'
                    ? 'bg-[#0754C8] text-white border-[#0754C8] shadow-sm ring-2 ring-[#0754C8]/25'
                    : 'bg-[#16A34A] text-white border-[#16A34A] shadow-sm ring-2 ring-[#16A34A]/25';

                return (
                  <button
                    key={t}
                    type="button"
                    disabled={isProdLocked}
                    onClick={() => {
                      if (isProdLocked) return;
                      setReadingType(t);
                      setSourceType(t === 'PRODUCTION' ? 'SOLAR_INVERTER' : 'GRID_METER');
                    }}
                    className={`h-11 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-2 transition-all ${
                      isProdLocked
                        ? 'bg-[#F1F5F9] text-[#94A3B8] border-[#E2E8F0] cursor-not-allowed opacity-75'
                        : isSelected
                          ? `${activeCls} cursor-pointer`
                          : 'bg-white text-[#101828] border-[#CBD5E1] hover:bg-[#EAF3FF] cursor-pointer'
                    }`}
                  >
                    {t === 'CONSUMPTION' ? (
                      <Zap className="w-4 h-4" />
                    ) : isProdLocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-4 h-4" />
                    )}
                    <span>{t}</span>
                  </button>
                );
              })}
            </div>
            {(user?.memberType !== 'PROSUMER' || installations.length === 0) && (
              <p className="text-[11px] text-[#64748B]">
                <strong>Production</strong> readings unlock only after your account is converted to{' '}
                <strong>PROSUMER</strong> (when your installation is approved by your Community Admin).
              </p>
            )}
          </div>

          {readingType === 'PRODUCTION' && (
            <div>
              <label htmlFor="read-inst" className={labelClass}>Approved Installation *</label>
              {installations.length === 0 ? (
                <p className="text-xs text-[var(--status-danger)]">
                  No approved installation found for your residence yet.
                </p>
              ) : (
                <select
                  id="read-inst"
                  required
                  className={inputClass}
                  value={installationId}
                  onChange={(e) => setInstallationId(e.target.value)}
                >
                  {installations.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.installationName} ({i.capacityKw} kW)
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="read-start" className={labelClass}>Period Start *</label>
              <input
                id="read-start"
                type="date"
                required
                max={today}
                className={inputClass}
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="read-end" className={labelClass}>Period End *</label>
              <input
                id="read-end"
                type="date"
                required
                max={today}
                className={inputClass}
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="read-kwh" className={labelClass}>Quantity (kWh) *</label>
              <input
                id="read-kwh"
                type="number"
                step="0.001"
                min="0"
                required
                className={inputClass}
                value={quantityKwh}
                onChange={(e) => setQuantityKwh(e.target.value)}
                placeholder="425.5"
              />
            </div>
            <div>
              <label htmlFor="read-mode" className={labelClass}>Reading Mode</label>
              <select
                id="read-mode"
                className={inputClass}
                value={readingMode}
                onChange={(e) => setReadingMode(e.target.value as ReadingMode)}
              >
                <option value="PERIOD_VALUE">PERIOD_VALUE</option>
                <option value="CUMULATIVE_VALUE">CUMULATIVE_VALUE</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="read-source" className={labelClass}>Source Type</label>
              <select
                id="read-source"
                className={inputClass}
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as SourceType)}
              >
                <option value="GRID_METER">GRID_METER</option>
                <option value="SOLAR_INVERTER">SOLAR_INVERTER</option>
                <option value="SMART_APP">SMART_APP</option>
                <option value="MANUAL">MANUAL</option>
              </select>
            </div>
            {readingType === 'CONSUMPTION' && (
              <div>
                <label htmlFor="read-ev-type" className={labelClass}>Evidence Type</label>
                <select
                  id="read-ev-type"
                  className={inputClass}
                  value={evidenceType}
                  onChange={(e) => setEvidenceType(e.target.value as EvidenceType)}
                >
                  <option value="ELECTRICITY_BILL">ELECTRICITY_BILL</option>
                  <option value="METER_PHOTO">METER_PHOTO</option>
                  <option value="CSV_EXPORT">CSV_EXPORT</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="read-file" className={labelClass}>
              Supporting File (jpg, png, pdf, csv · max 10MB)
            </label>
            <input
              id="read-file"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[var(--border-default)] file:text-xs file:font-medium file:bg-[var(--bg-subtle)] hover:file:bg-[var(--border-default)]"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={isCorrection}
                onChange={(e) => setIsCorrection(e.target.checked)}
              />
              Mark as correction of an existing reading
            </label>
            {isCorrection && readings.length > 0 && (
              <select
                aria-label="Select parent reading to correct"
                className={inputClass}
                value={parentReadingId}
                onChange={(e) => setParentReadingId(e.target.value)}
              >
                <option value="">Select parent reading (optional)</option>
                {readings.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.id} · {r.readingType} · {r.periodStart} to {r.periodEnd} ({r.effectiveKwh} kWh)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSubmitOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="solar"
              disabled={submitting || (readingType === 'PRODUCTION' && installations.length === 0)}
            >
              {submitting ? 'Submitting...' : 'Submit Reading'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Review History & Detail Modal */}
      <Modal
        open={Boolean(historyTarget)}
        title={`Reading #${historyTarget?.id ?? ''} · Review History`}
        onClose={() => setHistoryTarget(null)}
      >
        {historyTarget && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] text-xs space-y-1">
              <p><strong>Meter:</strong> {historyTarget.meterIdentifier} ({historyTarget.readingMode})</p>
              <p><strong>Period:</strong> {historyTarget.periodStart} → {historyTarget.periodEnd}</p>
              <p><strong>Quantity:</strong> {historyTarget.quantityKwh} kWh (Effective: {historyTarget.effectiveKwh} kWh)</p>
              {historyTarget.evidences.length > 0 && (
                <p>
                  <strong>Evidence:</strong>{' '}
                  {historyTarget.evidences
                    .map((ev) => `${ev.originalFilename} (${ev.evidenceType})`)
                    .join(', ')}
                </p>
              )}
              {historyTarget.anomalies.length > 0 && (
                <div className="pt-1 space-y-1 text-[#DC2626]">
                  <strong>Data-Quality Alerts:</strong>
                  {historyTarget.anomalies.map((a) => (
                    <p key={a.id}>
                      [{a.severity}] {a.anomalyType} ({a.status}): {a.description}
                    </p>
                  ))}
                </div>
              )}
            </div>
            {historyItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No review decisions recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{item.reviewerName}</span>
                      <StatusBadge status={item.decision} />
                    </div>
                    {item.remarks && (
                      <p className="text-xs text-[var(--text-secondary)]">{item.remarks}</p>
                    )}
                    <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {new Date(item.reviewedAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
