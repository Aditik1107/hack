import React, { useEffect, useState } from 'react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

const CHAPTERS = [
  { id: 'hero', code: '01', label: 'Start' },
  { id: 'studio-3d', code: '02', label: 'Live Demo' },
  { id: 'ecosystem', code: '03', label: '4 Stages' },
  { id: 'for-applicants', code: '04', label: 'Candidates' },
  { id: 'for-companies', code: '05', label: 'Companies' },
  { id: 'trust', code: '06', label: 'Privacy' },
  { id: 'about', code: '07', label: 'About' },
];

export const ChapterScrollRail: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [activeId, setActiveId] = useState('hero');

  useEffect(() => {
    let rafId = 0;
    const updateActive = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const marker = window.scrollY + window.innerHeight * 0.36;
        let current = 'hero';
        for (const ch of CHAPTERS) {
          const el = document.getElementById(ch.id);
          if (!el) continue;
          const docTop = el.getBoundingClientRect().top + window.scrollY;
          if (docTop <= marker) {
            current = ch.id;
          }
        }
        setActiveId((prev) => (prev === current ? prev : current));
      });
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updateActive);
    };
  }, []);

  const jumpTo = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const offset = id === 'hero' || id === 'ecosystem' ? 0 : 76;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <aside
      aria-label="Page chapters"
      className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-1.5 rounded-2xl border border-line-subtle/15 bg-bg-card/75 p-2 backdrop-blur-md xl:flex"
    >
      {CHAPTERS.map((ch) => {
        const active = activeId === ch.id;
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => jumpTo(ch.id)}
            title={`${ch.code} ${ch.label}`}
            className="group flex items-center justify-end gap-2 rounded-lg px-1.5 py-1 text-right transition-colors"
          >
            <span
              className={cn(
                'font-mono text-[10px] uppercase tracking-wider transition-all duration-200',
                active
                  ? 'translate-x-0 font-bold text-text-main opacity-100'
                  : 'translate-x-1 text-text-muted opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
              )}
            >
              {ch.label}
            </span>
            <span
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                active
                  ? 'w-5 bg-lime-600 shadow-[0_0_8px_rgba(101,163,13,0.6)] dark:bg-[#C8FF2E] dark:shadow-[0_0_10px_#C8FF2E]'
                  : 'w-2 bg-line-subtle/30 group-hover:bg-line-subtle/60'
              )}
            />
          </button>
        );
      })}
    </aside>
  );
};
