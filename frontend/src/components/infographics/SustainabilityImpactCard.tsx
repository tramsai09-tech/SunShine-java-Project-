import { Share2, Sun } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';

export function SustainabilityImpactCard({
  generationKwh,
  sharedOrSelfConsumedKwh,
  emissionFactorLabel,
  completenessPercent,
  disclaimer,
}: {
  generationKwh: number;
  sharedOrSelfConsumedKwh: number;
  avoidedCo2Kg?: number | null;
  emissionFactorLabel?: string;
  completenessPercent?: number;
  disclaimer?: string;
}) {
  return (
    <div className="flex flex-col justify-between h-full gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#F0FDF4] border border-[#16A34A]/20 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#16A34A]">
            <span>Renewable Generated</span>
            <Sun className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-[#101828]">
            <AnimatedNumber value={generationKwh} decimals={1} />{' '}
            <span className="text-xs font-medium text-[#64748B]">kWh</span>
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#EAF3FF] border border-[#38BDF8]/30 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0754C8]">
            <span>Community Self-Consumed</span>
            <Share2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-[#101828]">
            <AnimatedNumber value={sharedOrSelfConsumedKwh} decimals={1} />{' '}
            <span className="text-xs font-medium text-[#64748B]">kWh</span>
          </p>
        </div>
      </div>

      <div className="mt-auto pt-3 space-y-3">
        {completenessPercent !== undefined && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#64748B]">Community Reporting Completeness</span>
              <span className="font-mono-num font-bold text-[#101828]">
                {completenessPercent.toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#EAF3FF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#16A34A] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, completenessPercent))}%` }}
              />
            </div>
          </div>
        )}

        {(emissionFactorLabel || disclaimer) && (
          <p className="text-xs text-[#64748B] leading-relaxed">
            {emissionFactorLabel && (
              <strong className="text-[#101828] mr-1.5">{emissionFactorLabel}.</strong>
            )}
            {disclaimer}
          </p>
        )}
      </div>
    </div>
  );
}
