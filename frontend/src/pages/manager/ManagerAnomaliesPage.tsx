import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { AnomalyResponse, AnomalyStatus } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  inputClass,
  SkeletonRows,
  StatusBadge,
} from '../../components/ui';

export function ManagerAnomaliesPage() {
  const [statusFilter, setStatusFilter] = useState<AnomalyStatus | ''>('');
  const [anomalies, setAnomalies] = useState<AnomalyResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnomalies(statusFilter || undefined, 0, 30);
      setAnomalies(res.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load anomalies');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatus = async (id: number, status: AnomalyStatus) => {
    await api.updateAnomalyStatus(id, status);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Anomaly Detection Triage</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Automated checks covering spikes, capacity exceedance, cumulative drops, and duplicates.
          </p>
        </div>

        <select
          aria-label="Filter anomalies by status"
          className={`${inputClass} w-44 h-9 text-xs`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as AnomalyStatus | '')}
        >
          <option value="">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="DISMISSED">DISMISSED</option>
        </select>
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : anomalies.length === 0 ? (
        <EmptyState
          title="No anomalies found"
          description="All submitted readings are within normal operating thresholds."
        />
      ) : (
        <div className="space-y-3">
          {anomalies.map((a) => (
            <Card key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-xs font-semibold">{a.anomalyType}</span>
                  <StatusBadge status={a.severity} />
                  <StatusBadge status={a.status} />
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    Reading #{a.readingId}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-primary)]">{a.description}</p>
                <p className="text-xs font-mono-num text-[var(--text-muted)]">
                  Detected: {new Date(a.detectedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {a.status === 'OPEN' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleStatus(a.id, 'ACKNOWLEDGED')}
                  >
                    Acknowledge
                  </Button>
                )}
                {a.status !== 'RESOLVED' && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => handleStatus(a.id, 'RESOLVED')}
                  >
                    Resolve
                  </Button>
                )}
                {a.status !== 'DISMISSED' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleStatus(a.id, 'DISMISSED')}
                  >
                    Dismiss
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
