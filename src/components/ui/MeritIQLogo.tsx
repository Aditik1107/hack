import React, { useId } from 'react';
import { cn } from '@/utils/cn';

interface MeritIQLogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  customIconSrc?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-7 w-7', text: 'text-[16px]', tag: 'text-[9px]' },
  md: { box: 'h-8 w-8', text: 'text-[18px]', tag: 'text-[10px]' },
  lg: { box: 'h-10 w-10', text: 'text-[21px]', tag: 'text-[11px]' },
};

export const MeritIQLogo: React.FC<MeritIQLogoProps> = ({
  className,
  showWordmark = true,
  size = 'md',
  customIconSrc,
}) => {
  const uid = useId().replace(/:/g, '');
  const dimensions = SIZE_MAP[size];

  const bgGradId = `miq-bg-${uid}`;
  const rimGradId = `miq-rim-${uid}`;
  const pillarGradId = `miq-pillar-${uid}`;
  const limeGradId = `miq-lime-${uid}`;

  return (
    <span className={cn('group inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'relative inline-flex items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-[1.03] group-hover:shadow-glow-lime',
          dimensions.box
        )}
      >
        {customIconSrc ? (
          <img
            src={customIconSrc}
            alt="MeritIQ logo"
            className="relative h-full w-full rounded-xl object-contain"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="relative h-full w-full"
          >
            <defs>
              <linearGradient id={bgGradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1B1E24" />
                <stop offset="55%" stopColor="#0C0E12" />
                <stop offset="100%" stopColor="#050608" />
              </linearGradient>
              <linearGradient id={rimGradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="45%" stopColor="#9CA3AF" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#C8FF2E" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id={pillarGradId} x1="14" y1="16" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#D4D8E0" />
                <stop offset="100%" stopColor="#8E96A4" />
              </linearGradient>
              <linearGradient id={limeGradId} x1="24" y1="14" x2="40" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E4FF7A" />
                <stop offset="55%" stopColor="#C8FF2E" />
                <stop offset="100%" stopColor="#84CC16" />
              </linearGradient>
            </defs>

            {/* Machined Obsidian Squircle Base */}
            <rect
              x="2.5"
              y="2.5"
              width="59"
              height="59"
              rx="16.5"
              fill={`url(#${bgGradId})`}
              stroke={`url(#${rimGradId})`}
              strokeWidth="2"
            />

            {/* Subtle top glass bevel highlight */}
            <path
              d="M17 6.5H47"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Left Architectural Monogram Wing (M) */}
            <path
              d="M15 47V20.5C15 18.8 17.05 17.95 18.25 19.15L32 32.9V42.4L22.2 32.6V47H15Z"
              fill={`url(#${pillarGradId})`}
            />

            {/* Right Architectural Monogram Wing (M) */}
            <path
              d="M49 47V20.5C49 18.8 46.95 17.95 45.75 19.15L32 32.9V42.4L41.8 32.6V47H49Z"
              fill={`url(#${pillarGradId})`}
              fillOpacity="0.88"
            />

            {/* Rising Electric-Lime Merit Apex Prism (IQ signal + verified proof peak) */}
            <path
              d="M32 13L38.2 21.8L32 28.4L25.8 21.8L32 13Z"
              fill={`url(#${limeGradId})`}
            />

            {/* Precision calibration bar beneath center apex */}
            <rect
              x="29.6"
              y="43.5"
              width="4.8"
              height="4.8"
              rx="1.5"
              fill="#C8FF2E"
            />
          </svg>
        )}
      </span>

      {showWordmark && (
        <span className={cn('inline-flex items-baseline font-display tracking-[-0.03em]', dimensions.text)}>
          <span className="font-semibold text-text-main">Merit</span>
          <span className="ml-[1px] font-extrabold text-lime-700 dark:text-[#C8FF2E]">IQ</span>
        </span>
      )}
    </span>
  );
};
