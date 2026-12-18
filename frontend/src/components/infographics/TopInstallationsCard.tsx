import { Sun } from 'lucide-react';
import type { InstallationSummaryPoint } from '../../types/api';

export function TopInstallationsCard({
  installations,
}: {
  installations: InstallationSummaryPoint[];
}) {
  const sorted = installations
    .slice()
    .sort((a, b) => Number(b.approvedGenerationKwh) - Number(a.approvedGenerationKwh))
    .slice(0, 5);

  if (sorted.length === 0) {
    return (
      <p className="text-xs text-[#64748B] py-4">
        No approved installations with recorded solar generation yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {sorted.map((inst, idx) => (
        <div
          key={inst.installationId}
          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                idx === 0
                  ? 'bg-[#C9F75D] text-[#082C65]'
                  : 'bg-[#EAF3FF] text-[#0754C8]'
              }`}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#101828] truncate">
                {inst.installationName}
              </p>
              <p className="text-xs font-mono-num text-[#64748B]">
                {inst.blockNumber}-{inst.flatNumber} · {inst.capacityKw} kW
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="inline-flex items-center gap-1 font-mono-num text-sm font-bold text-[#16A34A]">
              <Sun className="w-3.5 h-3.5" />
              {Number(inst.approvedGenerationKwh).toLocaleString()} kWh
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
