import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { CommunityResponse, PublicStatsResponse } from '../types/api';
import { HeroSection } from '../components/landing/HeroSection';
import { EnergyIntelligenceSection } from '../components/landing/EnergyIntelligenceSection';
import { EditorialCapabilitiesSection } from '../components/landing/EditorialCapabilitiesSection';
import { HowItWorksTimeline } from '../components/landing/HowItWorksTimeline';
import { OpportunitiesAndCommunities } from '../components/landing/OpportunitiesAndCommunities';
import { RegisterCommunityModal } from '../components/RegisterCommunityModal';

export function LandingPage() {
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [communities, setCommunities] = useState<CommunityResponse[]>([]);
  const [registerOpen, setRegisterOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getPublicStats(), api.getPublicCommunities()])
      .then(([s, c]) => {
        if (!active) return;
        setStats(s);
        setCommunities(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#101828]">
      <main className="flex-1">
        <HeroSection stats={stats} onGetStarted={() => setRegisterOpen(true)} />
        <EnergyIntelligenceSection stats={stats} />
        <EditorialCapabilitiesSection />
        <HowItWorksTimeline />
        <OpportunitiesAndCommunities
          communities={communities}
          stats={stats}
          onGetStarted={() => setRegisterOpen(true)}
        />
      </main>

      <RegisterCommunityModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </div>
  );
}
