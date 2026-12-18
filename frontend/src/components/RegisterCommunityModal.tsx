import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { CommunityRegistrationRequest, CommunityResponse } from '../types/api';
import { Button, ErrorBanner, inputClass, labelClass, Modal, textareaClass } from './ui';

export function RegisterCommunityModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: (created: CommunityResponse) => void;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState<CommunityRegistrationRequest>({
    name: '',
    address: '',
    city: '',
    state: '',
    contactNumber: '',
    contactEmail: '',
    description: '',
    approxResidences: undefined,
    numBlocks: undefined,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CommunityResponse | null>(null);

  const handleClose = () => {
    setError(null);
    setCreated(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.registerCommunity({
        ...form,
        contactEmail: form.contactEmail?.trim() || undefined,
        description: form.description?.trim() || undefined,
        approxResidences: form.approxResidences || undefined,
        numBlocks: form.numBlocks || undefined,
      });
      setCreated(res);
      showToast(`Community "${res.name}" submitted for review`, 'success');
      onSuccess?.(res);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        const first = Object.entries(err.fieldErrors)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ');
        setError(first || err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to register community');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Register Your Community" onClose={handleClose} maxWidth="max-w-xl">
      {created ? (
        <div className="space-y-4 py-2">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F0FDF4] border border-[#16A34A]/25 text-[#16A34A]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">Application Submitted ({created.status})</p>
              <p className="text-xs mt-1 text-[#101828]">
                <strong>{created.name}</strong> in {created.city}, {created.state} has been queued
                for Platform Administrator verification. Once approved, a Coordinator account will be
                provisioned for resident onboarding.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="comm-name" className={labelClass}>Community Name *</label>
              <input
                id="comm-name"
                required
                className={inputClass}
                placeholder="e.g. Green Heights"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="comm-address" className={labelClass}>Street Address *</label>
              <input
                id="comm-address"
                required
                className={inputClass}
                placeholder="42 Outer Ring Road"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="comm-city" className={labelClass}>City *</label>
              <input
                id="comm-city"
                required
                className={inputClass}
                placeholder="Bengaluru"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="comm-state" className={labelClass}>State *</label>
              <input
                id="comm-state"
                required
                className={inputClass}
                placeholder="Karnataka"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="comm-phone" className={labelClass}>Contact Number *</label>
              <input
                id="comm-phone"
                required
                className={inputClass}
                placeholder="+91 80 4123 9001"
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="comm-email" className={labelClass}>Contact Email</label>
              <input
                id="comm-email"
                type="email"
                className={inputClass}
                placeholder="board@community.org"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="comm-res" className={labelClass}>Approx. Residences</label>
              <input
                id="comm-res"
                type="number"
                min={1}
                className={inputClass}
                placeholder="120"
                value={form.approxResidences ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    approxResidences: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>
            <div>
              <label htmlFor="comm-blocks" className={labelClass}>Number of Blocks</label>
              <input
                id="comm-blocks"
                type="number"
                min={1}
                className={inputClass}
                placeholder="4"
                value={form.numBlocks ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    numBlocks: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="comm-desc" className={labelClass}>Microgrid / Solar Overview</label>
              <textarea
                id="comm-desc"
                rows={3}
                className={textareaClass}
                placeholder="Describe existing rooftop installations, shared meters, or sustainability goals..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={handleClose}>Cancel</Button>
            <Button type="submit" variant="lime" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Registration'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
