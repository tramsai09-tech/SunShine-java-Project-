import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { History } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { ReadingResponse, ReadingReviewResponse, ReadingStatus } from '../../types/api';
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
  textareaClass,
} from '../../components/ui';

export function ManagerReadingsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'PENDING' | 'ALL'>('PENDING');
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | ''>('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [readings, setReadings] = useState<ReadingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<ReadingResponse | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED'>('APPROVED');
  const [remarks, setRemarks] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<ReadingResponse | null>(null);
  const [historyItems, setHistoryItems] = useState<ReadingReviewResponse[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res =
        tab === 'PENDING'
          ? await api.getPendingReadings(page, 20)
          : await api.getReadings(statusFilter || undefined, page, 20);
      setReadings(res.content);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load readings');
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openHistory = async (r: ReadingResponse) => {
    const [detail, items] = await Promise.all([api.getReading(r.id), api.getReadingHistory(r.id)]);
    setHistoryTarget(detail);
    setHistoryItems(items);
  };

  const handleReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmitting(true);
    setReviewError(null);
    try {
      await api.reviewReading(reviewTarget.id, {
        decision,
        remarks: remarks.trim() || undefined,
      });
      showToast(`Reading #${reviewTarget.id} marked ${decision}`, 'success');
      setReviewTarget(null);
      setRemarks('');
      await load();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Reading Verification Queue</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Verify submitted kWh values, supporting evidence, and anomaly flags.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('PENDING');
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'PENDING'
                  ? 'bg-[var(--bg-inverse)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Pending Queue
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('ALL');
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'ALL'
                  ? 'bg-[var(--bg-inverse)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              All Readings
            </button>
          </div>

          {tab === 'ALL' && (
            <select
              aria-label="Filter readings by status"
              className={`${inputClass} w-44 h-9 text-xs`}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ReadingStatus | '');
                setPage(0);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PENDING_REVIEW">PENDING_REVIEW</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : readings.length === 0 ? (
        <EmptyState title="Queue is clear" description="No readings match the current filter." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] border-b border-[var(--border-default)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Residence &amp; Submitter</th>
                  <th className="py-3 px-4 font-medium">Type &amp; Meter</th>
                  <th className="py-3 px-4 font-medium">Period</th>
                  <th className="py-3 px-4 font-medium text-right">Effective kWh</th>
                  <th className="py-3 px-4 font-medium">Status &amp; Flags</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {readings.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="py-3.5 px-4">
                      <p className="font-medium">
                        {r.blockNumber}-{r.flatNumber}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">{r.submittedByName}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium">{r.readingType}</p>
                      <p className="text-xs font-mono-num text-[var(--text-muted)]">
                        {r.meterIdentifier}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-[var(--text-secondary)]">
                      {r.periodStart} → {r.periodEnd}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                      {r.effectiveKwh.toLocaleString()} kWh
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={r.status} />
                        {r.anomalies.map((a) => (
                          <span
                            key={a.id}
                            className="text-[11px] font-mono-num text-[var(--status-danger)]"
                          >
                            {a.anomalyType} ({a.severity})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      <Button size="sm" variant="ghost" onClick={() => openHistory(r)}>
                        <History className="w-3.5 h-3.5" />
                        Details
                      </Button>
                      {r.status !== 'APPROVED' && (
                        <Button
                          size="sm"
                          variant="solar"
                          onClick={() => {
                            setReviewTarget(r);
                            setDecision('APPROVED');
                            setRemarks('');
                            setReviewError(null);
                          }}
                        >
                          Review
                        </Button>
                      )}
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
      )}

      <Modal
        open={Boolean(reviewTarget)}
        title={`Review Reading #${reviewTarget?.id ?? ''}`}
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <form onSubmit={handleReview} className="space-y-4">
            {reviewError && <ErrorBanner message={reviewError} />}
            <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] text-xs space-y-1">
              <p>
                <strong>Residence:</strong> {reviewTarget.blockNumber}-{reviewTarget.flatNumber} (
                {reviewTarget.submittedByName})
              </p>
              <p>
                <strong>Reading:</strong> {reviewTarget.effectiveKwh} kWh ({reviewTarget.readingType}
                , {reviewTarget.periodStart} to {reviewTarget.periodEnd})
              </p>
              {reviewTarget.evidences.length > 0 && (
                <p>
                  <strong>Evidence:</strong>{' '}
                  {reviewTarget.evidences.map((ev) => ev.originalFilename).join(', ')}
                </p>
              )}
              {reviewTarget.anomalies.length > 0 && (
                <p className="text-[var(--status-danger)]">
                  <strong>Anomalies:</strong>{' '}
                  {reviewTarget.anomalies.map((a) => a.description).join(' | ')}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rev-decision" className={labelClass}>Decision</label>
              <select
                id="rev-decision"
                className={inputClass}
                value={decision}
                onChange={(e) =>
                  setDecision(
                    e.target.value as 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED'
                  )
                }
              >
                <option value="APPROVED">APPROVED</option>
                <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div>
              <label htmlFor="rev-remarks" className={labelClass}>Remarks</label>
              <textarea
                id="rev-remarks"
                rows={3}
                className={textareaClass}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Matches electricity bill / inverter log..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Submit Review'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(historyTarget)}
        title={`Reading #${historyTarget?.id ?? ''} · Details & Review Log`}
        onClose={() => setHistoryTarget(null)}
      >
        {historyTarget && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] text-xs space-y-1">
              <p><strong>Meter:</strong> {historyTarget.meterIdentifier} ({historyTarget.readingMode})</p>
              <p><strong>Submitted Quantity:</strong> {historyTarget.quantityKwh} kWh</p>
              {historyTarget.calculatedKwh !== null && (
                <p><strong>Calculated Period kWh:</strong> {historyTarget.calculatedKwh} kWh</p>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Review History</p>
              {historyItems.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No review decisions recorded yet.</p>
              ) : (
                historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{item.reviewerName}</span>
                      <StatusBadge status={item.decision} />
                    </div>
                    {item.remarks && <p className="text-xs text-[var(--text-secondary)]">{item.remarks}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
