import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { PublicStatsResponse } from '../../types/api';
import { Button } from '../ui';
import { SunShareLogo } from '../SunShareLogo';
import { AnimatedNumber } from '../infographics/AnimatedNumber';

export function HeroSection({
  stats,
  onGetStarted,
}: {
  stats: PublicStatsResponse | null;
  onGetStarted: () => void;
}) {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);

  return (
    <section id="home" className="px-3 sm:px-6 pt-3 sm:pt-4">
      <div
        ref={heroRef}
        className="relative max-w-[1400px] mx-auto rounded-[24px] overflow-hidden bg-[#082C65] flex flex-col"
      >
        {/* Background Residential Solar Community Photography with Subtle Parallax */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: imageY }}
          initial={shouldReduceMotion ? false : { scale: 1.05, opacity: 0.88 }}
          animate={{ scale: 1.02, opacity: 1 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src="/images/hero-community-solar.webp"
            alt="Modern residential community with rooftop solar installations and green trees under blue sky"
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,44,101,0.72) 0%, rgba(8,44,101,0.28) 44%, rgba(8,44,101,0.88) 100%)',
            }}
          />
        </motion.div>

        {/* Integrated Navigation Bar */}
        <header className="relative z-20 px-6 sm:px-10 lg:px-12 pt-5 pb-2">
          <div className="flex items-center justify-between gap-4">
            <Link to="/" aria-label="SunShare Home">
              <SunShareLogo size={32} lightText />
            </Link>

            <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-white/90">
              <a href="#home" className="hover:text-[#C9F75D] transition-colors">Home</a>
              <a href="#features" className="hover:text-[#C9F75D] transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-[#C9F75D] transition-colors">How It Works</a>
              <a href="#community" className="hover:text-[#C9F75D] transition-colors">Community</a>
              <a href="#about" className="hover:text-[#C9F75D] transition-colors">About</a>
            </nav>

            <div className="hidden md:flex items-center gap-2.5">
              <Link to={user ? '/app' : '/login'}>
                <Button
                  variant={user ? 'lime' : 'ghost'}
                  size="sm"
                  className={user ? '' : '!text-white hover:!bg-white/15'}
                >
                  {user ? 'Dashboard' : 'Sign In'}
                </Button>
              </Link>
              {!user && (
                <Button variant="lime" size="sm" onClick={onGetStarted}>
                  Get Started
                </Button>
              )}
            </div>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-xl bg-white/15 border border-white/25 text-white backdrop-blur-sm"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="lg:hidden mt-3 rounded-2xl bg-[#082C65]/95 border border-white/15 backdrop-blur-md p-4 space-y-3">
              <div className="flex flex-col gap-2.5 text-sm font-medium text-white/90">
                <a href="#home" onClick={() => setMobileMenuOpen(false)}>Home</a>
                <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
                <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
                <a href="#community" onClick={() => setMobileMenuOpen(false)}>Community</a>
                <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
              </div>
              <div className={`grid gap-2 pt-2 border-t border-white/15 ${user ? 'grid-cols-1' : 'grid-cols-2'}`}>
                <Link to={user ? '/app' : '/login'} onClick={() => setMobileMenuOpen(false)}>
                  <Button
                    variant={user ? 'lime' : 'secondary'}
                    className={user ? 'w-full' : 'w-full !bg-white/10 !text-white !border-white/25'}
                  >
                    {user ? 'Dashboard' : 'Sign In'}
                  </Button>
                </Link>
                {!user && (
                  <Button
                    variant="lime"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGetStarted();
                    }}
                  >
                    Get Started
                  </Button>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Hero Headline Composition — Balanced Two-Column Editorial Alignment */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-12 py-10 sm:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
          <div className="lg:col-span-7">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#C9F75D]"
            >
              <span className="w-2 h-2 rounded-full bg-[#C9F75D]" />
              <span>Community Renewable Energy Exchange</span>
            </motion.div>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="mt-4 text-[2.75rem] sm:text-6xl lg:text-[4.5rem] xl:text-[5rem] font-extrabold text-white leading-[1.02] tracking-[-0.035em]"
            >
              Clean energy.
              <br />
              Stronger communities.
            </motion.h1>
          </div>

          <div className="lg:col-span-5 space-y-6 lg:pb-1">
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16 }}
              className="text-[15px] sm:text-[17px] text-[#EAF3FF]/95 leading-relaxed"
            >
              Connect residential communities through verified renewable energy, transparent
              insights and collective sustainability.
            </motion.p>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.24 }}
              className="flex flex-wrap items-center gap-3"
            >
              {user ? (
                <Link to="/app">
                  <Button variant="lime" size="lg">
                    Open Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              ) : (
                <Button variant="lime" size="lg" onClick={onGetStarted}>
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
              <a href="#overview">
                <Button
                  variant="secondary"
                  size="lg"
                  className="!bg-white/12 !text-white !border-white/30 hover:!bg-white/22 backdrop-blur-sm"
                >
                  Explore Platform
                </Button>
              </a>
            </motion.div>
          </div>
        </div>

        {/* Integrated Transparent Metrics Strip with Uniform Spacing */}
        <div className="relative z-10 mt-auto border-t border-white/20 bg-[#082C65]/50 backdrop-blur-md">
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/20">
            <div className="px-6 sm:px-10 lg:px-12 py-5 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#EAF3FF]/80">
                  <span className="w-2 h-2 rounded-full bg-[#C9F75D]" />
                  <span>Approved Renewable Generation</span>
                </div>
                <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
                  {stats ? (
                    <AnimatedNumber value={stats.approvedGenerationKwh} decimals={1} mono={false} />
                  ) : (
                    '—'
                  )}
                  <span className="ml-1.5 text-xs font-medium text-[#EAF3FF]/75">kWh</span>
                </p>
              </div>
              <span className="text-[11px] font-mono-num text-[#C9F75D]">Verified</span>
            </div>

            <div className="px-6 sm:px-10 lg:px-12 py-4 sm:py-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium text-[#EAF3FF]/80">
                  <span className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0" />
                  <span>Recorded Grid Consumption</span>
                </div>
                <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
                  {stats ? (
                    <AnimatedNumber
                      value={stats.totalRecordedConsumptionKwh}
                      decimals={1}
                      mono={false}
                    />
                  ) : (
                    '—'
                  )}
                  <span className="ml-1.5 text-xs font-medium text-[#EAF3FF]/75">kWh</span>
                </p>
              </div>
              <span className="text-[11px] font-mono-num text-[#38BDF8] shrink-0">Approved</span>
            </div>

            <div className="px-6 sm:px-10 lg:px-12 py-4 sm:py-5 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs font-medium text-[#EAF3FF]/80">
                <span className="w-2 h-2 rounded-full bg-white shrink-0" />
                <span>Active Microgrids</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="text-2xl sm:text-3xl font-extrabold text-white">
                  {stats ? <AnimatedNumber value={stats.registeredCommunities} mono={false} /> : '—'}
                </span>
                <span className="text-xs font-medium text-[#EAF3FF]/80 tabular-nums">
                  {stats ? stats.participatingResidences : '—'} residences ·{' '}
                  {stats ? stats.registeredInstallations : '—'} arrays
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
