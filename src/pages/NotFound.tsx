import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export const NotFound: React.FC = () => {
  return (
    <section className="flex min-h-[75vh] items-center justify-center px-4 pt-28 pb-16">
      <div className="glass-panel gradient-border-box max-w-md rounded-3xl p-8 text-center shadow-glass">
        <p className="font-mono text-sm font-bold text-lime-700 dark:text-[#C8FF2E]">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-text-main">Page Not Found</h1>
        <p className="mt-2 text-sm text-text-muted">
          The page you requested does not exist on MeritIQ.
        </p>
        <div className="cta-pill-glow mt-6">
          <Link
            to="/"
            className="relative inline-flex items-center gap-2 rounded-full border border-line-subtle/20 bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 dark:bg-[#F3F4F6] dark:text-[#090A0B]"
          >
            <ArrowLeft className="h-4 w-4 text-[#C8FF2E] dark:text-[#090A0B]" />
            <span>Return Home</span>
          </Link>
        </div>
      </div>
    </section>
  );
};
