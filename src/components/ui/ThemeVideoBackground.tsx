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
      {/* Flowing silver-mesh background video graded to merge into the theme */}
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
            ? 'invert(1) grayscale(1) brightness(1.85) contrast(1.8)'
            : 'grayscale(1) brightness(0.84) contrast(1.42)',
        }}
        className={
          isDark
            ? 'h-full w-full scale-[1.03] object-cover opacity-[0.68]'
            : 'h-full w-full scale-[1.03] object-cover opacity-[0.64]'
        }
      />

      {/* Monochrome depth glaze to keep typography legible while waves stay crisp */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: isDark
            ? 'linear-gradient(180deg, rgba(7,8,10,0.3) 0%, rgba(7,8,10,0.05) 28%, rgba(7,8,10,0.16) 52%, rgba(7,8,10,0.06) 76%, rgba(7,8,10,0.38) 100%)'
            : 'linear-gradient(180deg, rgba(250,250,252,0.28) 0%, rgba(250,250,252,0.08) 22%, rgba(250,250,252,0.52) 50%, rgba(250,250,252,0.08) 78%, rgba(250,250,252,0.3) 100%)',
        }}
      />

      {/* Subtle corner vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 88% 78% at 50% 48%, transparent 35%, rgba(7,8,10,0.48) 100%)'
            : 'radial-gradient(ellipse 90% 80% at 50% 48%, transparent 45%, rgba(241,243,246,0.45) 100%)',
        }}
      />

      {/* Subtle atmospheric accent glaze (obsidian-lime in dark; crisp pure silver-white airiness in light) */}
      {isDark && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 50% 36% at 50% 56%, rgba(200,255,46,0.09) 0%, rgba(200,255,46,0.02) 48%, transparent 76%), radial-gradient(ellipse 42% 24% at 50% 6%, rgba(200,255,46,0.05) 0%, transparent 72%)',
          }}
        />
      )}
    </div>
  );
};
