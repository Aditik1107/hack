import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { HeroSection } from '@/sections/HeroSection';
import { PlatformPreviewSection } from '@/sections/PlatformPreviewSection';
import { MeritNetworkSection } from '@/sections/MeritNetworkSection';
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
      <HeroSection />
      <PlatformPreviewSection />
      <MeritNetworkSection />
      <HowItWorksSection />
      <ApplicantSection />
      <CompanySection />
      <TrustSection />
      <AboutSection />
      <FinalCTASection />
    </>
  );
};
