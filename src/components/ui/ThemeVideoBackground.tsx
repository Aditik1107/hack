import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const VIDEO_SRC = '/assets/theme-bg.mp4';

export const ThemeVideoBackground: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { theme } = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const isDark = theme === 'dark';

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playbackRate = 0.75;

    const handleReady = () => {
      if (reducedMotion) {
        video.pause();
        return;
      }
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay rejection if browser defers playback
        });
      }
    };

    if (video.readyState >= 2) {
      handleReady();
    }
    video.addEventListener('loadeddata', handleReady);
    video.addEventListener('canplay', handleReady);
    return () => {
      video.removeEventListener('loadeddata', handleReady);
      video.removeEventListener('canplay', handleReady);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-bg-primary transition-colors duration-300"
    >
      {/* Heavily toned-down ambient motion layer so decorative waves never distract from data */}
      <video
        ref={videoRef}
        src={VIDEO_SRC}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        style={{
          filter: isDark
            ? 'invert(1) grayscale(1) brightness(0.95) contrast(1.05)'
            : 'grayscale(1) brightness(1.05) contrast(0.95)',
        }}
        className={
          isDark
            ? 'h-full w-full scale-[1.02] object-cover opacity-[0.07] blur-[1px]'
            : 'h-full w-full scale-[1.02] object-cover opacity-[0.05] blur-[1px]'
        }
      />

      {/* Purposeful structural architectural gridlines */}
      <div
        className="absolute inset-0 bg-ambient-grid"
        style={{
          opacity: isDark ? 0.72 : 0.65,
          maskImage:
            'radial-gradient(ellipse 92% 76% at 50% 24%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 68%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 76% at 50% 24%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 68%, transparent 100%)',
        }}
      />

      {/* Crisp vertical framing guide rails aligned to the main 7xl container */}
      <div className="mx-auto hidden h-full max-w-7xl border-x border-line-subtle/[0.07] lg:block">
        <div className="grid h-full grid-cols-4 divide-x divide-line-subtle/[0.04]">
          <div />
          <div />
          <div />
          <div />
        </div>
      </div>

      {/* Calm tonal depth glaze to anchor tables and evaluation cards */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: isDark
            ? 'linear-gradient(180deg, rgba(7,8,10,0.45) 0%, rgba(7,8,10,0.18) 38%, rgba(7,8,10,0.52) 100%)'
            : 'linear-gradient(180deg, rgba(250,250,252,0.42) 0%, rgba(250,250,252,0.18) 42%, rgba(241,243,247,0.48) 100%)',
        }}
      />

      {/* Subtle restrained top accent glow in dark mode */}
      {isDark && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 24% at 50% 0%, rgba(200,255,46,0.06) 0%, transparent 72%)',
          }}
        />
      )}
    </div>
  );
};
