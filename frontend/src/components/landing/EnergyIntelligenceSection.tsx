import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import type { PublicStatsResponse } from '../../types/api';
import { AnimatedNumber } from '../infographics/AnimatedNumber';
import { RoundedTrackBarChart } from '../infographics/RoundedTrackBarChart';
import { SegmentedDonutChart } from '../infographics/SegmentedDonutChart';

export function EnergyIntelligenceSection({
  stats,
}: {
  stats: PublicStatsResponse | null;
}) {
  const shouldReduceMotion = useReducedMotion();

  const reveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.45, ease: 'easeOut' as const },
      };

  const gen = stats?.approvedGenerationKwh ?? 0;
  const cons = stats?.totalRecordedConsumptionKwh ?? 0;
  const totalVol = gen + cons;
  const hasEnergyData = totalVol > 0;

  return (
    <section id="overview" className="max-w-[1360px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
      <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0754C8]">
            Community Energy Intelligence
          </p>
          <h2 className="mt-2.5 text-3xl sm:text-[2.5rem] font-bold text-[#101828] leading-[1.1]">
            Verified totals across participating solar neighborhoods
          </h2>
        </div>
      </motion.div>

      {/* Asymmetrical Bento Composition */}
      <div className="mt-9 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Tall Feature Tile: Approved Renewable Generation (6 cols) */}
        <motion.div
          {...reveal}
          className="lg:col-span-6 rounded-[24px] bg-white border border-[#E2E8F0] p-7 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Approved Renewable Generation
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C9F75D] text-[#082C65] text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Coordinator Approved
              </span>
            </div>

            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-4xl sm:text-5xl xl:text-6xl font-extrabold text-[#16A34A] tracking-tight">
                {stats ? <AnimatedNumber value={gen} decimals={1} mono={false} /> : '—'}
              </span>
              <span className="text-base font-semibold text-[#64748B]">kWh</span>
            </div>

            <p className="text-sm text-[#64748B] leading-relaxed max-w-md">
              Includes only Coordinator-approved production meter readings backed by inverter or
              meter verification. Pending or rejected submissions are excluded from public totals.
            </p>
          </div>

          {hasEnergyData ? (
            <div className="pt-4 border-t border-[#E2E8F0]">
              <RoundedTrackBarChart
                showPeakBadge={false}
                data={[
                  {
                    label: 'Approved Solar',
                    value: gen,
                    gradientBottom: '#087E42',
                    gradientTop: '#83D96C',
                  },
                  {
                    label: 'Grid Consumption',
                    value: cons,
                    gradientBottom: '#1046B6',
                    gradientTop: '#78B6F4',
                  },
                ]}
              />
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-6 text-xs text-[#64748B]">
              No approved renewable generation readings have been published yet.
            </div>
          )}
        </motion.div>

        {/* Right Asymmetric Stack (6 cols) */}
        <div className="lg:col-span-6 grid grid-cols-1 gap-6">
          {/* Grid Consumption & Mix Tile */}
          <motion.div
            {...reveal}
            className="rounded-[24px] bg-white border border-[#E2E8F0] p-7 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
          >
            <div className="md:col-span-5 space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0754C8]">
                Grid Consumption
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl sm:text-[2.6rem] font-extrabold text-[#0754C8] tracking-tight">
                  {stats ? <AnimatedNumber value={cons} decimals={1} mono={false} /> : '—'}
                </span>
                <span className="text-sm font-semibold text-[#64748B]">kWh</span>
              </div>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Approved grid import volume recorded across{' '}
                <strong className="text-[#101828]">
                  {stats ? stats.participatingResidences : '—'}
                </strong>{' '}
                participating residences.
              </p>
            </div>

            <div className="md:col-span-7">
              {hasEnergyData ? (
                <SegmentedDonutChart
                  centerLabel="Verified Mix"
                  showPrimaryPercent
                  segments={[
                    {
                      label: 'Solar Generation',
                      value: gen,
                      color: '#16A34A',
                      gradientFrom: '#087E42',
                      gradientTo: '#83D96C',
                    },
                    {
                      label: 'Grid Consumption',
                      value: cons,
                      color: '#0754C8',
                      gradientFrom: '#1046B6',
                      gradientTo: '#78B6F4',
                    },
                  ]}
                />
              ) : (
                <div className="h-44 flex items-center justify-center rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-4 text-center text-xs text-[#64748B]">
                  Waiting for approved meter readings.
                </div>
              )}
            </div>
          </motion.div>

          {/* Active Microgrids Tile with Connected-Node Architectural Illustration */}
          <motion.div
            {...reveal}
            className="rounded-[24px] bg-[#EAF3FF]/65 border border-[#38BDF8]/35 p-7 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center"
          >
            <div className="sm:col-span-7 space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#082C65]">
                Active Microgrids
              </span>
              <div className="flex items-baseline gap-3">
                <span className="text-5xl font-extrabold text-[#082C65]">
                  {stats ? <AnimatedNumber value={stats.registeredCommunities} mono={false} /> : '—'}
                </span>
                <span className="text-sm font-medium text-[#64748B]">Active Communities</span>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-xs font-medium text-[#101828] tabular-nums">
                <span>
                  <strong className="text-[#0754C8]">
                    {stats ? stats.participatingResidences : '—'}
                  </strong>{' '}
                  Residences
                </span>
                <span>
                  <strong className="text-[#16A34A]">
                    {stats ? stats.registeredInstallations : '—'}
                  </strong>{' '}
                  Approved Installations
                </span>
              </div>
            </div>

            {/* Minimal Connected-Node Architectural Illustration */}
            <div className="sm:col-span-5 flex justify-center">
              <svg
                width="200"
                height="124"
                viewBox="0 0 200 124"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="Connected residential microgrid nodes"
              >
                <path
                  d="M42 66L100 32L158 66M42 66L100 98L158 66M100 32V98"
                  stroke="#0754C8"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                {/* Central Community Hub */}
                <circle cx="100" cy="65" r="18" fill="#082C65" />
                <circle cx="100" cy="65" r="7" fill="#C9F75D" />
                {/* Residential Nodes */}
                <circle cx="100" cy="24" r="12" fill="#FFFFFF" stroke="#0754C8" strokeWidth="2.5" />
                <circle cx="100" cy="24" r="4" fill="#16A34A" />
                <circle cx="40" cy="66" r="12" fill="#FFFFFF" stroke="#0754C8" strokeWidth="2.5" />
                <circle cx="40" cy="66" r="4" fill="#38BDF8" />
                <circle cx="160" cy="66" r="12" fill="#FFFFFF" stroke="#0754C8" strokeWidth="2.5" />
                <circle cx="160" cy="66" r="4" fill="#16A34A" />
                <circle cx="100" cy="104" r="12" fill="#FFFFFF" stroke="#0754C8" strokeWidth="2.5" />
                <circle cx="100" cy="104" r="4" fill="#38BDF8" />
              </svg>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
