import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ChapterScrollRail } from '@/components/ui/ChapterScrollRail';
import { HeroSection } from '@/sections/HeroSection';
import { InteractiveStudioSection } from '@/sections/InteractiveStudioSection';
import { HorizontalWorkflowDeck } from '@/sections/HorizontalWorkflowDeck';
import { HowItWorksSection } from '@/sections/HowItWorksSection';
import { ApplicantSection } from '@/sections/ApplicantSection';
import { CompanySection } from '@/sections/CompanySection';
import { TrustSection } from '@/sections/TrustSection';
import { AboutSection } from '@/sections/AboutSection';
import { FinalCTASection } from '@/sections/FinalCTASection';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

export const Home: React.FC = () => {
  const location = useLocation();
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.hash, reducedMotion]);

  return (
    <>
      <ChapterScrollRail />
      <HeroSection />
      <InteractiveStudioSection />
      <HorizontalWorkflowDeck />
      <HowItWorksSection />
      <ApplicantSection />
      <CompanySection />
      <TrustSection />
      <AboutSection />
      <FinalCTASection />
    </>
  );
};
