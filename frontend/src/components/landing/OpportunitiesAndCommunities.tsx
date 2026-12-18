import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Globe2, Leaf, MapPin, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CommunityResponse, PublicStatsResponse } from '../../types/api';
import { Button, StatusBadge } from '../ui';
import { SunShareLogo } from '../SunShareLogo';
import { AnimatedNumber } from '../infographics/AnimatedNumber';

const OPPORTUNITIES = [
  {
    category: 'SOLAR_INTEREST',
    title: 'Shared Roof Installations',
    desc: 'Connect neighbors interested in allocating shared terrace solar capacity with approved residential installations.',
    image: '/images/capability-rooftop-solar.webp',
    alt: 'Residential rooftop solar panels catching morning sunlight',
  },
  {
    category: 'GROUP_PURCHASE',
    title: 'Group Solar Procurement',
    desc: 'Coordinate bulk inverter and rooftop equipment inquiries across community blocks to reduce installation costs.',
    image: '/images/opportunity-group-solar.webp',
    alt: 'Solar installation specialists inspecting inverter diagnostics on a sunlit terrace',
  },
  {
    category: 'ENERGY_SAVING',
    title: 'Conservation Programmes',
    desc: 'Share load-shifting awareness, seasonal cleaning schedules, and community-wide efficiency milestones.',
    image: '/images/opportunity-energy-saving.webp',
    alt: 'Sunlit eco-friendly residence interior overlooking shaded greenery',
  },
];

export function OpportunitiesAndCommunities({
  communities,
  stats,
  onGetStarted,
}: {
  communities: CommunityResponse[];
  stats: PublicStatsResponse | null;
  onGetStarted: () => void;
}) {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const reveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.45, ease: 'easeOut' as const },
      };

  return (
    <>
      {/* 7. Community Opportunities — Image-Led Feature Tiles */}
      <section id="community" className="bg-white border-t border-[#E2E8F0] py-14 sm:py-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 space-y-9">
          <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0754C8]">
                Community Opportunities
              </p>
              <h2 className="mt-3 text-3xl sm:text-[2.75rem] font-bold text-[#101828] leading-[1.1]">
                Coordinate clean-energy initiatives across your neighborhood
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-md leading-relaxed">
              SunShare coordinates clean-energy collaboration and does not operate as a speculative
              electricity trading platform or utility billing settlement layer.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {OPPORTUNITIES.map((item) => (
              <motion.div key={item.category} {...reveal}>
                <Link
                  to={user ? '/app/community-posts' : '/login'}
                  className="group block rounded-[24px] overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0754C8]/40 transition-colors h-full"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.alt}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-[#0754C8]">
                        {item.category}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#64748B] group-hover:text-[#0754C8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </div>
                    <h3 className="text-lg font-bold text-[#101828]">{item.title}</h3>
                    <p className="text-sm text-[#64748B] leading-relaxed">{item.desc}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Active Communities — Compact Visual Community Profiles */}
      <section className="bg-[#EAF3FF]/45 border-t border-[#E2E8F0] py-14 sm:py-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 space-y-10">
          <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0754C8]">
                Active Directory
              </p>
              <h2 className="mt-3 text-3xl sm:text-[2.75rem] font-bold text-[#101828] leading-[1.1]">
                Active residential communities
              </h2>
            </div>
            <p className="text-xs text-[#64748B]">
              Published directly from verified `ACTIVE` community records (`GET /api/public/communities`).
            </p>
          </motion.div>

          {communities.length === 0 ? (
            <div className="rounded-[20px] bg-white border border-dashed border-[#CBD5E1] p-10 text-center text-sm text-[#64748B]">
              No active communities are published yet. Register your community to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {communities.map((comm) => (
                <motion.div
                  key={comm.id}
                  {...reveal}
                  className="rounded-[20px] bg-white border border-[#E2E8F0] p-6 flex flex-col justify-between gap-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      {/* Minimal Architectural Community Mark */}
                      <svg
                        width="44"
                        height="44"
                        viewBox="0 0 44 44"
                        fill="none"
                        aria-hidden="true"
                      >
                        <rect width="44" height="44" rx="12" fill="#EAF3FF" />
                        <path
                          d="M12 31V19L22 13L32 19V31H12Z"
                          stroke="#0754C8"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M18 31V24H26V31"
                          stroke="#16A34A"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <StatusBadge status={comm.status} />
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-[#101828]">{comm.name}</h3>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#64748B]">
                        <MapPin className="w-3.5 h-3.5 text-[#0754C8]" />
                        {comm.city}, {comm.state}
                      </p>
                    </div>

                    {comm.description && (
                      <p className="text-sm text-[#64748B] line-clamp-2 leading-relaxed">
                        {comm.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono-num text-[#64748B]">
                      {comm.approxResidences != null ? `${comm.approxResidences} residences` : 'Residences N/A'}
                      {comm.numBlocks != null ? ` · ${comm.numBlocks} blocks` : ''}
                    </span>
                    <Link
                      to={`/login?communityId=${comm.id}`}
                      className="font-semibold text-[#0754C8] hover:text-[#082C65] inline-flex items-center gap-1 shrink-0"
                    >
                      Sign in <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 9. Sustainability & Climate Impact (UN SDG 7 & SDG 13) */}
      <section id="about" className="bg-white border-t border-[#E2E8F0] py-14 sm:py-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div {...reveal} className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16A34A]">
              Sustainability &amp; Climate Integrity
            </p>
            <h2 className="text-3xl sm:text-[2.75rem] font-bold text-[#101828] leading-[1.1]">
              Aligned with UN SDG 7 &amp; SDG 13 through verified-only reporting
            </h2>
            <p className="text-[15px] sm:text-[17px] text-[#64748B] leading-relaxed">
              SunShare only aggregates Coordinator-approved readings. Avoided-emissions estimates are
              calculated inside Coordinator reports strictly when a documented grid emission factor
              is configured, disclosing its source, calculation period, and estimate status.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0754C8]">
                  <Sparkles className="w-3.5 h-3.5" />
                  UN SDG 7
                </span>
                <p className="text-sm font-bold text-[#101828]">Affordable &amp; Clean Energy</p>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Improves neighborhood visibility into distributed rooftop generation and shared
                  solar capacity.
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A]">
                  <Globe2 className="w-3.5 h-3.5" />
                  UN SDG 13
                </span>
                <p className="text-sm font-bold text-[#101828]">Climate Action</p>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Produces transparent informational CO₂ estimates without claiming unverified
                  carbon offsets.
                </p>
              </div>
            </div>
          </motion.div>

          <motion.div {...reveal} className="lg:col-span-6 space-y-5">
            <div className="rounded-[24px] bg-[#082C65] text-white p-8 sm:p-10 space-y-4">
              <span className="text-xs font-mono-num uppercase tracking-wider text-[#C9F75D]">
                Verified Public Generation Ledger
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl sm:text-6xl font-extrabold text-white">
                  {stats ? <AnimatedNumber value={stats.approvedGenerationKwh} decimals={1} /> : '—'}
                </span>
                <span className="text-base font-medium text-[#EAF3FF]/80">kWh approved</span>
              </div>
              <div className="pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#EAF3FF]/85">
                <div>
                  <span className="block text-white/60">Verification Basis</span>
                  Coordinator-approved readings only
                </div>
                <div>
                  <span className="block text-white/60">Emissions Calculation</span>
                  Configured grid factor × approved kWh (Coordinator report estimate)
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 10. Final Cinematic CTA */}
      <section className="px-3 sm:px-6 pb-16 pt-6">
        <div className="relative max-w-[1400px] mx-auto rounded-[24px] overflow-hidden bg-[#082C65] text-white">
          <img
            src="/images/hero-community-solar.webp"
            alt=""
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(8,44,101,0.94) 0%, rgba(8,44,101,0.82) 55%, rgba(7,84,200,0.68) 100%)',
            }}
          />

          <div className="relative z-10 px-6 sm:px-14 py-16 sm:py-24 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-4">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#C9F75D]">
                <Leaf className="w-3.5 h-3.5" />
                Community Renewable Energy Exchange
              </p>
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white leading-[1.08]">
                Build a brighter energy future, together.
              </h2>
              <p className="text-[15px] sm:text-[17px] text-[#EAF3FF]/85 max-w-xl">
                Register your residential community or sign in to track installations, meter
                readings, and verified sustainability reports.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {!user && (
                <Button variant="lime" size="lg" onClick={onGetStarted}>
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
              <Link to={user ? '/app' : '/login'}>
                <Button
                  variant={user ? 'lime' : 'secondary'}
                  size="lg"
                  className={user ? '' : '!bg-white/12 !text-white !border-white/30 hover:!bg-white/22'}
                >
                  {user ? 'Open Dashboard' : 'Sign In'}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Professional Footer */}
      <footer className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <SunShareLogo size={28} />
            <p className="mt-2 text-xs text-[#64748B]">
              Community Renewable Energy Intelligence &amp; Exchange
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-7 text-xs font-medium text-[#64748B]">
            <a href="#home" className="hover:text-[#0754C8]">Home</a>
            <a href="#features" className="hover:text-[#0754C8]">Features</a>
            <a href="#how-it-works" className="hover:text-[#0754C8]">How It Works</a>
            <a href="#community" className="hover:text-[#0754C8]">Community</a>
            <a href="#about" className="hover:text-[#0754C8]">About</a>
            <a href="/swagger-ui.html" target="_blank" rel="noreferrer" className="hover:text-[#0754C8]">
              API Docs
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
