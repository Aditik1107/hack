import React from 'react';
import { cn } from '@/utils/cn';

interface MeritIQLogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  customIconSrc?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-7 w-7', text: 'text-base' },
  md: { box: 'h-8 w-8', text: 'text-lg' },
  lg: { box: 'h-10 w-10', text: 'text-xl' },
};

export const MeritIQLogo: React.FC<MeritIQLogoProps> = ({
  className,
  showWordmark = true,
  size = 'md',
  customIconSrc,
}) => {
  const dimensions = SIZE_MAP[size];

  return (
    <span className={cn('group inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'relative inline-flex items-center justify-center rounded-xl transition-all duration-300',
          'group-hover:shadow-glow-lime',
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
              <linearGradient id="meritiq-silver-grad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F3F4F6" />
                <stop offset="55%" stopColor="#9CA3AF" />
                <stop offset="100%" stopColor="#525866" />
              </linearGradient>
            </defs>
            <rect
              x="3"
              y="3"
              width="58"
              height="58"
              rx="16"
              fill="#0B0C0E"
              stroke="url(#meritiq-silver-grad)"
              strokeWidth="2.4"
            />
            <path
              d="M17 44V21L32 34L47 21V44"
              stroke="url(#meritiq-silver-grad)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M32 34V45.5"
              stroke="#9CA3AF"
              strokeOpacity="0.65"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="32" cy="18.5" r="3.8" fill="#C8FF2E" />
            <circle cx="17" cy="44" r="2.4" fill="#D1D5DB" />
            <circle cx="47" cy="44" r="2.4" fill="#D1D5DB" />
          </svg>
        )}
      </span>
      {showWordmark && (
        <span className={cn('font-display font-bold tracking-tight text-text-main', dimensions.text)}>
          Merit<span className="text-lime-700 dark:text-[#C8FF2E]">IQ</span>
        </span>
      )}
    </span>
  );
};
