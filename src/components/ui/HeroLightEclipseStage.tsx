import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { CheckCircle2, EyeOff, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const VERIFICATION_BARS = [
  { label: 'Rubric Deliverable', value: '94 / 100', pct: '94%', accent: false },
  { label: '6-Format Authorship Quiz', value: '91%', pct: '91%', accent: false },
  { label: 'ExamSecure Coding OA', value: '96%', pct: '96%', accent: true },
];

export const HeroLightEclipseStage: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 75, damping: 22, mass: 0.5 });
  const smoothY = useSpring(mouseY, { stiffness: 75, damping: 22, mass: 0.5 });

  const cardX = useTransform(smoothX, [-1, 1], [-12, 12]);
  const cardY = useTransform(smoothY, [-1, 1], [-9, 9]);
  const chip1X = useTransform(smoothX, [-1, 1], [14, -14]);
  const chip1Y = useTransform(smoothY, [-1, 1], [10, -10]);
  const chip2X = useTransform(smoothX, [-1, 1], [-16, 16]);
  const chip2Y = useTransform(smoothY, [-1, 1], [-12, 12]);

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      mouseX.set(nx);
      mouseY.set(ny);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [mouseX, mouseY, reducedMotion]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Crisp gallery alabaster subtle architectural grid */}
      <div className="bg-ambient-grid absolute inset-0 opacity-70" />

      {/* Sculptural Light-Mode Solar Eclipse aligned to the exact same right-center locus as Dark Mode */}
      <div className="absolute top-[50%] left-[64%] -translate-x-1/2 -translate-y-1/2 max-lg:top-[64%] max-lg:left-[54%] xl:left-[67%]">
        {/* Soft atmospheric silver-platinum outer halo */}
        <div
          className="h-[74vmin] w-[74vmin] max-h-[680px] max-w-[680px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.92) 41%, rgba(196,203,214,0.52) 52%, rgba(164,173,188,0.28) 60%, rgba(245,246,249,0) 74%)',
          }}
        />

        {/* Razor-sharp brushed-silver concentric eclipse rings (infinite vector sharpness) */}
        <svg
          viewBox="0 0 600 600"
          className="absolute inset-0 h-full w-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="eclipseRingMetal" x1="12%" y1="10%" x2="88%" y2="90%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#94A3B8" stopOpacity="0.55" />
              <stop offset="68%" stopColor="#334155" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="eclipseLimeArc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#65A30D" stopOpacity="0" />
              <stop offset="50%" stopColor="#84CC16" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#C8FF2E" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Outer precision dashed graduation ring */}
          <motion.circle
            cx="300"
            cy="300"
            r="242"
            stroke="#64748B"
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeDasharray="3 9"
            animate={reducedMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 84, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '300px 300px' }}
          />

          {/* Main sculptural brushed-silver eclipse ring */}
          <circle
            cx="300"
            cy="300"
            r="196"
            stroke="url(#eclipseRingMetal)"
            strokeWidth="2.2"
          />

          {/* Soft inner pearl ring */}
          <circle
            cx="300"
            cy="300"
            r="176"
            stroke="#0F1115"
            strokeOpacity="0.07"
            strokeWidth="1"
          />

          {/* Slow orbital lime signal arc */}
          <motion.circle
            cx="300"
            cy="300"
            r="196"
            stroke="url(#eclipseLimeArc)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="110 1130"
            animate={reducedMotion ? undefined : { rotate: -360 }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '300px 300px' }}
          />

          {/* Fine architectural cardinal registration ticks */}
          <line x1="300" y1="42" x2="300" y2="56" stroke="#475569" strokeOpacity="0.32" strokeWidth="1" />
          <line x1="300" y1="544" x2="300" y2="558" stroke="#475569" strokeOpacity="0.32" strokeWidth="1" />
          <line x1="42" y1="300" x2="56" y2="300" stroke="#475569" strokeOpacity="0.32" strokeWidth="1" />
          <line x1="544" y1="300" x2="558" y2="300" stroke="#475569" strokeOpacity="0.32" strokeWidth="1" />
        </svg>

        {/* Centerpiece Liquid-Glass Blind Dossier Card (Desktop — crisp 4K vector UI, zero cutout edges) */}
        <motion.div
          style={reducedMotion ? undefined : { x: cardX, y: cardY }}
          initial={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="absolute top-1/2 left-1/2 hidden w-[340px] -translate-x-1/2 -translate-y-1/2 lg:block xl:w-[370px]"
        >
          {/* Floating Top-Right Crystal Pill */}
          <motion.div
            style={reducedMotion ? undefined : { x: chip1X, y: chip1Y }}
            className="glass-nav-bar absolute -top-11 -right-8 z-20 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#C8FF2E] text-[#090A0B]">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#090A0B]">
              SHA-256 Verified
            </span>
          </motion.div>

          {/* Main Frosted Liquid-Glass Blind Dossier Card */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-5">
            {/* Top window reflection sheen */}
            <div className="flex items-center justify-between border-b border-zinc-900/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-950 text-[#C8FF2E] shadow-sm">
                  <Terminal className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-mono text-xs font-bold text-[#090A0B]">MI-AP-2048</p>
                  <p className="font-mono text-[10px] text-[#525866]">Full-Stack Assessment</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/12 bg-white/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#090A0B]">
                <EyeOff className="h-3 w-3 text-[#4D7C0F]" />
                Masked
              </span>
            </div>

            {/* Verified Signal Bars */}
            <div className="mt-4 space-y-3">
              {VERIFICATION_BARS.map((bar, idx) => (
                <div key={bar.label}>
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#4B5260]">{bar.label}</span>
                    <span
                      className={
                        bar.accent
                          ? 'font-bold text-[#4D7C0F]'
                          : 'font-semibold text-[#090A0B]'
                      }
                    >
                      {bar.value}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/10">
                    <motion.div
                      initial={reducedMotion ? { width: bar.pct } : { width: '0%' }}
                      animate={{ width: bar.pct }}
                      transition={{
                        duration: 0.9,
                        delay: 0.25 + idx * 0.12,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={
                        bar.accent
                          ? 'h-full rounded-full bg-gradient-to-r from-[#65A30D] to-[#A3E635]'
                          : 'h-full rounded-full bg-zinc-900'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Sealed Footer Strip */}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-900/10 bg-white/65 px-3 py-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 text-[#525866]">
                <Lock className="h-3 w-3 text-[#090A0B]" />
                College &amp; Name Sealed
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#4D7C0F]">
                <CheckCircle2 className="h-3 w-3" />
                94.1 Overall
              </span>
            </div>
          </div>

          {/* Floating Bottom-Left Crystal Pill */}
          <motion.div
            style={reducedMotion ? undefined : { x: chip2X, y: chip2Y }}
            className="glass-nav-bar absolute -bottom-9 -left-10 z-20 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5"
          >
            <span className="h-2 w-2 rounded-full bg-[#65A30D] shadow-[0_0_8px_rgba(101,163,13,0.75)]" />
            <span className="font-mono text-[11px] font-semibold text-[#090A0B]">
              Shortlist Rank #1
            </span>
          </motion.div>
        </motion.div>
      </div>

      {/* Seamless left readability feather & bottom dissolve into Screen 2 */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'linear-gradient(to bottom, rgba(245,246,249,0.06) 0%, rgba(245,246,249,0) 78%, rgba(245,246,249,0.5) 91%, #F5F6F9 100%)',
            'linear-gradient(to right, #F5F6F9 0%, rgba(245,246,249,0.88) 28%, rgba(245,246,249,0.28) 44%, rgba(245,246,249,0) 56%)',
          ].join(', '),
        }}
      />
    </div>
  );
};
