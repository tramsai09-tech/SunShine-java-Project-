import { motion, useReducedMotion } from 'framer-motion';

export function EditorialCapabilitiesSection() {
  const shouldReduceMotion = useReducedMotion();

  const reveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-70px' },
        transition: { duration: 0.45, ease: 'easeOut' as const },
      };

  return (
    <section id="features" className="bg-white border-t border-[#E2E8F0] py-14 sm:py-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 space-y-12">
        <motion.div {...reveal} className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0754C8]">
            Platform Capabilities
          </p>
          <h2 className="mt-2.5 text-3xl sm:text-[2.5rem] font-bold text-[#101828] leading-[1.1]">
            Designed for transparent neighborhood clean-energy operations
          </h2>
        </motion.div>

        {/* 01 — Solar Installation Management (Text Left / Photo Right) */}
        <motion.div
          {...reveal}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
        >
          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono-num text-xs font-bold text-[#0754C8]">01 / INSTALLATIONS</span>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#101828]">
              Solar installation management
            </h3>
            <p className="text-[15px] sm:text-[16px] text-[#64748B] leading-relaxed">
              Residents register rooftop, hybrid, or shared solar arrays with rated capacity in kW,
              commissioning dates, location area, and inverter metadata. Coordinator approval
              automatically upgrades members to Prosumer status and provisions a dedicated
              production meter.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium text-[#082C65]">
              <span className="px-2.5 py-1 rounded-lg bg-[#EAF3FF]">Capacity (kW) &amp; Inverter Specs</span>
              <span className="px-2.5 py-1 rounded-lg bg-[#F0FDF4] text-[#16A34A]">Auto Prosumer Upgrade</span>
            </div>
          </div>
          <div className="lg:col-span-7">
            <div className="rounded-[22px] overflow-hidden aspect-[16/10] border border-[#E2E8F0]">
              <img
                src="/images/capability-rooftop-solar.webp"
                alt="Residential rooftop solar panels under morning sky"
                loading="lazy"
                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
          </div>
        </motion.div>

        {/* 02 — Meter Reading Management (Telemetry Graphic Left / Text Right) */}
        <motion.div
          {...reveal}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-4 border-t border-[#E2E8F0]"
        >
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="rounded-[22px] bg-[#F8FAFC] border border-[#E2E8F0] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num text-[#64748B] pb-4 border-b border-[#E2E8F0]">
                <span>METER TELEMETRY SCHEMA</span>
                <span className="text-[#16A34A] font-semibold">PERIOD_VALUE · CUMULATIVE_VALUE</span>
              </div>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
                  <span className="text-[11px] font-mono-num font-bold text-[#16A34A]">
                    PRODUCTION METER
                  </span>
                  <p className="text-sm font-bold text-[#101828]">Solar Inverter Submissions</p>
                  <p className="text-xs text-[#64748B]">
                    Multipart upload pairing kWh values with inverter screenshots and period dates.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
                  <span className="text-[11px] font-mono-num font-bold text-[#0754C8]">
                    CONSUMPTION METER
                  </span>
                  <p className="text-sm font-bold text-[#101828]">Grid Import Submissions</p>
                  <p className="text-xs text-[#64748B]">
                    Prevents overlapping periods and supports parent-linked reading corrections.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <span className="font-mono-num text-xs font-bold text-[#0754C8]">02 / ENERGY TRACKING</span>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#101828]">
              Meter reading management
            </h3>
            <p className="text-[15px] sm:text-[16px] text-[#64748B] leading-relaxed">
              Submit periodic or cumulative kWh values with utility bills, meter photos, or CSV
              exports. Built-in duplicate-period prevention and traceable correction workflows keep
              every residence ledger clean.
            </p>
          </div>
        </motion.div>

        {/* 03 — Coordinator Verification (Text Left / Visual Workflow Right) */}
        <motion.div
          {...reveal}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-4 border-t border-[#E2E8F0]"
        >
          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono-num text-xs font-bold text-[#0754C8]">03 / DATA VALIDATION</span>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#101828]">
              Coordinator verification &amp; anomaly triage
            </h3>
            <p className="text-[15px] sm:text-[16px] text-[#64748B] leading-relaxed">
              Every submission runs through 8 automated checks—flagging missing evidence, capacity
              exceedance, historical spikes, and sequence drops—so Cooperative Coordinators can
              review, approve, or request corrections with audit remarks.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[22px] bg-[#082C65] text-white p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num text-[#EAF3FF]/80">
                <span>VERIFICATION PIPELINE</span>
                <span className="text-[#C9F75D]">8 DATA-QUALITY RULES</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { tag: 'PENDING_REVIEW', title: 'Automated Screening', desc: 'Capacity, spike & gap checks' },
                  { tag: 'ANOMALY TRIAGE', title: 'Coordinator Review', desc: 'Inspect attached evidence' },
                  { tag: 'APPROVED', title: 'Official Totals', desc: 'Unlocked for insights & reports' },
                ].map((stage, i) => (
                  <div
                    key={stage.tag}
                    className="p-4 rounded-2xl bg-white/8 border border-white/15 space-y-2"
                  >
                    <span
                      className={`inline-block font-mono-num text-[10px] font-bold px-2 py-0.5 rounded ${
                        i === 2
                          ? 'bg-[#C9F75D] text-[#082C65]'
                          : 'bg-white/15 text-[#38BDF8]'
                      }`}
                    >
                      {stage.tag}
                    </span>
                    <p className="text-sm font-bold text-white">{stage.title}</p>
                    <p className="text-xs text-[#EAF3FF]/75">{stage.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* 04 & 05 — Community Coordination + Carbon Reporting Asymmetric Split */}
        <motion.div
          {...reveal}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-4 border-t border-[#E2E8F0]"
        >
          <div className="lg:col-span-6">
            <div className="rounded-[22px] overflow-hidden aspect-[16/10] border border-[#E2E8F0]">
              <img
                src="/images/capability-community-homes.webp"
                alt="Sunlit sustainable residential community courtyard with rooftop solar canopies"
                loading="lazy"
                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2.5">
              <span className="font-mono-num text-xs font-bold text-[#0754C8]">
                04 / COMMUNITY COORDINATION
              </span>
              <h3 className="text-2xl font-bold text-[#101828]">
                Resident onboarding &amp; Opportunity Board
              </h3>
              <p className="text-[15px] text-[#64748B] leading-relaxed">
                Onboard flats individually or via dry-run CSV preview imports, and coordinate
                community solar interest, group purchasing, and conservation drives with moderated
                discussion posts.
              </p>
            </div>

            <div className="pt-5 border-t border-[#E2E8F0] space-y-2.5">
              <span className="font-mono-num text-xs font-bold text-[#16A34A]">
                05 / CARBON REPORTING
              </span>
              <h3 className="text-2xl font-bold text-[#101828]">
                Transparent emissions reporting
              </h3>
              <p className="text-[15px] text-[#64748B] leading-relaxed">
                Generate date-filtered energy summaries and avoided-emissions estimates using your
                configured national grid emission factor—exportable as CSV or PDF with explicit
                methodology disclosures.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
