import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ChapterScrollRail } from '@/components/ui/ChapterScrollRail';
import { ScrollRevealSection } from '@/components/ui/ScrollRevealSection';
import { HeroSection } from '@/sections/HeroSection';
import { InteractiveStudioSection } from '@/sections/InteractiveStudioSection';
import { HorizontalWorkflowDeck } from '@/sections/HorizontalWorkflowDeck';
import { ApplicantSection } from '@/sections/ApplicantSection';
import { CompanySection } from '@/sections/CompanySection';
import { TrustSection } from '@/sections/TrustSection';
import { AboutSection } from '@/sections/AboutSection';
import { FinalCTASection } from '@/sections/FinalCTASection';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface HomeProps {
  onOpenRoleModal: () => void;
}

export const Home: React.FC<HomeProps> = ({ onOpenRoleModal }) => {
  const location = useLocation();
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        const offset = id === 'hero' ? 0 : 76;
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.hash, reducedMotion]);

  return (
    <>
      <ChapterScrollRail />
      <HeroSection onOpenRoleModal={onOpenRoleModal} />
      <InteractiveStudioSection />
      <ScrollRevealSection>
        <HorizontalWorkflowDeck />
      </ScrollRevealSection>
      <ScrollRevealSection appReveal>
        <ApplicantSection />
      </ScrollRevealSection>
      <ScrollRevealSection appReveal>
        <CompanySection />
      </ScrollRevealSection>
      <ScrollRevealSection>
        <TrustSection />
      </ScrollRevealSection>
      <ScrollRevealSection>
        <AboutSection />
      </ScrollRevealSection>
      <ScrollRevealSection>
        <FinalCTASection />
      </ScrollRevealSection>
    </>
  );
};
