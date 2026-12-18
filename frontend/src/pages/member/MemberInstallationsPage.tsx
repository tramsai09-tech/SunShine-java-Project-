import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Eye, Plus, RefreshCw, Search, Sun, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GroupInstallationModal } from '../../components/GroupInstallationModal';
import type {
  InstallationRequest,
  InstallationResponse,
  InstallationSummaryPoint,
  InstallationType,
  ReadingResponse,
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

export function MemberInstallationsPage() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [mine, setMine] = useState<InstallationResponse[]>([]);
  const [explorer, setExplorer] = useState<InstallationResponse[]>([]);
  const [expPage, setExpPage] = useState(0);
  const [expTotalPages, setExpTotalPages] = useState(1);
  const [expTotal, setExpTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [form, setForm] = useState<InstallationRequest>({
    installationName: '',
    installationType: 'ROOFTOP_SOLAR',
    capacityKw: 5,
    location: '',
    commissionedOn: '',
    inverterBrand: '',
    inverterModel: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<InstallationResponse | null>(null);
  const [detailReadings, setDetailReadings] = useState<ReadingResponse[]>([]);
  const [detailSummary, setDetailSummary] = useState<InstallationSummaryPoint | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [myList, expRes] = await Promise.all([
        api.getMyInstallations(),
        api.getInstallations(undefined, expPage, 12),
      ]);
      setMine(myList);
      setExplorer(expRes.content);
      setExpTotalPages(expRes.totalPages);
      setExpTotal(expRes.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load installations');
    } finally {
      setLoading(false);
    }
  }, [expPage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onFocus = () => {
      refreshProfile().catch(() => {});
      load();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load, refreshProfile]);

  const filteredExplorer = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return explorer;
    return explorer.filter(
      (i) =>
        i.installationName.toLowerCase().includes(q) ||
        i.installationType.toLowerCase().includes(q) ||
        (i.location || '').toLowerCase().includes(q) ||
        `${i.blockNumber}-${i.flatNumber}`.toLowerCase().includes(q)
    );
  }, [explorer, search]);

  const openDetail = async (id: number) => {
    const [inst, summaries] = await Promise.all([
      api.getInstallation(id),
      api.getInstallationInsights(),
    ]);
    setDetailTarget(inst);
    setDetailSummary(summaries.find((s) => s.installationId === id) || null);
    if (inst.ownerId && user && inst.ownerId === user.id) {
      const myReadings = await api.getMyReadings(0, 50);
      setDetailReadings(myReadings.content.filter((r) => r.installationId === id));
    } else {
      setDetailReadings([]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await api.createInstallation({
        ...form,
        location: form.location?.trim() || undefined,
        commissionedOn: form.commissionedOn || undefined,
        inverterBrand: form.inverterBrand?.trim() || undefined,
        inverterModel: form.inverterModel?.trim() || undefined,
      });
      setOpen(false);
      showToast(`Installation "${created.installationName}" submitted for approval`, 'success');
      setForm({
        installationName: '',
        installationType: 'ROOFTOP_SOLAR',
        capacityKw: 5,
        location: '',
        commissionedOn: '',
        inverterBrand: '',
        inverterModel: '',
      });
      await load();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to register installation');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Installation Management</h1>
          <p className="text-sm text-[#64748B]">
            Register rooftop or shared solar arrays. Coordinator approval provisions your solar
            meter.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              refreshProfile().catch(() => {});
              load();
            }}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setGroupOpen(true)}>
            <Users className="w-4 h-4" />
            Group Installation
          </Button>
          <Button variant="lime" onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" />
            Register Installation
          </Button>
        </div>
      </div>

      {user?.memberType === 'CONSUMER' && (
        <div className="p-4 rounded-2xl bg-[#EAF3FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#082C65]">
              Upgrade from Consumer to Prosumer
            </p>
            <p className="text-xs text-[#082C65]/80">
              Add your solar installation below. It will be sent to your Community Admin for
              verification — once approved, your account converts to <strong>Prosumer</strong> and
              production meter readings unlock.
            </p>
          </div>
          <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Installation Now
          </Button>
        </div>
      )}

      {loading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              My Installations ({mine.length})
            </h2>
            {mine.length === 0 ? (
              <EmptyState
                title="No installations registered"
                description="Use Register Installation above to submit your rooftop or shared solar details."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mine.map((inst) => (
                  <Card key={inst.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#101828]">
                          {inst.installationName}
                        </h3>
                        <p className="text-xs font-mono-num text-[#64748B]">
                          {inst.installationType} · {inst.capacityKw} kW · {inst.blockNumber}-
                          {inst.flatNumber}
                        </p>
                      </div>
                      <StatusBadge status={inst.status} />
                    </div>
                    <div className="text-xs text-[#64748B] space-y-1">
                      <p>
                        Inverter: {inst.inverterBrand || '—'} {inst.inverterModel || ''} ·
                        Commissioned: {inst.commissionedOn || '—'}
                      </p>
                      <p>Location: {inst.location || 'Residence Roof'}</p>
                      {inst.reviewRemarks && (
                        <p className="p-2.5 rounded-xl bg-[#EAF3FF] text-[#082C65]">
                          Coordinator note: {inst.reviewRemarks}
                        </p>
                      )}
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button size="sm" variant="secondary" onClick={() => openDetail(inst.id)}>
                        <Eye className="w-3.5 h-3.5" />
                        Details &amp; History
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Community Explorer (Approved Arrays)
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search installations"
                  placeholder="Search name, type, location..."
                  className={`${inputClass} pl-9 h-9 text-xs`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Installation</th>
                      <th className="py-3 px-4 font-semibold">Type</th>
                      <th className="py-3 px-4 font-semibold">Capacity</th>
                      <th className="py-3 px-4 font-semibold">Commissioned</th>
                      <th className="py-3 px-4 font-semibold">Location &amp; Owner</th>
                      <th className="py-3 px-4 font-semibold text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredExplorer.map((inst) => (
                      <tr key={inst.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-4 font-semibold text-[#101828]">
                          <span className="inline-flex items-center gap-1.5">
                            <Sun className="w-3.5 h-3.5 text-[#16A34A]" />
                            {inst.installationName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-[#64748B]">
                          {inst.installationType}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold text-[#16A34A]">
                          {inst.capacityKw} kW
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-[#64748B]">
                          {inst.commissionedOn || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#64748B]">
                          {inst.location || `${inst.blockNumber}-${inst.flatNumber}`} ·{' '}
                          {inst.ownerName}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button size="sm" variant="ghost" onClick={() => openDetail(inst.id)}>
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  page={expPage}
                  totalPages={expTotalPages}
                  totalElements={expTotal}
                  onPageChange={setExpPage}
                />
              </div>
            </Card>
          </section>
        </>
      )}

      {/* Register Modal */}
      <Modal open={open} title="Register Solar Installation" onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && <ErrorBanner message={submitError} />}
          <div>
            <label htmlFor="inst-name" className={labelClass}>Installation Name *</label>
            <input
              id="inst-name"
              required
              className={inputClass}
              value={form.installationName}
              onChange={(e) => setForm({ ...form, installationName: e.target.value })}
              placeholder="e.g. Block A Rooftop 5kW"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inst-type" className={labelClass}>Type *</label>
              <select
                id="inst-type"
                className={inputClass}
                value={form.installationType}
                onChange={(e) =>
                  setForm({ ...form, installationType: e.target.value as InstallationType })
                }
              >
                <option value="ROOFTOP_SOLAR">ROOFTOP_SOLAR</option>
                <option value="SHARED_SOLAR">SHARED_SOLAR</option>
                <option value="HYBRID">HYBRID</option>
                <option value="WIND">WIND</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>
            <div>
              <label htmlFor="inst-cap" className={labelClass}>Capacity (kW) *</label>
              <input
                id="inst-cap"
                type="number"
                step="0.1"
                min="0.1"
                required
                className={inputClass}
                value={form.capacityKw}
                onChange={(e) => setForm({ ...form, capacityKw: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inst-brand" className={labelClass}>Inverter Brand</label>
              <input
                id="inst-brand"
                className={inputClass}
                value={form.inverterBrand}
                onChange={(e) => setForm({ ...form, inverterBrand: e.target.value })}
                placeholder="Enphase"
              />
            </div>
            <div>
              <label htmlFor="inst-model" className={labelClass}>Inverter Model</label>
              <input
                id="inst-model"
                className={inputClass}
                value={form.inverterModel}
                onChange={(e) => setForm({ ...form, inverterModel: e.target.value })}
                placeholder="IQ8M"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inst-loc" className={labelClass}>Location Area</label>
              <input
                id="inst-loc"
                className={inputClass}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="East Roof Bay"
              />
            </div>
            <div>
              <label htmlFor="inst-date" className={labelClass}>Commissioning Date</label>
              <input
                id="inst-date"
                type="date"
                className={inputClass}
                value={form.commissionedOn}
                onChange={(e) => setForm({ ...form, commissionedOn: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="lime" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Application'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Detail & Historical Readings Modal */}
      <Modal
        open={Boolean(detailTarget)}
        title={detailTarget?.installationName || 'Installation Details'}
        onClose={() => setDetailTarget(null)}
        maxWidth="max-w-lg"
      >
        {detailTarget && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-num font-bold text-[#0754C8]">
                  {detailTarget.installationType} · {detailTarget.capacityKw} kW
                </span>
                <StatusBadge status={detailTarget.status} />
              </div>
              <p><strong>Residence:</strong> {detailTarget.blockNumber}-{detailTarget.flatNumber} ({detailTarget.ownerName})</p>
              <p><strong>Location:</strong> {detailTarget.location || '—'}</p>
              <p><strong>Commissioned:</strong> {detailTarget.commissionedOn || '—'}</p>
              <p><strong>Inverter:</strong> {detailTarget.inverterBrand || '—'} {detailTarget.inverterModel || ''}</p>
            </div>

            <div className="space-y-2">
              {detailSummary && (
                <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#16A34A]/25 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#101828]">Approved Generation Total</span>
                  <span className="font-mono-num font-bold text-[#16A34A]">
                    {detailSummary.approvedGenerationKwh.toLocaleString()} kWh
                  </span>
                </div>
              )}
              {detailTarget.ownerId === user?.id && (
                <>
                  <p className="text-xs font-bold text-[#101828]">
                    My Historical Readings ({detailReadings.length})
                  </p>
                  {detailReadings.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No production readings logged for this installation yet.
                    </p>
                  ) : (
                    detailReadings.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl border border-[#E2E8F0] flex items-center justify-between text-xs"
                      >
                        <span className="font-mono-num text-[#64748B]">
                          {r.periodStart} → {r.periodEnd}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-bold text-[#16A34A]">
                            {r.effectiveKwh.toLocaleString()} kWh
                          </span>
                          <StatusBadge status={r.status} />
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <GroupInstallationModal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        onCreated={load}
      />
    </div>
  );
}
