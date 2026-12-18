import { motion, useReducedMotion } from 'framer-motion';
import { BarChart3, Building2, CheckCircle2, Gauge, Sun } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Community onboarding',
    desc: 'Register your residential community, verify approval, and provision residences.',
    icon: Building2,
  },
  {
    step: '02',
    title: 'Solar installation registration',
    desc: 'Residents submit rooftop or shared array capacity and inverter details.',
    icon: Sun,
  },
  {
    step: '03',
    title: 'Meter reading submission',
    desc: 'Upload periodic or cumulative kWh values with supporting bill or inverter proof.',
    icon: Gauge,
  },
  {
    step: '04',
    title: 'Coordinator verification',
    desc: 'Coordinators inspect anomaly alerts and approve verified energy submissions.',
    icon: CheckCircle2,
  },
  {
    step: '05',
    title: 'Verified energy and carbon insights',
    desc: 'Explore community trends, self-consumption metrics, and emission reports.',
    icon: BarChart3,
  },
];

export function HowItWorksTimeline() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="how-it-works"
      className="max-w-[1360px] mx-auto px-4 sm:px-8 py-14 sm:py-16"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.45 }}
        className="max-w-2xl"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0754C8]">
          How SunShare Works
        </p>
        <h2 className="mt-3 text-3xl sm:text-[2.75rem] font-bold text-[#101828] leading-[1.1]">
          A connected verification flow from neighborhood roof to ledger
        </h2>
      </motion.div>

      <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 relative">
        {STEPS.map((item, idx) => {
          const Icon = item.icon;
          const isLast = idx === STEPS.length - 1;
          return (
            <motion.div
              key={item.step}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.4, delay: idx * 0.08 }}
              className="relative flex flex-col gap-4"
            >
              {/* Node + Connector Row (line connects between nodes only and stops at step 05) */}
              <div className="relative flex items-center">
                <span className="relative z-10 w-12 h-12 rounded-2xl bg-white border-2 border-[#0754C8] text-[#0754C8] flex items-center justify-center shadow-xs shrink-0">
                  <Icon className="w-5 h-5" />
                  <span
                    className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#C9F75D] border-2 border-white"
                    aria-hidden="true"
                  />
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block flex-1 h-[2px] bg-[#0754C8]/25 ml-3 -mr-5"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <span className="inline-block font-mono-num text-xs font-bold text-[#0754C8]">
                  STEP {item.step}
                </span>
                <h3 className="text-base font-bold text-[#101828] leading-snug">{item.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
