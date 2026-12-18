import { useEffect, useState, type FormEvent } from 'react';
import { Users } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { FlatOption } from '../types/api';
import { Button, ErrorBanner, inputClass, labelClass, Modal } from './ui';

export function GroupInstallationModal({
  open,
  onClose,
  onCreated,
  isManager = false,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  isManager?: boolean;
}) {
  const { showToast } = useToast();
  const [flats, setFlats] = useState<FlatOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [installationName, setInstallationName] = useState('');
  const [totalCapacityKw, setTotalCapacityKw] = useState('20');
  const [location, setLocation] = useState('');
  const [commissionedOn, setCommissionedOn] = useState('');
  const [inverterBrand, setInverterBrand] = useState('');
  const [inverterModel, setInverterModel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api
      .getCommunityFlats()
      .then((list) => setFlats(list))
      .catch(() => {});
  }, [open]);

  const toggleFlat = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const perFlatShare =
    selectedIds.length > 0 && Number(totalCapacityKw) > 0
      ? (Number(totalCapacityKw) / selectedIds.length).toFixed(2)
      : '—';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Select at least one participating residence.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createGroupInstallation({
        installationName: installationName.trim(),
        totalCapacityKw: Number(totalCapacityKw),
        location: location.trim() || undefined,
        commissionedOn: commissionedOn || undefined,
        inverterBrand: inverterBrand.trim() || undefined,
        inverterModel: inverterModel.trim() || undefined,
        residenceIds: selectedIds,
      });
      showToast(
        isManager
          ? `Group installation approved across ${created.length} participating flat(s)`
          : `Group installation submitted across ${created.length} flat(s) for Coordinator approval`,
        'success'
      );
      setInstallationName('');
      setSelectedIds([]);
      setLocation('');
      setCommissionedOn('');
      setInverterBrand('');
      setInverterModel('');
      onClose();
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group installation');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Register Group Solar Installation" onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} />}

        <p className="text-xs text-[#64748B]">
          Create a shared <code>SHARED_SOLAR</code> installation split equally across participating
          residences.{' '}
          {isManager
            ? 'As Coordinator, participating Consumers upgrade to Prosumer immediately.'
            : 'Submitting sends all participating shares to your Coordinator for approval.'}
        </p>

        <div>
          <label htmlFor="grp-name" className={labelClass}>
            Group Installation Name *
          </label>
          <input
            id="grp-name"
            required
            className={inputClass}
            value={installationName}
            onChange={(e) => setInstallationName(e.target.value)}
            placeholder="Block A Shared Terrace Array"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="grp-cap" className={labelClass}>
              Total Group Capacity (kW) *
            </label>
            <input
              id="grp-cap"
              type="number"
              step="0.1"
              min="0.1"
              required
              className={inputClass}
              value={totalCapacityKw}
              onChange={(e) => setTotalCapacityKw(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="grp-date" className={labelClass}>
              Commissioned Date
            </label>
            <input
              id="grp-date"
              type="date"
              className={inputClass}
              value={commissionedOn}
              onChange={(e) => setCommissionedOn(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className={labelClass}>
              Participating Flats ({selectedIds.length} selected · {perFlatShare} kW/flat) *
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedIds(flats.map((f) => f.id))}
                className="text-[#0754C8] font-medium hover:underline cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[#64748B] hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
            {flats.map((f) => {
              const checked = selectedIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleFlat(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#0754C8] text-white border-[#0754C8]'
                      : 'bg-white text-[#101828] border-[#E2E8F0] hover:bg-[#EAF3FF]'
                  }`}
                >
                  {f.blockNumber}-{f.flatNumber}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="grp-loc" className={labelClass}>
              Location
            </label>
            <input
              id="grp-loc"
              className={inputClass}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Common Terrace"
            />
          </div>
          <div>
            <label htmlFor="grp-brand" className={labelClass}>
              Inverter Brand
            </label>
            <input
              id="grp-brand"
              className={inputClass}
              value={inverterBrand}
              onChange={(e) => setInverterBrand(e.target.value)}
              placeholder="SMA"
            />
          </div>
          <div>
            <label htmlFor="grp-model" className={labelClass}>
              Inverter Model
            </label>
            <input
              id="grp-model"
              className={inputClass}
              value={inverterModel}
              onChange={(e) => setInverterModel(e.target.value)}
              placeholder="Sunny Tripower"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="lime" disabled={submitting}>
            <Users className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Create Group Installation'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
