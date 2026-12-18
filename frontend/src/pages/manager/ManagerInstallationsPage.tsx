import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Search, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { GroupInstallationModal } from '../../components/GroupInstallationModal';
import type { InstallationResponse, InstallationStatus } from '../../types/api';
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

export function ManagerInstallationsPage() {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<InstallationStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [items, setItems] = useState<InstallationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [target, setTarget] = useState<InstallationResponse | null>(null);
  const [status, setStatus] = useState<InstallationStatus>('APPROVED');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getInstallations(statusFilter || undefined, page, 20);
      setItems(res.content);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load installations');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.installationName.toLowerCase().includes(q) ||
        i.ownerName.toLowerCase().includes(q) ||
        `${i.blockNumber}-${i.flatNumber}`.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setSubmitting(true);
    try {
      await api.reviewInstallation(target.id, {
        status,
        remarks: remarks.trim() || undefined,
      });
      showToast(`Installation marked ${status}`, 'success');
      setTarget(null);
      setRemarks('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Installation Management &amp; Reviews</h1>
          <p className="text-sm text-[#64748B]">
            Approving an installation upgrades the owner to PROSUMER and provisions a solar
            production meter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="lime" size="sm" onClick={() => setGroupOpen(true)}>
            <Users className="w-3.5 h-3.5" />
            Group Installation
          </Button>
          <div className="relative w-56">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search installations"
              placeholder="Search name, owner, flat..."
              className={`${inputClass} pl-9 h-9 text-xs`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter installations by status"
            className={`${inputClass} w-44 h-9 text-xs`}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as InstallationStatus | '');
              setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">SUBMITTED</option>
            <option value="UNDER_REVIEW">UNDER_REVIEW</option>
            <option value="APPROVED">APPROVED</option>
            <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No installations found"
          description="Submitted resident solar installations will appear here for verification."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Installation</th>
                  <th className="py-3 px-4 font-semibold">Owner &amp; Flat</th>
                  <th className="py-3 px-4 font-semibold">Type &amp; Capacity</th>
                  <th className="py-3 px-4 font-semibold">Commissioned</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((inst) => (
                  <tr key={inst.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#101828]">{inst.installationName}</p>
                      <p className="text-xs text-[#64748B]">{inst.location || 'Residence Roof'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-sm text-[#101828]">{inst.ownerName}</p>
                      <p className="text-xs font-mono-num text-[#64748B]">
                        {inst.blockNumber}-{inst.flatNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono-num text-xs font-bold text-[#16A34A]">
                        {inst.capacityKw} kW
                      </p>
                      <p className="text-xs text-[#64748B]">{inst.installationType}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-[#64748B]">
                      {inst.commissionedOn || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={inst.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        size="sm"
                        variant={inst.status === 'SUBMITTED' ? 'lime' : 'secondary'}
                        onClick={() => {
                          setTarget(inst);
                          setStatus('APPROVED');
                          setRemarks(inst.reviewRemarks || '');
                        }}
                      >
                        Review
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
      )}

      <Modal
        open={Boolean(target)}
        title={`Review Installation · ${target?.installationName ?? ''}`}
        onClose={() => setTarget(null)}
      >
        <form onSubmit={handleReview} className="space-y-4">
          <div>
            <label htmlFor="inst-rev-status" className={labelClass}>Decision</label>
            <select
              id="inst-rev-status"
              className={inputClass}
              value={status}
              onChange={(e) => setStatus(e.target.value as InstallationStatus)}
            >
              <option value="APPROVED">APPROVED</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <div>
            <label htmlFor="inst-rev-remarks" className={labelClass}>Review Remarks</label>
            <textarea
              id="inst-rev-remarks"
              rows={3}
              className={textareaClass}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Updating...' : 'Save Decision'}
            </Button>
          </div>
        </form>
      </Modal>

      <GroupInstallationModal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        onCreated={load}
        isManager
      />
    </div>
  );
}
