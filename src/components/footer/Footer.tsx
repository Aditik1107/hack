import React, { useState } from 'react';
import { Github, Linkedin, Mail, Twitter } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MeritIQLogo } from '@/components/ui/MeritIQLogo';
import { LegalModal, type LegalDocType } from '@/components/modals/LegalModal';

export const Footer: React.FC = () => {
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const handleSectionLink = (sectionId: string, fallbackRoute: string) => {
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(fallbackRoute);
  };

  return (
    <footer className="relative border-t border-line-subtle/10 bg-bg-primary/75 pt-16 pb-10 backdrop-blur-md transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link to="/" className="inline-block">
              <MeritIQLogo size="lg" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-text-muted">
              Blind, skill-first hiring built on practical work and verified ability.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#footer-social-x"
                onClick={(e) => e.preventDefault()}
                aria-label="MeritIQ X profile placeholder"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-card text-text-muted transition hover:border-lime-600/45 hover:text-text-main dark:hover:border-[#C8FF2E]/45"
              >
                <Twitter className="h-4 w-4" />
              </a>
              <a
                href="#footer-social-linkedin"
                onClick={(e) => e.preventDefault()}
                aria-label="MeritIQ LinkedIn profile placeholder"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-card text-text-muted transition hover:border-lime-600/45 hover:text-text-main dark:hover:border-[#C8FF2E]/45"
              >
                <Linkedin className="h-4 w-4" />
              </a>
              <a
                href="#footer-social-github"
                onClick={(e) => e.preventDefault()}
                aria-label="MeritIQ GitHub placeholder"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-card text-text-muted transition hover:border-lime-600/45 hover:text-text-main dark:hover:border-[#C8FF2E]/45"
              >
                <Github className="h-4 w-4" />
              </a>
              <span className="inline-flex items-center gap-2 rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-2 text-xs text-text-muted">
                <Mail className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                <span>contact@meritiq.example</span>
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-main">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-text-muted">
              <li>
                <Link to="/" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  About
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  How It Works
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSectionLink('for-applicants', '/register/applicant')}
                  className="transition hover:text-text-main dark:hover:text-[#C8FF2E]"
                >
                  Applicants
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSectionLink('for-companies', '/register/company')}
                  className="transition hover:text-text-main dark:hover:text-[#C8FF2E]"
                >
                  Companies
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-main">
              Access &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-text-muted">
              <li>
                <Link to="/login" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  Login
                </Link>
              </li>
              <li>
                <Link to="/register/applicant" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  Applicant Registration
                </Link>
              </li>
              <li>
                <Link to="/register/company" className="transition hover:text-text-main dark:hover:text-[#C8FF2E]">
                  Company Registration
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="transition hover:text-text-main dark:hover:text-[#C8FF2E]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="transition hover:text-text-main dark:hover:text-[#C8FF2E]"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-line-subtle/10 pt-6 text-xs text-text-muted sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} MeritIQ. All rights reserved.</p>
          <p className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
            <span>Skills over college names.</span>
          </p>
        </div>
      </div>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </footer>
  );
};
